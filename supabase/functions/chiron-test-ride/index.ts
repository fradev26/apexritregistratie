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

    // Fetch API credentials - prioritize test environment for test rides
    const { data: credentials, error: credError } = await supabase
      .from('company_api_credentials')
      .select('*')
      .eq('company_id', companyId)
      .eq('provider', 'chiron')
      .eq('is_active', true)
      .eq('environment', 'test')  // Prioritize test environment for test rides
      .maybeSingle();  // Use maybeSingle instead of single to handle 0-1 results gracefully

    // If no test credentials, try production as fallback (but still use test API endpoints)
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

    // Use the found credentials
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
      // Generate new ritnummer for vertrek
      const uniqueRitnummers = new Set(existingRides?.map((r) => r.ritnummer) || []);
      const rideNumber = uniqueRitnummers.size + 1;
      finalRitnummer = generateRitnummer(companyId, rideNumber);
    } else if (type === 'aankomst' && !ritnummer) {
      // For aankomst without ritnummer, find the last vertrek that doesn't have aankomst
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
        // Check if aankomst already exists for this ritnummer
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
        
        // Save failed attempt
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

    // Build Chiron payload - using NESTED structure as required by Chiron API
    // The error "kbonummer is niet ingevuld" occurs because KBO must be at rit.taxibedrijf.aanbieder.registratie
    const now = new Date();
    let chironPayload: Record<string, unknown>;

    // Format KBO number using central utility (ensures 10 digits)
    const kboNummer = formatKboNumber(company.kbo_number);
    console.log(`KBO number: raw="${company.kbo_number}", formatted="${kboNummer}"`);
    
    if (!kboNummer) {
      return new Response(
        JSON.stringify({ success: false, error: 'Ongeldig KBO-nummer voor dit bedrijf' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (type === 'vertrek') {
      // Use formatChironDateTime for all timestamps to match production proxy behavior
      chironPayload = {
        status: 'vertrek',
        ritnummer: finalRitnummer,
        broncreatiedatum: formatChironDateTime(now.toISOString()),
        rit: {
          taxibedrijf: {
            aanbieder: {
              registratie: kboNummer,  // KBO nummer op de correcte geneste locatie
              naam: company.name || 'Test Taxibedrijf',
            }
          },
          voertuig: {
            nummerplaat: '1TEST123',
          },
          uitvoerder: {
            bestuurderspasnummer: '0000000001',
          },
          vertrektijdstip: formatChironDateTime(now.toISOString()),
          vertrekpunt: {
            lengtegraad: 4.35170,
            breedtegraad: 50.85030,
          },
        },
      };
    } else {
      // Aankomst - add 20 minutes to simulate trip
      // Use formatChironDateTime for all timestamps to match production proxy behavior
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
            nummerplaat: '1TEST123',
          },
          uitvoerder: {
            bestuurderspasnummer: '0000000001',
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
          afstand: {
            waarde: 56.500,  // km, 3 decimalen, genest onder 'waarde'
          },
          kostprijs: {
            waarde: 85.00,  // EUR, 2 decimalen, genest onder 'waarde'
          },
        },
      };
    }

    console.log('=== CHIRON PAYLOAD (NESTED STRUCTURE) ===');
    console.log(JSON.stringify(chironPayload, null, 2));
    console.log('==========================================');

    // Send to Chiron TEST API (or simulate for demo mode)
    let chironSuccess = false;
    let chironResponse: unknown = null;
    let errorMessage: string | null = null;

    if (isDemoMode) {
      // Simulate successful response for demo mode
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

        // Try to parse as JSON
        try {
          chironResponse = JSON.parse(responseText);
        } catch {
          chironResponse = { raw: responseText };
        }

        // Chiron returns 201 for success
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
        // Mark test phase as complete (but don't activate production yet)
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
