import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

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
  const supabase = createClient(supabaseUrl, supabaseKey);

  const { data, error } = await supabase
    .from('company_api_credentials')
    .select('client_id, client_secret, environment')
    .eq('company_id', companyId)
    .eq('provider', 'chiron')
    .eq('is_active', true)
    .single();

  if (error || !data) {
    console.log('No company-specific Chiron credentials found, falling back to global');
    return null;
  }

  if (!data.client_id || !data.client_secret) {
    return null;
  }

  return {
    client_id: data.client_id,
    client_secret: data.client_secret,
    environment: data.environment as 'test' | 'production',
  };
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

  const response = await fetch(tokenUrl, {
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
    const payload = await req.json();
    
    console.log('Received payload:', JSON.stringify(payload));

    // Validate required fields
    if (!payload.status || !payload.ritnummer) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields: status, ritnummer' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Try to get company-specific credentials first
    let credentials: ChironCredentials | null = null;
    let cacheKey = 'global';

    if (payload.companyId) {
      credentials = await getCompanyCredentials(payload.companyId);
      if (credentials) {
        cacheKey = payload.companyId;
      }
    }

    // Fall back to global credentials if no company credentials found
    if (!credentials) {
      const globalClientId = Deno.env.get('CHIRON_CLIENT_ID');
      const globalClientSecret = Deno.env.get('CHIRON_CLIENT_SECRET');

      if (!globalClientId || !globalClientSecret) {
        return new Response(
          JSON.stringify({ error: 'Chiron credentials not configured for this company' }),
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

    // Build the request body according to Chiron API spec
    // Note: Chiron expects 'kboNummer' not 'kboNummerExploitant'
    const chironPayload: Record<string, unknown> = {
      status: payload.status,
      ritnummer: payload.ritnummer,
      nummerplaatVoertuig: payload.nummerplaatVoertuig,
      bestuurderspasnummer: payload.bestuurderspasnummer,
      kboNummer: payload.kboNummerExploitant,
    };

    if (payload.status === 'vertrek') {
      chironPayload.vertrektijdstip = payload.vertrektijdstip;
      chironPayload.vertrekpuntLengtegraad = payload.vertrekpuntLengtegraad;
      chironPayload.vertrekpuntBreedtegraad = payload.vertrekpuntBreedtegraad;
    } else if (payload.status === 'aankomst') {
      chironPayload.aankomsttijdstip = payload.aankomsttijdstip;
      chironPayload.aankomstpuntLengtegraad = payload.aankomstpuntLengtegraad;
      chironPayload.aankomstpuntBreedtegraad = payload.aankomstpuntBreedtegraad;
      if (payload.afstand !== undefined) {
        chironPayload.afstand = payload.afstand;
      }
      if (payload.kostprijs !== undefined) {
        chironPayload.kostprijs = payload.kostprijs;
      }
    }

    console.log('Sending to Chiron:', JSON.stringify(chironPayload));

    const response = await fetch(apiUrl, {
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
