import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { safeDecrypt } from '../_shared/crypto.ts';
import { requireCompanyAccess } from '../_shared/auth.ts';
import { formatKboNumber } from '../_shared/kbo.ts';
import {
  buildVertrekPayload,
  buildAankomstPayload,
  validateChironPayload,
  parseChironResponse,
  serializeChironPayload,
} from '../_shared/chiron-payload.ts';
import {
  getChironAccessToken,
  postToChiron,
  type ChironOAuthCredentials,
} from '../_shared/chiron-oauth.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface BatchRequest {
  companyId: string;
}

interface RideResult {
  ritnummer: string;
  vertrekSuccess: boolean;
  vertrekError: string | null;
  vertrekErrorCodes: string[];
  aankomstSuccess: boolean;
  aankomstError: string | null;
  aankomstErrorCodes: string[];
}

function generateRitnummer(companyId: string, n: number): string {
  const ts = Date.now().toString(36);
  return `TEST-${companyId.substring(0, 4)}-${String(n).padStart(2, '0')}-${ts}`.toUpperCase();
}

// Realistic test coordinates: start in Brussels, arrive ~5-15km away
function pickTestCoords(seed: number) {
  // Coördinaten met 5 significante decimalen (laatste decimaal nooit 0).
  const sig5 = (x: number) => {
    const r = Math.round(x * 100000);
    return (r % 10 === 0 ? r + 3 : r) / 100000;
  };
  const startLat = sig5(50.85034 + seed * 0.00311);
  const startLng = sig5(4.35172 + seed * 0.00313);
  const endLat = sig5(startLat + 0.05017 + (seed % 3) * 0.02011);
  const endLng = sig5(startLng + 0.04013 + (seed % 4) * 0.01507);
  return { startLat, startLng, endLat, endLng };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );
    const encryptionKey = Deno.env.get('CREDENTIALS_ENCRYPTION_KEY');

    const { companyId }: BatchRequest = await req.json();
    if (!companyId) {
      return new Response(JSON.stringify({ success: false, error: 'companyId verplicht' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const access = await requireCompanyAccess(req, companyId, supabase, corsHeaders);
    if (access instanceof Response) return access;

    const { data: company } = await supabase
      .from('companies')
      .select('name, kbo_number')
      .eq('id', companyId)
      .single();
    if (!company) {
      return new Response(JSON.stringify({ success: false, error: 'Bedrijf niet gevonden' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const kboNummer = formatKboNumber(company.kbo_number);
    if (!kboNummer) {
      return new Response(
        JSON.stringify({ success: false, error: 'Ongeldig KBO-nummer voor dit bedrijf' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    const { data: vehicle } = await supabase
      .from('vehicles')
      .select('nummerplaat')
      .eq('company_id', companyId)
      .in('status', ['active', 'draft'])
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    const { data: driver } = await supabase
      .from('drivers')
      .select('bestuurderspasnummer')
      .eq('company_id', companyId)
      .in('status', ['active', 'draft'])
      .not('bestuurderspasnummer', 'is', null)
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (!vehicle) {
      return new Response(
        JSON.stringify({ success: false, error: 'Voeg eerst een voertuig toe.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }
    if (!driver?.bestuurderspasnummer) {
      return new Response(
        JSON.stringify({ success: false, error: 'Voeg eerst een chauffeur met bestuurderspasnummer toe.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // Credentials — prefer test
    let { data: credRow } = await supabase
      .from('company_api_credentials')
      .select('client_id, client_secret, environment, auth_method, jwt_kid, jwt_private_key')
      .eq('company_id', companyId)
      .eq('provider', 'chiron')
      .eq('environment', 'test')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!credRow) {
      const { data: anyCred } = await supabase
        .from('company_api_credentials')
        .select('client_id, client_secret, environment, auth_method, jwt_kid, jwt_private_key')
        .eq('company_id', companyId)
        .eq('provider', 'chiron')
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      credRow = anyCred;
    }
    if (!credRow) {
      return new Response(JSON.stringify({ success: false, error: 'Geen Chiron credentials' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    let secret = credRow.client_secret;
    if (encryptionKey && secret) secret = await safeDecrypt(secret, encryptionKey);
    let pkey = credRow.jwt_private_key;
    if (encryptionKey && pkey) pkey = await safeDecrypt(pkey, encryptionKey);

    const isDemo = credRow.client_id?.startsWith('DEMO-') || credRow.client_id?.startsWith('TEST-');

    const credentials: ChironOAuthCredentials = {
      client_id: credRow.client_id,
      client_secret: secret,
      // ALWAYS use test endpoints for batch test
      environment: 'test',
      auth_method: (credRow.auth_method as any) ?? 'client_credentials',
      jwt_kid: credRow.jwt_kid,
      jwt_private_key: pkey,
    };

    let accessToken = 'DEMO-TOKEN';
    if (!isDemo) {
      try {
        accessToken = await getChironAccessToken(credentials, `batch-${companyId}`);
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'unknown';
        // Return 200 with success=false so the client toast shows the real
        // Chiron error message instead of a generic "non-2xx status code".
        return new Response(
          JSON.stringify({
            success: false,
            totalRides: 10,
            successfulRides: 0,
            failedRides: 10,
            error: `Chiron weigert de TEST-credentials: ${msg}. Controleer Client ID en Client Secret in Stap 1.`,
          }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
        );
      }
    }

    const nummerplaat = vehicle.nummerplaat;
    const bestuurderspasnummer = driver.bestuurderspasnummer;

    const results: RideResult[] = [];
    let successfulRides = 0;
    const archiveRows: Array<{
      company_id: string;
      ritnummer: string;
      vertrek_payload: unknown;
      aankomst_payload: unknown;
      vertrek_sent_at: string;
      aankomst_sent_at: string;
    }> = [];

    for (let i = 1; i <= 10; i++) {
      const ritnummer = generateRitnummer(companyId, i);
      const coords = pickTestCoords(i);
      const startTime = new Date(Date.now() - 30 * 60 * 1000); // 30 min geleden — zelfde waarde in vertrek én aankomst
      const endTime = new Date(Date.now() - (30 - i) * 60 * 1000);

      const result: RideResult = {
        ritnummer,
        vertrekSuccess: false,
        vertrekError: null,
        vertrekErrorCodes: [],
        aankomstSuccess: false,
        aankomstError: null,
        aankomstErrorCodes: [],
      };

      // Realistic afstand & kostprijs
      const afstandKm = 5.137 + (i % 5) * 2.5;   // km, 3 decimalen
      const kostprijsEur = 12.5 + (i % 4) * 5.0; // 12.50 - 27.50 EUR

      // ---- VERTREK ----
      const vertrekPayload = buildVertrekPayload({
        ritnummer,
        kboNummer: kboNummer,
        bedrijfsnaam: company.name || 'Test Taxibedrijf',
        nummerplaat,
        bestuurderspasnummer,
        vertrektijdstip: startTime.toISOString(),
        vertrekLat: coords.startLat,
        vertrekLng: coords.startLng,
      });
      const vertrekValidation = validateChironPayload(vertrekPayload);
      if (!vertrekValidation.valid) {
        result.vertrekError = vertrekValidation.errors.join('; ');
      } else if (isDemo) {
        result.vertrekSuccess = true;
        await supabase.from('chiron_test_rides').insert({
          company_id: companyId, ritnummer, status: 'vertrek', success: true,
          chiron_response: { demo: true }, error_codes: [],
        });
      } else {
        try {
          const { httpStatus, bodyText } = await postToChiron(serializeChironPayload(vertrekPayload), accessToken, 'test');
          const parsed = parseChironResponse(httpStatus, bodyText);
          // Testfase (§E): geslaagd = geen enkele foutcode, ook geen Syntax of Update.
          const testOk = parsed.state === 'sent' && parsed.allCodes.length === 0;
          result.vertrekSuccess = testOk;
          result.vertrekError = parsed.errorMessage;
          result.vertrekErrorCodes = parsed.allCodes;
          await supabase.from('chiron_test_rides').insert({
            company_id: companyId, ritnummer, status: 'vertrek',
            success: testOk, chiron_response: parsed.rawResponse, request_payload: vertrekPayload,
            error_message: parsed.errorMessage ?? (testOk ? null : `Niet toegelaten in testfase: ${parsed.allCodes.join(', ')}`), error_codes: parsed.allCodes,
          });
        } catch (e) {
          result.vertrekError = e instanceof Error ? e.message : 'unknown';
        }
      }

      // ---- AANKOMST ----
      let aankomstPayload: any = null;
      if (result.vertrekSuccess) {
        await new Promise((r) => setTimeout(r, 300));
        aankomstPayload = buildAankomstPayload({
          ritnummer,
          kboNummer,
          bedrijfsnaam: company.name || 'Test Taxibedrijf',
          nummerplaat,
          bestuurderspasnummer,
          vertrektijdstip: startTime.toISOString(),
          vertrekLat: coords.startLat,
          vertrekLng: coords.startLng,
          aankomsttijdstip: endTime.toISOString(),
          aankomstLat: coords.endLat,
          aankomstLng: coords.endLng,
          afstandKm,
          kostprijsEur,
        });
        const aankomstValidation = validateChironPayload(aankomstPayload);
        if (!aankomstValidation.valid) {
          result.aankomstError = aankomstValidation.errors.join('; ');
        } else if (isDemo) {
          result.aankomstSuccess = true;
          await supabase.from('chiron_test_rides').insert({
            company_id: companyId, ritnummer, status: 'aankomst', success: true,
            chiron_response: { demo: true }, error_codes: [],
          });
        } else {
          try {
            const { httpStatus, bodyText } = await postToChiron(serializeChironPayload(aankomstPayload), accessToken, 'test');
            const parsed = parseChironResponse(httpStatus, bodyText);
          // Testfase (§E): geslaagd = geen enkele foutcode, ook geen Syntax of Update.
          const testOk = parsed.state === 'sent' && parsed.allCodes.length === 0;
            result.aankomstSuccess = testOk;
            result.aankomstError = parsed.errorMessage;
            result.aankomstErrorCodes = parsed.allCodes;
            await supabase.from('chiron_test_rides').insert({
              company_id: companyId, ritnummer, status: 'aankomst',
              success: testOk, chiron_response: parsed.rawResponse, request_payload: aankomstPayload,
              error_message: parsed.errorMessage ?? (testOk ? null : `Niet toegelaten in testfase: ${parsed.allCodes.join(', ')}`), error_codes: parsed.allCodes,
            });
          } catch (e) {
            result.aankomstError = e instanceof Error ? e.message : 'unknown';
          }
        }
      }

      if (result.vertrekSuccess && result.aankomstSuccess) {
        successfulRides++;
        archiveRows.push({
          company_id: companyId,
          ritnummer,
          vertrek_payload: vertrekPayload,
          aankomst_payload: aankomstPayload,
          vertrek_sent_at: startTime.toISOString(),
          aankomst_sent_at: endTime.toISOString(),
        });
      }
      results.push(result);
      if (i < 10) await new Promise((r) => setTimeout(r, 200));
    }

    // Archive successful test ride snapshot so permit documents remain
    // generatable even after a future test-phase reset.
    if (successfulRides >= 10 && archiveRows.length > 0) {
      try {
        await supabase
          .from('chiron_test_ride_archive')
          .delete()
          .eq('company_id', companyId);
        await supabase.from('chiron_test_ride_archive').insert(archiveRows);
      } catch (e) {
        console.error('[chiron-test-batch] archive insert failed:', e);
      }
    }

    return new Response(
      JSON.stringify({
        success: successfulRides >= 10,
        totalRides: 10,
        successfulRides,
        failedRides: 10 - successfulRides,
        rides: results,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (error) {
    console.error('[chiron-test-batch] Error:', error);
    return new Response(
      JSON.stringify({ success: false, error: error instanceof Error ? error.message : 'Unknown' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});
