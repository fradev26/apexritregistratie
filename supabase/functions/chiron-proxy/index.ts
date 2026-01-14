import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Token cache
let cachedToken: { token: string; expiresAt: number } | null = null;

async function getAccessToken(): Promise<string> {
  // Check if we have a valid cached token
  if (cachedToken && Date.now() < cachedToken.expiresAt) {
    return cachedToken.token;
  }

  const clientId = Deno.env.get('CHIRON_CLIENT_ID');
  const clientSecret = Deno.env.get('CHIRON_CLIENT_SECRET');

  if (!clientId || !clientSecret) {
    throw new Error('Chiron credentials not configured');
  }

  // Use test environment for now
  const tokenUrl = 'https://mow-acc.api.vlaanderen.be/oauth/token';
  
  const credentials = btoa(`${clientId}:${clientSecret}`);

  const response = await fetch(tokenUrl, {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${credentials}`,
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
  cachedToken = {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in - 60) * 1000,
  };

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

    // Get access token
    const accessToken = await getAccessToken();

    // Use test environment for now
    const apiUrl = 'https://mow-acc.api.vlaanderen.be/chiron/taxirit';

    // Build the request body according to Chiron API spec
    const chironPayload: Record<string, unknown> = {
      status: payload.status,
      ritnummer: payload.ritnummer,
      nummerplaatVoertuig: payload.nummerplaatVoertuig,
      bestuurderspasnummer: payload.bestuurderspasnummer,
      kboNummerExploitant: payload.kboNummerExploitant,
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
