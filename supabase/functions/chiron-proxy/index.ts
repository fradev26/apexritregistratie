import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://esm.sh/zod@3.23.8";
import { safeDecrypt } from "../_shared/crypto.ts";
import { formatKboNumber } from "../_shared/kbo.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

// ============= HELPER FUNCTIONS =============

/**
 * Formats a timestamp to Chiron-compatible LocalDateTime format.
 * Chiron requires: "2026-02-07T20:29:55" (no milliseconds or timezone)
 * Input can be ISO string with timezone (e.g., "2026-02-07T20:29:55.978+00:00")
 */
function formatChironDateTime(isoString: string): string {
  const date = new Date(isoString);
  // Return YYYY-MM-DDTHH:mm:ss format (slice removes milliseconds and Z)
  return date.toISOString().slice(0, 19);
}

/**
 * Normalizes license plate by removing all non-alphanumeric characters.
 * Chiron API only accepts alphanumeric characters (CH1212 error).
 * Example: "T-XAS-686" -> "TXAS686"
 */
function normalizeLicensePlate(plate: string): string {
  return plate.replace(/[^A-Z0-9]/gi, '').toUpperCase();
}

interface RideDepartureData {
  start_time: string;
  start_lat: number;
  start_lng: number;
}

/**
 * Fetches departure data from rides table for arrival payload completion.
 * Chiron requires full trip data (departure + arrival) in the arrival message.
 */
async function getDepartureData(ritnummer: string, companyId: string): Promise<RideDepartureData | null> {
  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const supabase = createClient(supabaseUrl, supabaseKey);

  console.log(`[getDepartureData] Looking for ride: ${ritnummer}, company: ${companyId}`);

  const { data, error } = await supabase
    .from('rides')
    .select('start_time, start_lat, start_lng')
    .eq('ritnummer', ritnummer)
    .eq('company_id', companyId)
    .maybeSingle();

  if (error) {
    console.error('[getDepartureData] Database error:', error);
    return null;
  }

  if (!data || !data.start_time || data.start_lat === null || data.start_lng === null) {
    console.log('[getDepartureData] Incomplete departure data:', data);
    return null;
  }

  console.log('[getDepartureData] Found departure data:', {
    start_time: data.start_time,
    start_lat: data.start_lat,
    start_lng: data.start_lng
  });

  return {
    start_time: data.start_time,
    start_lat: data.start_lat,
    start_lng: data.start_lng,
  };
}

// ============= END HELPER FUNCTIONS =============

// ============= INPUT VALIDATION SCHEMAS =============

// Base payload schema with common required fields
const basePayloadSchema = z.object({
  status: z.enum(['vertrek', 'aankomst'], {
    errorMap: () => ({ message: "Status must be 'vertrek' or 'aankomst'" })
  }),
  ritnummer: z.string()
    .min(1, "Ritnummer is required")
    .max(50, "Ritnummer must be 50 characters or less")
    .regex(/^[A-Z0-9\-_]+$/i, "Ritnummer contains invalid characters"),
  nummerplaatVoertuig: z.string()
    .min(1, "License plate is required")
    .max(15, "License plate must be 15 characters or less")
    .regex(/^[A-Z0-9\-]+$/i, "License plate contains invalid characters"),
  bestuurderspasnummer: z.string()
    .min(1, "Driver pass number is required")
    .max(20, "Driver pass number must be 20 characters or less"),
  kboNummerExploitant: z.string()
    .min(1, "KBO number is required")
    .max(15, "KBO number must be 15 characters or less")
    .transform(val => formatKboNumber(val) || val)
    .refine(val => /^\d{10}$/.test(val), "KBO number must be exactly 10 digits"),
  companyId: z.string().uuid("Invalid company ID format").optional(),
});

// Departure (vertrek) specific fields
const departureSchema = basePayloadSchema.extend({
  status: z.literal('vertrek'),
  vertrektijdstip: z.string()
    .min(1, "Departure time is required")
    .refine((val) => !isNaN(Date.parse(val)), "Invalid datetime format"),
  vertrekpuntLengtegraad: z.number()
    .min(-180, "Longitude must be >= -180")
    .max(180, "Longitude must be <= 180"),
  vertrekpuntBreedtegraad: z.number()
    .min(-90, "Latitude must be >= -90")
    .max(90, "Latitude must be <= 90"),
});

// Arrival (aankomst) specific fields
const arrivalSchema = basePayloadSchema.extend({
  status: z.literal('aankomst'),
  aankomsttijdstip: z.string()
    .min(1, "Arrival time is required")
    .refine((val) => !isNaN(Date.parse(val)), "Invalid datetime format"),
  aankomstpuntLengtegraad: z.number()
    .min(-180, "Longitude must be >= -180")
    .max(180, "Longitude must be <= 180"),
  aankomstpuntBreedtegraad: z.number()
    .min(-90, "Latitude must be >= -90")
    .max(90, "Latitude must be <= 90"),
});

