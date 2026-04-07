import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://esm.sh/zod@3.23.8";
import { safeDecrypt } from "../_shared/crypto.ts";
import { formatKboNumber } from "../_shared/kbo.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const BodySchema = z.object({
  rideId: z.string().uuid("Invalid ride ID format"),
});

function formatChironDateTime(isoString: string): string {
  const date = new Date(isoString);
  return date.toISOString().slice(0, 19);
}

function normalizeLicensePlate(plate: string): string {
  return plate.replace(/[^A-Z0-9]/gi, '').toUpperCase();
}

interface ChironCredentials {
  client_id: string;
  client_secret: string;
  environment: 'test' | 'production';
}

async function getCompanyCredentials(supabase: any, companyId: string): Promise<ChironCredentials | null> {
  const encryptionKey = Deno.env.get('CREDENTIALS_ENCRYPTION_KEY');

  // Try production first, then test
  for (const env of ['production', 'test'] as const) {
    const { data } = await supabase
      .from('company_api_credentials')
      .select('client_id, client_secret, environment')
      .eq('company_id', companyId)
      .eq('provider', 'chiron')
      .eq('is_active', true)
      .eq('environment', env)
      .maybeSingle();

    if (data?.client_id && data?.client_secret) {
      let clientSecret = data.client_secret;
      if (encryptionKey) {
        clientSecret = await safeDecrypt(data.client_secret, encryptionKey) || data.client_secret;
      }
      return { client_id: data.client_id, client_secret: clientSecret, environment: data.environment };
    }
  }
  return null;
}

async function fetchWithRetry(url: string, options: RequestInit, maxRetries = 2): Promise<Response> {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(url, options);
      return response;
    } catch (err) {
      const isTransient = err instanceof Error && (
        err.message.includes('close_notify') ||
        err.message.includes('connection error') ||
        err.message.includes('connection reset') ||
        err.message.includes('ECONNRESET')
      );
      if (isTransient && attempt < maxRetries) {
        console.warn(`[close-orphaned-ride] Transient error on attempt ${attempt + 1}, retrying...`);
        await new Promise(r => setTimeout(r, (attempt + 1) * 500));
        continue;
      }
      throw err;
    }
  }
  throw new Error('Unreachable');
}

