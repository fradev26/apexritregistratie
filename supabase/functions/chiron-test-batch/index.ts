import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { safeDecrypt } from '../_shared/crypto.ts';
import { formatKboNumber } from '../_shared/kbo.ts';
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Chiron environment URLs (test and production)
const CHIRON_TOKEN_URLS = {
  test: 'https://mow-acc.api.vlaanderen.be/oauth/token',
  production: 'https://mow.api.vlaanderen.be/oauth/token',
};
const CHIRON_API_URLS = {
  test: 'https://mow-acc.api.vlaanderen.be/chiron/taxirit',
  production: 'https://mow.api.vlaanderen.be/chiron/taxirit',
};

interface BatchRequest {
  companyId: string;
}

interface RideResult {
  ritnummer: string;
  vertrekSuccess: boolean;
  vertrekError: string | null;
  aankomstSuccess: boolean;
  aankomstError: string | null;
}

interface BatchResponse {
  success: boolean;
  totalRides: number;
  successfulRides: number;
  failedRides: number;
  rides: RideResult[];
  error?: string;
}

function generateRitnummer(companyId: string, rideNumber: number): string {
  const timestamp = Date.now().toString(36);
  const paddedNum = rideNumber.toString().padStart(2, '0');
  return `TEST-${companyId.substring(0, 4)}-${paddedNum}-${timestamp}`.toUpperCase();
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

    const { companyId }: BatchRequest = await req.json();

    if (!companyId) {
      return new Response(
        JSON.stringify({ success: false, error: 'Company ID is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Starting batch test for company: ${companyId}`);

    // Fetch company details
    const { data: company, error: companyError } = await supabase
      .from('companies')
      .select('name, kbo_number')
      .eq('id', companyId)
      .single();

    if (companyError || !company) {
      console.error('Company fetch error:', companyError);
      return new Response(
        JSON.stringify({ success: false, error: 'Company not found' }),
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

    // Fetch Chiron credentials — ALWAYS prefer test-environment credentials for the test phase,
    // regardless of is_active flag (test credentials are often deactivated once production goes live).
    let { data: credentials, error: credError } = await supabase
      .from('company_api_credentials')
      .select('*')
      .eq('company_id', companyId)
      .eq('provider', 'chiron')
      .eq('environment', 'test')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    // Fallback: any active credentials (production), but we will STILL use the test API endpoints below.
    if (!credentials) {
      const { data: fallback, error: fallbackErr } = await supabase
        .from('company_api_credentials')
        .select('*')
        .eq('company_id', companyId)
        .eq('provider', 'chiron')
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      credentials = fallback;
      credError = fallbackErr;
    }

    if (credError || !credentials) {
      console.error('Credentials fetch error:', credError);
      return new Response(
        JSON.stringify({ success: false, error: 'No Chiron credentials found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Decrypt client_secret using shared crypto library
    let clientSecret = credentials.client_secret;
    if (encryptionKey && clientSecret) {
      clientSecret = await safeDecrypt(clientSecret, encryptionKey);
    }

    // Check for DEMO mode
    const isDemoMode = credentials.client_id?.startsWith('DEMO-') || credentials.client_id?.startsWith('TEST-');
    console.log(`Demo mode: ${isDemoMode}`);

    let accessToken = 'DEMO-TOKEN';

    if (!isDemoMode) {
      // ALWAYS use test endpoints in the test-batch function, even if credentials are flagged as production.
      const tokenUrl = CHIRON_TOKEN_URLS.test;
      console.log(`Fetching OAuth token from: ${tokenUrl}`);
      const authHeader = btoa(`${credentials.client_id}:${clientSecret}`);
      const tokenResponse = await fetch(tokenUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: `Basic ${authHeader}`,
        },
        body: 'grant_type=client_credentials',
      });

      if (!tokenResponse.ok) {
        const errorText = await tokenResponse.text();
        console.error('OAuth token error:', errorText);
        return new Response(
          JSON.stringify({ 
            success: false, 
            error: `OAuth authentication failed: ${tokenResponse.status}` 
          }),
          { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const tokenData = await tokenResponse.json();
      accessToken = tokenData.access_token;
      console.log('OAuth token obtained successfully');
    }

    // Format KBO number using central utility (ensures 10 digits)
    console.log(`Company KBO from DB: "${company.kbo_number}"`);
    const kboNumber = formatKboNumber(company.kbo_number);
    console.log(`Formatted KBO number: "${kboNumber}"`);
    
    if (!kboNumber) {
      console.error('Invalid KBO number:', company.kbo_number);
      return new Response(
        JSON.stringify({ success: false, error: 'Ongeldig KBO-nummer voor dit bedrijf' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Process 10 rides
    const results: RideResult[] = [];
    let successfulRides = 0;

    for (let rideNumber = 1; rideNumber <= 10; rideNumber++) {
      const ritnummer = generateRitnummer(companyId, rideNumber);
      console.log(`Processing ride ${rideNumber}/10: ${ritnummer}`);

      const rideResult: RideResult = {
        ritnummer,
        vertrekSuccess: false,
        vertrekError: null,
        aankomstSuccess: false,
        aankomstError: null,
      };

      // Send VERTREK (departure) with REAL company data
      const now = new Date();
      const vertrekPayload = {
        status: 'vertrek',
        ritnummer,
        broncreatiedatum: formatChironDateTime(now.toISOString()),
        rit: {
          taxibedrijf: {
            aanbieder: {
              registratie: kboNumber,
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
            lengtegraad: 4.3517 + (Math.random() * 0.01),
            breedtegraad: 50.8503 + (Math.random() * 0.01),
          },
        },
      };
      
      console.log(`Vertrek payload for ride ${rideNumber}:`, JSON.stringify(vertrekPayload, null, 2));

      try {
        if (isDemoMode) {
          await new Promise(resolve => setTimeout(resolve, 100));
          rideResult.vertrekSuccess = true;

          await supabase.from('chiron_test_rides').insert({
            company_id: companyId,
            ritnummer,
            status: 'vertrek',
            success: true,
            sent_at: new Date().toISOString(),
            chiron_response: { demo: true, message: 'Simulated success' },
            error_message: null,
          });
        } else {
          const apiUrl = CHIRON_API_URLS.test;
          const vertrekResponse = await fetch(apiUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${accessToken}`,
            },
            body: JSON.stringify(vertrekPayload),
          });

          const vertrekData = await vertrekResponse.text();
          rideResult.vertrekSuccess = vertrekResponse.ok || vertrekResponse.status === 201;

          if (!rideResult.vertrekSuccess) {
            rideResult.vertrekError = `${vertrekResponse.status}: ${vertrekData.substring(0, 200)}`;
          }

          let parsedResponse = null;
          try {
            parsedResponse = vertrekData ? JSON.parse(vertrekData) : null;
          } catch {
            parsedResponse = { raw: vertrekData };
          }

          await supabase.from('chiron_test_rides').insert({
            company_id: companyId,
            ritnummer,
            status: 'vertrek',
            success: rideResult.vertrekSuccess,
            sent_at: new Date().toISOString(),
            chiron_response: parsedResponse,
            error_message: rideResult.vertrekError,
          });
        }

      } catch (error) {
        rideResult.vertrekError = error instanceof Error ? error.message : 'Unknown error';
        console.error(`Vertrek error for ${ritnummer}:`, error);
      }

      // Send AANKOMST (arrival) only if vertrek succeeded
      if (rideResult.vertrekSuccess) {
        await new Promise(resolve => setTimeout(resolve, 500));

        const arrivalTime = new Date();
        const aankomstPayload = {
          status: 'aankomst',
          ritnummer,
          broncreatiedatum: formatChironDateTime(now.toISOString()),
          rit: {
            taxibedrijf: {
              aanbieder: {
                registratie: kboNumber,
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
              lengtegraad: 4.3517 + (Math.random() * 0.01),
              breedtegraad: 50.8503 + (Math.random() * 0.01),
            },
            aankomsttijdstip: formatChironDateTime(arrivalTime.toISOString()),
            aankomstpunt: {
              lengtegraad: 4.3517 + (Math.random() * 0.01),
              breedtegraad: 50.8503 + (Math.random() * 0.01),
            },
          },
        };

        try {
          if (isDemoMode) {
            await new Promise(resolve => setTimeout(resolve, 100));
            rideResult.aankomstSuccess = true;

            await supabase.from('chiron_test_rides').insert({
              company_id: companyId,
              ritnummer,
              status: 'aankomst',
              success: true,
              sent_at: new Date().toISOString(),
              chiron_response: { demo: true, message: 'Simulated success' },
              error_message: null,
            });
          } else {
            const apiUrl = CHIRON_API_URLS.test;
            const aankomstResponse = await fetch(apiUrl, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${accessToken}`,
              },
              body: JSON.stringify(aankomstPayload),
            });

            const aankomstData = await aankomstResponse.text();
            rideResult.aankomstSuccess = aankomstResponse.ok || aankomstResponse.status === 201;

            if (!rideResult.aankomstSuccess) {
              rideResult.aankomstError = `${aankomstResponse.status}: ${aankomstData.substring(0, 200)}`;
            }

            let parsedResponse = null;
            try {
              parsedResponse = aankomstData ? JSON.parse(aankomstData) : null;
            } catch {
              parsedResponse = { raw: aankomstData };
            }

            await supabase.from('chiron_test_rides').insert({
              company_id: companyId,
              ritnummer,
              status: 'aankomst',
              success: rideResult.aankomstSuccess,
              sent_at: new Date().toISOString(),
              chiron_response: parsedResponse,
              error_message: rideResult.aankomstError,
            });
          }

        } catch (error) {
          rideResult.aankomstError = error instanceof Error ? error.message : 'Unknown error';
          console.error(`Aankomst error for ${ritnummer}:`, error);
        }
      }

      if (rideResult.vertrekSuccess && rideResult.aankomstSuccess) {
        successfulRides++;
      }

      results.push(rideResult);

      if (rideNumber < 10) {
        await new Promise(resolve => setTimeout(resolve, 300));
      }
    }

    console.log(`Batch test completed: ${successfulRides}/10 successful rides`);

    const response: BatchResponse = {
      success: successfulRides >= 10,
      totalRides: 10,
      successfulRides,
      failedRides: 10 - successfulRides,
      rides: results,
    };

    return new Response(
      JSON.stringify(response),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Batch test error:', error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