// Combined schema using discriminated union
const chironPayloadSchema = z.discriminatedUnion('status', [departureSchema, arrivalSchema]);

// ============= END VALIDATION SCHEMAS =============

// Token cache per company
const tokenCache: Map<string, { token: string; expiresAt: number }> = new Map();

interface ChironCredentials {
  client_id: string;
  client_secret: string;
  environment: 'test' | 'production';
}

async function getCompanyCredentials(companyId: string): Promise<ChironCredentials | null> {
  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const encryptionKey = Deno.env.get('CREDENTIALS_ENCRYPTION_KEY');
  const supabase = createClient(supabaseUrl, supabaseKey);

  console.log(`[getCompanyCredentials] Looking for credentials for company: ${companyId}`);

  // Try to get production credentials first, then fall back to test
  const { data: prodData, error: prodError } = await supabase
    .from('company_api_credentials')
    .select('client_id, client_secret, environment')
    .eq('company_id', companyId)
    .eq('provider', 'chiron')
    .eq('is_active', true)
    .eq('environment', 'production')
    .maybeSingle();

  console.log(`[getCompanyCredentials] Production query result:`, { prodData: prodData ? 'found' : null, prodError });

  let data = prodData;
  
  // Fall back to test environment if no production credentials
  if (!data) {
    const { data: testData, error: testError } = await supabase
      .from('company_api_credentials')
      .select('client_id, client_secret, environment')
      .eq('company_id', companyId)
      .eq('provider', 'chiron')
      .eq('is_active', true)
      .eq('environment', 'test')
      .maybeSingle();
    
    console.log(`[getCompanyCredentials] Test query result:`, { testData: testData ? 'found' : null, testError });
    data = testData;
  }

  if (!data) {
    console.log('[getCompanyCredentials] No company-specific Chiron credentials found, falling back to global');
    return null;
  }

  console.log(`[getCompanyCredentials] Found credentials:`, { 
    client_id: data.client_id?.substring(0, 10) + '...', 
    environment: data.environment 
  });

  if (!data.client_id || !data.client_secret) {
    console.log('[getCompanyCredentials] Missing client_id or client_secret');
    return null;
  }

  // Decrypt client_secret if encryption key is available
  let clientSecret = data.client_secret;
  if (encryptionKey) {
    clientSecret = await safeDecrypt(data.client_secret, encryptionKey) || data.client_secret;
  }

  return {
    client_id: data.client_id,
    client_secret: clientSecret,
    environment: data.environment as 'test' | 'production',
  };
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
        console.warn(`[chiron-proxy] Transient error on attempt ${attempt + 1}, retrying in ${(attempt + 1) * 500}ms...`);
        await new Promise(r => setTimeout(r, (attempt + 1) * 500));
        continue;
      }
      throw err;
    }
  }
  throw new Error('Unreachable');
}