async function getAccessToken(credentials: ChironCredentials): Promise<string> {
  const tokenUrl = credentials.environment === 'production'
    ? 'https://mow.api.vlaanderen.be/oauth/token'
    : 'https://mow-acc.api.vlaanderen.be/oauth/token';

  const basicAuth = btoa(`${credentials.client_id}:${credentials.client_secret}`);

  const response = await fetchWithRetry(tokenUrl, {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${basicAuth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error('[close-orphaned-ride] OAuth error:', errorText);
    throw new Error(`OAuth failed: ${response.status}`);
  }

  const data = await response.json();
  return data.access_token;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const supabase = createClient(supabaseUrl, serviceRoleKey);

  try {
    // Validate input
    const parsed = BodySchema.safeParse(await req.json());
    if (!parsed.success) {
      return new Response(
        JSON.stringify({ error: 'Validation failed', details: parsed.error.flatten().fieldErrors }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { rideId } = parsed.data;

    // Fetch the ride with all needed data
    const { data: ride, error: rideError } = await supabase
      .from('rides')
      .select(`
        id, ritnummer, company_id, start_time, start_lat, start_lng,
        chiron_status, is_error,
        drivers(bestuurderspasnummer),
        vehicles(nummerplaat)
      `)
      .eq('id', rideId)
      .single();

    if (rideError || !ride) {
      console.error('[close-orphaned-ride] Ride not found:', rideError);
      return new Response(
        JSON.stringify({ error: 'Rit niet gevonden' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Skip if already closed
    if (ride.chiron_status === 'aankomst') {
      return new Response(
        JSON.stringify({ success: true, message: 'Rit was al afgesloten' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Fetch company info for KBO + name
    const { data: company } = await supabase
      .from('companies')
      .select('kbo_number, name')
      .eq('id', ride.company_id)
      .single();

    if (!company?.kbo_number) {
      console.error('[close-orphaned-ride] Company KBO not found');
      // Still mark as error in DB
      await markRideAsError(supabase, rideId, 'Chiron-afsluiting mislukt: KBO-nummer niet gevonden');
      return new Response(
        JSON.stringify({ success: false, error: 'KBO-nummer niet gevonden', dbUpdated: true }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get Chiron credentials
    const credentials = await getCompanyCredentials(supabase, ride.company_id);
    if (!credentials) {
      await markRideAsError(supabase, rideId, 'Chiron-afsluiting mislukt: geen API-credentials gevonden');
      return new Response(
        JSON.stringify({ success: false, error: 'Geen API-credentials', dbUpdated: true }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Build Chiron arrival payload
    const now = new Date();
    const kboFormatted = formatKboNumber(company.kbo_number) || company.kbo_number;
    const nummerplaat = ride.vehicles?.nummerplaat ? normalizeLicensePlate(ride.vehicles.nummerplaat) : '';
    const bestuurderspasnummer = ride.drivers?.bestuurderspasnummer || '';

    // Use departure location as arrival location (best approximation)
    const arrivalLat = ride.start_lat || 0;
    const arrivalLng = ride.start_lng || 0;

    const chironPayload = {
      status: 'aankomst',
      ritnummer: ride.ritnummer,
      broncreatiedatum: formatChironDateTime(now.toISOString()),
      rit: {
        taxibedrijf: {
          aanbieder: {
            registratie: kboFormatted,
            naam: company.name || 'Onbekend Taxibedrijf',
          }
        },
        voertuig: { nummerplaat },
        uitvoerder: { bestuurderspasnummer },
        vertrektijdstip: ride.start_time ? formatChironDateTime(ride.start_time) : formatChironDateTime(now.toISOString()),
        vertrekpunt: {
          lengtegraad: ride.start_lng || 0,
          breedtegraad: ride.start_lat || 0,
        },
        aankomsttijdstip: formatChironDateTime(now.toISOString()),
        aankomstpunt: {
          lengtegraad: arrivalLng,
          breedtegraad: arrivalLat,
        },
      },
    };

    console.log('[close-orphaned-ride] Sending to Chiron:', JSON.stringify(chironPayload));

    // Send to Chiron
    let chironSuccess = false;
    let chironError = '';

    try {
      const accessToken = await getAccessToken(credentials);
      const apiUrl = credentials.environment === 'production'
        ? 'https://mow.api.vlaanderen.be/chiron/taxirit'
        : 'https://mow-acc.api.vlaanderen.be/chiron/taxirit';

      const response = await fetchWithRetry(apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(chironPayload),
      });

      const responseText = await response.text();
      console.log('[close-orphaned-ride] Chiron response:', response.status, responseText);

      if (response.ok) {
        chironSuccess = true;
      } else {
        chironError = `Chiron API ${response.status}: ${responseText}`;
      }
    } catch (err) {
      chironError = err instanceof Error ? err.message : 'Chiron API onbereikbaar';
      console.error('[close-orphaned-ride] Chiron API error:', chironError);
    }

    // Update ride in database
    const managerNote = chironSuccess
      ? 'Automatisch afgesloten via Chiron API (vastgelopen rit)'
      : `Automatisch als fout gemarkeerd. Chiron-afsluiting mislukt: ${chironError}`;

    const { error: updateError } = await supabase
      .from('rides')
      .update({
        chiron_status: chironSuccess ? 'aankomst' : 'vertrek',
        is_error: true,
        end_time: now.toISOString(),
        end_lat: arrivalLat,
        end_lng: arrivalLng,
        manager_note: managerNote,
      })
      .eq('id', rideId);

    if (updateError) {
      console.error('[close-orphaned-ride] DB update error:', updateError);
    }

    return new Response(
      JSON.stringify({
        success: chironSuccess,
        dbUpdated: !updateError,
        message: chironSuccess
          ? 'Rit afgesloten bij Chiron en gemarkeerd als fout'
          : `Rit gemarkeerd als fout. Chiron-melding mislukt: ${chironError}`,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('[close-orphaned-ride] Error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

async function markRideAsError(supabase: any, rideId: string, note: string) {
  await supabase
    .from('rides')
    .update({
      is_error: true,
      end_time: new Date().toISOString(),
      manager_note: note,
    })
    .eq('id', rideId);
}
