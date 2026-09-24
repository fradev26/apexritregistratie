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

interface TestRideRequest {
  companyId: string;
  type: 'vertrek' | 'aankomst';
  ritnummer?: string;
}

function generateRitnummer(companyId: string, n: number): string {
  const ts = Date.now().toString(36).toUpperCase();
  return `TEST-${companyId.slice(0, 8).toUpperCase()}-${n}-${ts}`;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );
    const encryptionKey = Deno.env.get('CREDENTIALS_ENCRYPTION_KEY');

    const { companyId, type, ritnummer }: TestRideRequest = await req.json();
    if (!companyId || !type) {
      return new Response(JSON.stringify({ success: false, error: 'companyId en type zijn verplicht' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const access = await requireCompanyAccess(req, companyId, supabase, corsHeaders);
    if (access instanceof Response) return access;

    const { data: company } = await supabase
      .from('companies').select('kbo_number, name').eq('id', companyId).single();
    if (!company) {
      return new Response(JSON.stringify({ success: false, error: 'Bedrijf niet gevonden' }), {
        status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const kboNummer = formatKboNumber(company.kbo_number);
    if (!kboNummer) {
      return new Response(JSON.stringify({ success: false, error: 'Ongeldig KBO-nummer' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: vehicle } = await supabase
      .from('vehicles').select('nummerplaat').eq('company_id', companyId)
      .in('status', ['active', 'draft']).order('created_at', { ascending: true })
      .limit(1).maybeSingle();
    const { data: driver } = await supabase
      .from('drivers').select('bestuurderspasnummer').eq('company_id', companyId)
      .in('status', ['active', 'draft']).not('bestuurderspasnummer', 'is', null)
      .order('created_at', { ascending: true }).limit(1).maybeSingle();

    if (!vehicle) {
      return new Response(JSON.stringify({ success: false, error: 'Voeg eerst een voertuig toe.' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    if (!driver?.bestuurderspasnummer) {
      return new Response(JSON.stringify({ success: false, error: 'Voeg eerst een chauffeur met bestuurderspasnummer toe.' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Credentials
    let { data: credRow } = await supabase
      .from('company_api_credentials')
      .select('client_id, client_secret, environment, auth_method, jwt_kid, jwt_private_key')
      .eq('company_id', companyId).eq('provider', 'chiron').eq('environment', 'test')
      .order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (!credRow) {
      const { data: any2 } = await supabase
        .from('company_api_credentials')
        .select('client_id, client_secret, environment, auth_method, jwt_kid, jwt_private_key')
        .eq('company_id', companyId).eq('provider', 'chiron').eq('is_active', true)
        .order('created_at', { ascending: false }).limit(1).maybeSingle();
      credRow = any2;
    }
    if (!credRow) {
      return new Response(JSON.stringify({ success: false, error: 'API credentials niet geconfigureerd' }), {
        status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    let secret: string | null;
    let pkey: string | null;
    try {
      secret = await safeDecrypt(credRow.client_secret, encryptionKey ?? '');
      pkey = await safeDecrypt(credRow.jwt_private_key, encryptionKey ?? '');
    } catch {
      return new Response(JSON.stringify({ success: false, error: 'Kon credentials niet ontsleutelen (configuratiefout)' }), {
        status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const isDemo = credRow.client_id?.startsWith('DEMO-') || credRow.client_id?.startsWith('TEST-');

    // Determine ritnummer (existing logic)
    const { data: existingRides } = await supabase
      .from('chiron_test_rides').select('ritnummer').eq('company_id', companyId);

    let finalRitnummer = ritnummer;
    if (type === 'vertrek' && !ritnummer) {
      const unique = new Set(existingRides?.map((r) => r.ritnummer) || []);
      finalRitnummer = generateRitnummer(companyId, unique.size + 1);
    } else if (type === 'aankomst' && !ritnummer) {
      const { data: pendingRide } = await supabase
        .from('chiron_test_rides').select('ritnummer').eq('company_id', companyId)
        .eq('status', 'vertrek').eq('success', true)
        .order('created_at', { ascending: false }).limit(1).maybeSingle();
      if (pendingRide) {
        const { data: existingArrival } = await supabase
          .from('chiron_test_rides').select('id').eq('company_id', companyId)
          .eq('ritnummer', pendingRide.ritnummer).eq('status', 'aankomst').maybeSingle();
        if (!existingArrival) finalRitnummer = pendingRide.ritnummer;
      }
    }
    if (!finalRitnummer) {
      return new Response(JSON.stringify({ success: false, error: 'Geen ritnummer beschikbaar. Verstuur eerst een vertrek.' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const credentials: ChironOAuthCredentials = {
      client_id: credRow.client_id,
      client_secret: secret,
      environment: 'test',
      auth_method: (credRow.auth_method as any) ?? 'client_credentials',
      jwt_kid: credRow.jwt_kid,
      jwt_private_key: pkey,
    };

    const now = new Date();

    let payload;
    if (type === 'vertrek') {
      payload = buildVertrekPayload({
        ritnummer: finalRitnummer,
        kboNummer: kboNummer,
        bedrijfsnaam: company.name || 'Test Taxibedrijf',
        nummerplaat: vehicle.nummerplaat,
        bestuurderspasnummer: driver.bestuurderspasnummer,
        vertrektijdstip: now,
        vertrekLat: 50.85034,
        vertrekLng: 4.35172,
      });
    } else {
      // Vertrektijdstip en vertrekpunt MOETEN identiek zijn aan het vertrekbericht
      // (anders verwerkt Chiron het als Update, wat in de testfase niet mag).
      const { data: vertrekRow } = await supabase
        .from('chiron_test_rides').select('request_payload')
        .eq('company_id', companyId).eq('ritnummer', finalRitnummer)
        .eq('status', 'vertrek').eq('success', true)
        .order('created_at', { ascending: false }).limit(1).maybeSingle();
      const vRit = (vertrekRow?.request_payload as any)?.rit;
      if (!vRit?.vertrektijdstip || !vRit?.vertrekpunt) {
        return new Response(JSON.stringify({ success: false, error: 'Vertrekbericht van deze testrit niet gevonden. Start een nieuwe testrit.' }), {
          status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      payload = buildAankomstPayload({
        ritnummer: finalRitnummer,
        kboNummer: kboNummer,
        bedrijfsnaam: company.name || 'Test Taxibedrijf',
        nummerplaat: vehicle.nummerplaat,
        bestuurderspasnummer: driver.bestuurderspasnummer,
        vertrektijdstip: vRit.vertrektijdstip,
        vertrekLat: vRit.vertrekpunt.breedtegraad,
        vertrekLng: vRit.vertrekpunt.lengtegraad,
        aankomsttijdstip: now,
        aankomstLat: 51.05431,
        aankomstLng: 3.71743,
        afstandKm: 21.137,
        kostprijsEur: 21.13,
      });
    }

    const validation = validateChironPayload(payload);
    if (!validation.valid) {
      await supabase.from('chiron_test_rides').insert({
        company_id: companyId, ritnummer: finalRitnummer, status: type,
        success: false, error_message: validation.errors.join('; '), error_codes: [],
      });
      return new Response(JSON.stringify({
        success: false, ritnummer: finalRitnummer,
        error: 'Pre-submit validation failed', details: validation.errors,
      }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    let success = false;
    let chironResponse: unknown = null;
    let errorMessage: string | null = null;
    let errorCodes: string[] = [];

    if (isDemo) {
      success = true;
      chironResponse = { demo: true, message: 'Simulated success', ritnummer: finalRitnummer };
    } else {
      try {
        const accessToken = await getChironAccessToken(credentials, `single-${companyId}`);
        const { httpStatus, bodyText } = await postToChiron(serializeChironPayload(payload), accessToken, 'test');
        const parsed = parseChironResponse(httpStatus, bodyText);
          // Testfase (§E): geslaagd = geen enkele foutcode, ook geen Syntax of Update.
          const testOk = parsed.state === 'sent' && parsed.allCodes.length === 0;
        success = testOk;
        chironResponse = parsed.rawResponse;
        errorMessage = parsed.errorMessage;
        errorCodes = parsed.allCodes;
      } catch (e) {
        errorMessage = e instanceof Error ? e.message : 'Onbekende fout';
        chironResponse = { error: errorMessage };
      }
    }

    await supabase.from('chiron_test_rides').insert({
      company_id: companyId, ritnummer: finalRitnummer, status: type,
      success, chiron_response: chironResponse, request_payload: payload,
      error_message: errorMessage, error_codes: errorCodes,
    });

    return new Response(
      JSON.stringify({ success, ritnummer: finalRitnummer, error: errorMessage, errorCodes, response: chironResponse }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (error) {
    console.error('[chiron-test-ride] Error:', error);
    return new Response(
      JSON.stringify({ success: false, error: error instanceof Error ? error.message : 'Onbekende fout' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});