async function getAccessToken(credentials: ChironCredentials, cacheKey: string): Promise<string> {
  // Check if we have a valid cached token
  const cached = tokenCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.token;
  }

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
    console.error('OAuth error:', errorText);
    throw new Error(`OAuth failed: ${response.status}`);
  }

  const data = await response.json();
  
  // Cache the token (expires_in is in seconds, subtract 60 for safety margin)
  tokenCache.set(cacheKey, {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in - 60) * 1000,
  });

  return data.access_token;
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const rawPayload = await req.json();
    
    console.log('Received payload:', JSON.stringify(rawPayload));

    // Validate input using Zod schema
    const validationResult = chironPayloadSchema.safeParse(rawPayload);
    
    if (!validationResult.success) {
      const errors = validationResult.error.errors.map(e => ({
        field: e.path.join('.'),
        message: e.message
      }));
      console.error('Validation errors:', errors);
      return new Response(
        JSON.stringify({ 
          error: 'Validation failed',
          details: errors
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const payload = validationResult.data;

    // Try to get company-specific credentials first
    let credentials: ChironCredentials | null = null;
    let cacheKey = 'global';
    let companyName = 'Onbekend Taxibedrijf';  // Default name

    if (payload.companyId) {
      credentials = await getCompanyCredentials(payload.companyId);
      if (credentials) {
        cacheKey = payload.companyId;
      }
      
      // Fetch company name
      const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
      const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
      const supabase = createClient(supabaseUrl, supabaseKey);
      
      const { data: company } = await supabase
        .from('companies')
        .select('name')
        .eq('id', payload.companyId)
        .maybeSingle();
      
      if (company?.name) {
        companyName = company.name;
      }
    }

    // Fall back to global credentials if no company credentials found
    if (!credentials) {
      const globalClientId = Deno.env.get('CHIRON_CLIENT_ID');
      const globalClientSecret = Deno.env.get('CHIRON_CLIENT_SECRET');

      if (!globalClientId || !globalClientSecret) {
        console.error('No Chiron credentials found for company:', payload.companyId);
        return new Response(
          JSON.stringify({ 
            error: 'API-koppeling niet ingesteld',
            code: 'NO_API_CONNECTION',
            message: 'Uw bedrijf heeft nog geen Chiron API-koppeling geconfigureerd. Vraag uw manager om de API-instellingen te configureren.'
          }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      credentials = {
        client_id: globalClientId,
        client_secret: globalClientSecret,
        environment: 'test',
      };
    }

    // Get access token
    const accessToken = await getAccessToken(credentials, cacheKey);

    // Use environment-specific API URL
    const apiUrl = credentials.environment === 'production'
      ? 'https://mow.api.vlaanderen.be/chiron/taxirit'
      : 'https://mow-acc.api.vlaanderen.be/chiron/taxirit';

    // Build the request body according to Chiron API spec using NESTED structure
    const now = new Date();
    
    // Normalize license plate - remove all non-alphanumeric characters (CH1212 fix)
    const normalizedPlate = normalizeLicensePlate(payload.nummerplaatVoertuig);
    console.log(`[chiron-proxy] License plate normalized: "${payload.nummerplaatVoertuig}" -> "${normalizedPlate}"`);
    
    // Base nested structure - use formatChironDateTime for all timestamps
    const chironPayload: Record<string, unknown> = {
      status: payload.status,
      ritnummer: payload.ritnummer,
      broncreatiedatum: formatChironDateTime(now.toISOString()),
      rit: {
        taxibedrijf: {
          aanbieder: {
            registratie: payload.kboNummerExploitant,
            naam: companyName,
          }
        },
        voertuig: {
          nummerplaat: normalizedPlate,  // Use normalized plate
        },
        uitvoerder: {
          bestuurderspasnummer: payload.bestuurderspasnummer,
        },
      },
    };

    const rit = chironPayload.rit as Record<string, unknown>;

    if (payload.status === 'vertrek') {
      // Format vertrektijdstip to Chiron-compatible LocalDateTime
      rit.vertrektijdstip = formatChironDateTime(payload.vertrektijdstip);
      rit.vertrekpunt = {
        lengtegraad: payload.vertrekpuntLengtegraad,
        breedtegraad: payload.vertrekpuntBreedtegraad,
      };
    } else if (payload.status === 'aankomst') {
      // For arrival: fetch departure data from database (CH1102, CH1103, CH1104 fix)
      // Chiron requires full trip data in arrival message
      let departureData: RideDepartureData | null = null;
      
      if (payload.companyId) {
        departureData = await getDepartureData(payload.ritnummer, payload.companyId);
      }
      
      if (!departureData) {
        console.error('[chiron-proxy] Could not fetch departure data for arrival message');
        return new Response(
          JSON.stringify({ 
            error: 'Vertrekgegevens niet gevonden',
            code: 'DEPARTURE_DATA_MISSING',
            message: 'De vertrekgegevens voor deze rit konden niet worden opgehaald uit de database. Zorg ervoor dat de rit correct is gestart.'
          }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      // Add departure data to the arrival payload - FORMAT to Chiron LocalDateTime
      rit.vertrektijdstip = formatChironDateTime(departureData.start_time);
      rit.vertrekpunt = {
        lengtegraad: departureData.start_lng,
        breedtegraad: departureData.start_lat,
      };
      
      // Add arrival data - FORMAT to Chiron LocalDateTime
      rit.aankomsttijdstip = formatChironDateTime(payload.aankomsttijdstip);
      rit.aankomstpunt = {
        lengtegraad: payload.aankomstpuntLengtegraad,
        breedtegraad: payload.aankomstpuntBreedtegraad,
      };
      
      console.log('[chiron-proxy] Arrival payload with departure data:', {
        vertrektijdstip: formatChironDateTime(departureData.start_time),
        vertrekpunt: { lat: departureData.start_lat, lng: departureData.start_lng },
        aankomsttijdstip: formatChironDateTime(payload.aankomsttijdstip),
        aankomstpunt: { lat: payload.aankomstpuntBreedtegraad, lng: payload.aankomstpuntLengtegraad }
      });
    }

    console.log('Sending to Chiron:', JSON.stringify(chironPayload));

    const response = await fetchWithRetry(apiUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(chironPayload),
    });

    const responseText = await response.text();
    console.log('Chiron response:', response.status, responseText);

    if (!response.ok) {
      return new Response(
        JSON.stringify({ 
          error: `Chiron API error: ${response.status}`,
          details: responseText 
        }),
        { status: response.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Parse response if it's JSON
    let responseData;
    try {
      responseData = responseText ? JSON.parse(responseText) : { success: true };
    } catch {
      responseData = { success: true, raw: responseText };
    }

    return new Response(
      JSON.stringify(responseData),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Proxy error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
