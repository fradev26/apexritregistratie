import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { decrypt, isEncrypted } from '../_shared/crypto.ts';
import { formatKboNumber } from '../_shared/kbo.ts';
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Chiron TEST environment URL
const CHIRON_TEST_TOKEN_URL = 'https://mow-acc.api.vlaanderen.be/oauth/token';
const CHIRON_TEST_API_URL = 'https://mow-acc.api.vlaanderen.be/chiron/taxirit';

interface TestRideRequest {
  companyId: string;
  type: 'vertrek' | 'aankomst';
  ritnummer?: string;
}

function generateRitnummer(companyId: string, rideNumber: number): string {
  const timestamp = Date.now().toString(36).toUpperCase();
  return `TEST-${companyId.slice(0, 8).toUpperCase()}-${rideNumber}-${timestamp}`;
}

/**
 * Formats a timestamp to Chiron-compatible LocalDateTime format.
 * Chiron requires: "2026-02-07T20:29:55" (no milliseconds or timezone)
 */
function formatChironDateTime(isoString: string): string {
  const date = new Date(isoString);
  return date.toISOString().slice(0, 19);
}

/**
 * Normalize license plate: remove all non-alphanumeric characters.
 * Matches production proxy behavior.
 */
function normalizeLicensePlate(plate: string): string {
  return plate.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const encryptionKey = Deno.env.get('CREDENTIALS_ENCRYPTION_KEY');

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const body: TestRideRequest = await req.json();
    const { companyId, type, ritnummer } = body;

    if (!companyId || !type) {
      return new Response(
        JSON.stringify({ success: false, error: 'companyId en type zijn verplicht' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Fetch company details
    const { data: company, error: companyError } = await supabase
      .from('companies')
      .select('kbo_number, name')
      .eq('id', companyId)
      .single();

    if (companyError || !company) {
      console.error('Company fetch error:', companyError);
      return new Response(
        JSON.stringify({ success: false, error: 'Bedrijf niet gevonden' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Fetch real vehicle and driver data for this company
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

    // Validate: company must have at least one vehicle and one driver with bestuurderspasnummer
    if (!vehicle) {
      return new Response(
        JSON.stringify({ success: false, error: 'Voeg eerst een voertuig toe voordat u de testfase start.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    if (!driver || !driver.bestuurderspasnummer) {
      return new Response(
        JSON.stringify({ success: false, error: 'Voeg eerst een chauffeur met bestuurderspasnummer toe voordat u de testfase start.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const nummerplaat = normalizeLicensePlate(vehicle.nummerplaat);
    const bestuurderspasnummer = driver.bestuurderspasnummer;
    console.log(`Using real data: nummerplaat="${nummerplaat}", bestuurderspasnummer="${bestuurderspasnummer}"`);

    // Fetch API credentials - ALWAYS prefer test-environment credentials (regardless of is_active),
    // because test credentials are often deactivated when production goes live.
    const { data: credentials } = await supabase
      .from('company_api_credentials')
      .select('*')
      .eq('company_id', companyId)
      .eq('provider', 'chiron')
      .eq('environment', 'test')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    // If no test credentials, fall back to any active credentials (production), but STILL use test API endpoints below.
    let finalCredentials = credentials;
    if (!credentials) {
      const { data: prodCredentials, error: prodCredError } = await supabase
        .from('company_api_credentials')
        .select('*')
        .eq('company_id', companyId)
        .eq('provider', 'chiron')
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      
      if (prodCredError) {
        console.error('Production credentials fetch error:', prodCredError);
      }
      finalCredentials = prodCredentials;
    }

    if (!finalCredentials) {
      console.error('No credentials found for company:', companyId);
      return new Response(
        JSON.stringify({ success: false, error: 'API credentials niet geconfigureerd' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const credentials_to_use = finalCredentials;

    // Decrypt client_secret if encrypted
    let clientSecret = credentials_to_use.client_secret;
    if (clientSecret && encryptionKey && isEncrypted(clientSecret)) {
      try {
        clientSecret = await decrypt(clientSecret, encryptionKey);
      } catch (decryptError) {
        console.error('Decryption error:', decryptError);
        return new Response(
          JSON.stringify({ success: false, error: 'Kon credentials niet ontsleutelen' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // Count existing test rides to determine next ride number
    const { data: existingRides, error: countError } = await supabase
      .from('chiron_test_rides')
      .select('ritnummer')
      .eq('company_id', companyId);

    if (countError) {
      console.error('Count error:', countError);
    }

    // Determine ritnummer
    let finalRitnummer = ritnummer;
    if (type === 'vertrek' && !ritnummer) {
      const uniqueRitnummers = new Set(existingRides?.map((r) => r.ritnummer) || []);
      const rideNumber = uniqueRitnummers.size + 1;
      finalRitnummer = generateRitnummer(companyId, rideNumber);
    } else if (type === 'aankomst' && !ritnummer) {
      const { data: pendingRide } = await supabase
        .from('chiron_test_rides')
        .select('ritnummer')
        .eq('company_id', companyId)
        .eq('status', 'vertrek')
        .eq('success', true)
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

      if (pendingRide) {
        const { data: existingAankomst } = await supabase
          .from('chiron_test_rides')
          .select('id')
          .eq('company_id', companyId)
          .eq('ritnummer', pendingRide.ritnummer)
          .eq('status', 'aankomst')
          .single();

        if (!existingAankomst) {
          finalRitnummer = pendingRide.ritnummer;
        }
      }
    }

    if (!finalRitnummer) {
      return new Response(
        JSON.stringify({ success: false, error: 'Geen ritnummer beschikbaar. Verstuur eerst een vertrek.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check for DEMO mode
    const isDemoMode = credentials_to_use.client_id?.startsWith('DEMO-') || credentials_to_use.client_id?.startsWith('TEST-');
    console.log(`Demo mode: ${isDemoMode}`);

    // Get OAuth token (skip for demo mode)
    let accessToken: string = 'DEMO-TOKEN';

    if (!isDemoMode) {
      try {
        const basicAuth = btoa(`${credentials_to_use.client_id}:${clientSecret}`);
        const tokenResponse = await fetch(CHIRON_TEST_TOKEN_URL, {
          method: 'POST',
          headers: {
            'Authorization': `Basic ${basicAuth}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: 'grant_type=client_credentials',
        });

        if (!tokenResponse.ok) {
          const errorText = await tokenResponse.text();
          console.error('Token error:', errorText);
          throw new Error(`Token request failed: ${tokenResponse.status}`);
        }

        const tokenData = await tokenResponse.json();
        accessToken = tokenData.access_token;
      } catch (tokenError) {
        console.error('OAuth token error:', tokenError);
        
        await supabase.from('chiron_test_rides').insert({
          company_id: companyId,
          ritnummer: finalRitnummer,
          status: type,
          success: false,
          error_message: 'OAuth authenticatie mislukt',
        });

        return new Response(
          JSON.stringify({ success: false, error: 'OAuth authenticatie mislukt', ritnummer: finalRitnummer }),
          { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // Format KBO number using central utility (ensures 10 digits)
    const kboNummer = formatKboNumber(company.kbo_number);
    console.log(`KBO number: raw="${company.kbo_number}", formatted="${kboNummer}"`);
    
    if (!kboNummer) {
      return new Response(
        JSON.stringify({ success: false, error: 'Ongeldig KBO-nummer voor dit bedrijf' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Build Chiron payload with REAL company data
    const now = new Date();
    let chironPayload: Record<string, unknown>;

    if (type === 'vertrek') {
      chironPayload = {
        status: 'vertrek',
        ritnummer: finalRitnummer,
        broncreatiedatum: formatChironDateTime(now.toISOString()),
        rit: {
          taxibedrijf: {
            aanbieder: {
              registratie: kboNummer,
              naam: company.name || 'Test Taxibedrijf',
            }
          },
          voertuig: {
            nummerplaat,
          },
          uitvoerder: {
            bestuurderspasnummer,
          },
          vertrektijdstip: formatChironDateTime(now.toISOString()),
          vertrekpunt: {
            lengtegraad: 4.35170,
            breedtegraad: 50.85030,
          },
        },
      };
    } else {
      const arrivalTime = new Date(now.getTime() + 20 * 60 * 1000);
      chironPayload = {
        status: 'aankomst',
        ritnummer: finalRitnummer,
        broncreatiedatum: formatChironDateTime(now.toISOString()),
        rit: {
          taxibedrijf: {
            aanbieder: {
              registratie: kboNummer,
              naam: company.name || 'Test Taxibedrijf',
            }
          },
          voertuig: {
            nummerplaat,
          },
          uitvoerder: {
            bestuurderspasnummer,
          },
          vertrektijdstip: formatChironDateTime(now.toISOString()),
          vertrekpunt: {
            lengtegraad: 4.35170,
            breedtegraad: 50.85030,
          },
          aankomsttijdstip: formatChironDateTime(arrivalTime.toISOString()),
          aankomstpunt: {
            lengtegraad: 3.71740,
            breedtegraad: 51.05430,
          },
        },
      };
    }

    console.log('=== CHIRON PAYLOAD (REAL DATA) ===');
    console.log(JSON.stringify(chironPayload, null, 2));
    console.log('===================================');

    // Send to Chiron TEST API (or simulate for demo mode)
    let chironSuccess = false;
    let chironResponse: unknown = null;
    let errorMessage: string | null = null;

    if (isDemoMode) {
      await new Promise(resolve => setTimeout(resolve, 150));
      chironSuccess = true;
      chironResponse = { demo: true, message: 'Simulated success', ritnummer: finalRitnummer };
      console.log('Demo mode: simulated successful response');
    } else {
      try {
        const apiResponse = await fetch(CHIRON_TEST_API_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify(chironPayload),
        });

        const responseText = await apiResponse.text();
        console.log(`Chiron response (${apiResponse.status}):`, responseText);

        try {
          chironResponse = JSON.parse(responseText);
        } catch {
          chironResponse = { raw: responseText };
        }

        if (apiResponse.status === 201 || apiResponse.status === 200) {
          chironSuccess = true;
        } else {
          errorMessage = `Chiron API fout: ${apiResponse.status}`;
          if (typeof chironResponse === 'object' && chironResponse !== null) {
            const resp = chironResponse as Record<string, unknown>;
            if (resp.message) errorMessage = String(resp.message);
            if (resp.error) errorMessage = String(resp.error);
          }
        }
      } catch (apiError) {
        console.error('Chiron API error:', apiError);
        errorMessage = apiError instanceof Error ? apiError.message : 'Onbekende API fout';
        chironResponse = { error: errorMessage };
      }
    }

    // Save test ride result
    const { error: insertError } = await supabase.from('chiron_test_rides').insert({
      company_id: companyId,
      ritnummer: finalRitnummer,
      status: type,
      success: chironSuccess,
      chiron_response: chironResponse,
      error_message: errorMessage,
    });

    if (insertError) {
      console.error('Insert error:', insertError);
    }

    // Check if test phase is complete (10 successful messages)
    if (chironSuccess) {
      const { data: successfulRides } = await supabase
        .from('chiron_test_rides')
        .select('id')
        .eq('company_id', companyId)
        .eq('success', true);

      if (successfulRides && successfulRides.length >= 10) {
        console.log('Test phase complete! 10 successful messages sent.');
      }
    }

    return new Response(
      JSON.stringify({
        success: chironSuccess,
        ritnummer: finalRitnummer,
        error: errorMessage,
        response: chironResponse,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Unexpected error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Onbekende fout',
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
