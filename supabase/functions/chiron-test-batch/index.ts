import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Chiron TEST environment URLs
const CHIRON_TEST_TOKEN_URL = 'https://authenticatie-acc.vlaanderen.be/op/v1/token';
const CHIRON_TEST_API_URL = 'https://mow-acc.api.vlaanderen.be/chiron/taxirit/v1/taxirit';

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

function decryptSecret(encryptedData: string, encryptionKey: string): string {
  try {
    const decoded = atob(encryptedData);
    const keyBytes = new TextEncoder().encode(encryptionKey);
    const dataBytes = new Uint8Array([...decoded].map((c) => c.charCodeAt(0)));
    const decrypted = new Uint8Array(dataBytes.length);
    for (let i = 0; i < dataBytes.length; i++) {
      decrypted[i] = dataBytes[i] ^ keyBytes[i % keyBytes.length];
    }
    return new TextDecoder().decode(decrypted);
  } catch {
    return encryptedData;
  }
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

    // Fetch active Chiron credentials
    const { data: credentials, error: credError } = await supabase
      .from('company_api_credentials')
      .select('*')
      .eq('company_id', companyId)
      .eq('provider', 'chiron')
      .eq('is_active', true)
      .single();

    if (credError || !credentials) {
      console.error('Credentials fetch error:', credError);
      return new Response(
        JSON.stringify({ success: false, error: 'No active Chiron credentials found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Decrypt client_secret if encrypted
    let clientSecret = credentials.client_secret;
    if (encryptionKey && clientSecret && clientSecret.length > 50) {
      try {
        clientSecret = decryptSecret(clientSecret, encryptionKey);
      } catch (e) {
        console.log('Secret decryption failed, using as-is');
      }
    }

    // Check for DEMO mode
    const isDemoMode = credentials.client_id?.startsWith('DEMO-') || credentials.client_id?.startsWith('TEST-');
    console.log(`Demo mode: ${isDemoMode}`);

    let accessToken = 'DEMO-TOKEN';

    if (!isDemoMode) {
      // Get OAuth token (reuse for all 10 rides) - only for real credentials
      console.log('Fetching OAuth token...');
      const authHeader = btoa(`${credentials.client_id}:${clientSecret}`);
      const tokenResponse = await fetch(CHIRON_TEST_TOKEN_URL, {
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

    // Format KBO number (ensure 10 digits)
    let kboNumber = company.kbo_number?.replace(/\D/g, '') || '';
    if (kboNumber.length === 9) {
      kboNumber = '0' + kboNumber;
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

      // Send VERTREK (departure)
      const vertrekPayload = {
        status: 'vertrek',
        ritnummer,
        broncreatiedatum: new Date().toISOString(),
        rit: {
          taxibedrijf: {
            aanbieder: {
              registratie: kboNumber,
              naam: company.name,
            },
          },
          voertuig: {
            nummerplaat: 'TEST-001',
          },
          uitvoerder: {
            bestuurderspasnummer: 'TEST-DRIVER-001',
          },
          vertrekpunt: {
            coordinaten: {
              latitude: 50.8503 + (Math.random() * 0.01),
              longitude: 4.3517 + (Math.random() * 0.01),
            },
          },
        },
      };

      try {
        if (isDemoMode) {
          // Simulate successful response for demo mode
          await new Promise(resolve => setTimeout(resolve, 100));
          rideResult.vertrekSuccess = true;

          // Log to database with simulated response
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
          const vertrekResponse = await fetch(CHIRON_TEST_API_URL, {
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

          // Log to database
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
        // Small delay between vertrek and aankomst
        await new Promise(resolve => setTimeout(resolve, 500));

        const aankomstPayload = {
          status: 'aankomst',
          ritnummer,
          broncreatiedatum: new Date().toISOString(),
          rit: {
            taxibedrijf: {
              aanbieder: {
                registratie: kboNumber,
                naam: company.name,
              },
            },
            voertuig: {
              nummerplaat: 'TEST-001',
            },
            uitvoerder: {
              bestuurderspasnummer: 'TEST-DRIVER-001',
            },
            aankomstpunt: {
              coordinaten: {
                latitude: 50.8503 + (Math.random() * 0.01),
                longitude: 4.3517 + (Math.random() * 0.01),
              },
            },
            afstand: {
              waarde: parseFloat((5 + Math.random() * 15).toFixed(3)),
            },
            kostprijs: {
              waarde: parseFloat((15 + Math.random() * 35).toFixed(2)),
            },
          },
        };

        try {
          if (isDemoMode) {
            // Simulate successful response for demo mode
            await new Promise(resolve => setTimeout(resolve, 100));
            rideResult.aankomstSuccess = true;

            // Log to database with simulated response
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
            const aankomstResponse = await fetch(CHIRON_TEST_API_URL, {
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

            // Log to database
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

      // Count successful complete rides
      if (rideResult.vertrekSuccess && rideResult.aankomstSuccess) {
        successfulRides++;
      }

      results.push(rideResult);

      // Small delay between rides to avoid rate limiting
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
