import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://esm.sh/zod@3.23.8";
import { safeDecrypt, encrypt, isEncrypted } from "../_shared/crypto.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// ============= INPUT VALIDATION SCHEMA =============

const validateCredentialsSchema = z.object({
  provider: z.enum(['chiron', 'uber', 'bolt', 'other'], {
    errorMap: () => ({ message: "Provider must be 'chiron', 'uber', 'bolt', or 'other'" })
  }),
  companyId: z.string()
    .uuid("Company ID must be a valid UUID"),
  // Optional: explicit environment for validating NEW credentials
  environment: z.enum(['test', 'production']).optional(),
  // Optional: direct credentials for testing before saving
  clientId: z.string().optional(),
  clientSecret: z.string().optional(),
});

// ============= END VALIDATION SCHEMA =============

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const rawBody = await req.json();

    // Validate input using Zod schema
    const validationResult = validateCredentialsSchema.safeParse(rawBody);
    
    if (!validationResult.success) {
      const errors = validationResult.error.errors.map(e => ({
        field: e.path.join('.'),
        message: e.message
      }));
      console.error('Validation errors:', errors);
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'Validation failed',
          details: errors
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { provider, companyId, environment: explicitEnvironment, clientId: directClientId, clientSecret: directClientSecret } = validationResult.data;

    // Create Supabase client with service role
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);
    const encryptionKey = Deno.env.get('CREDENTIALS_ENCRYPTION_KEY');

    // If direct credentials are provided, validate them directly (for testing new credentials)
    if (directClientId && directClientSecret && explicitEnvironment) {
      console.log(`Validating direct credentials for ${provider} in ${explicitEnvironment} environment`);
      
      if (provider === 'chiron') {
        const result = await validateChiron({
          client_id: directClientId,
          client_secret: directClientSecret,
          environment: explicitEnvironment,
        });
        return new Response(
          JSON.stringify(result),
          { status: result.success ? 200 : 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({ success: true, message: 'Credentials format is correct' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Otherwise, get the stored credentials for the company
    const { data: credentials, error: credError } = await supabase
      .from('company_api_credentials')
      .select('*')
      .eq('company_id', companyId)
      .eq('provider', provider)
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (credError || !credentials) {
      return new Response(
        JSON.stringify({ success: false, error: 'Credentials niet gevonden' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Use explicit environment if provided, otherwise use stored environment
    const targetEnvironment = explicitEnvironment || credentials.environment;

    // Validate based on provider
    if (provider === 'chiron') {
      // Decrypt credentials before validation
      let clientSecret = credentials.client_secret;
      
      if (encryptionKey && credentials.client_secret) {
        clientSecret = await safeDecrypt(credentials.client_secret, encryptionKey);
      }

      const result = await validateChiron({
        client_id: credentials.client_id,
        client_secret: clientSecret,
        environment: targetEnvironment,
      });
      return new Response(
        JSON.stringify(result),
        { status: result.success ? 200 : 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // For other providers, just check that credentials exist
    return new Response(
      JSON.stringify({ success: true, message: 'Credentials zijn aanwezig' }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Validation error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

async function validateChiron(credentials: {
  client_id: string | null;
  client_secret: string | null;
  environment: 'test' | 'production';
}): Promise<{ success: boolean; error?: string; demo?: boolean }> {
  if (!credentials.client_id || !credentials.client_secret) {
    return { success: false, error: 'Client ID en Secret zijn vereist' };
  }

  // Check for DEMO mode - accept demo credentials as valid
  if (credentials.client_id.startsWith('DEMO-') || credentials.client_id.startsWith('TEST-')) {
    console.log('Demo mode detected - accepting credentials as valid');
    return { success: true, demo: true };
  }

  const tokenUrl = credentials.environment === 'production'
    ? 'https://mow.api.vlaanderen.be/oauth/token'
    : 'https://mow-acc.api.vlaanderen.be/oauth/token';

  console.log(`Validating Chiron credentials against ${credentials.environment} environment: ${tokenUrl}`);

  try {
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
      console.error('Chiron OAuth error:', errorText);
      return { success: false, error: 'Ongeldige credentials - authenticatie mislukt' };
    }

    const data = await response.json();
    if (data.access_token) {
      console.log(`Chiron ${credentials.environment} authentication successful`);
      return { success: true };
    }

    return { success: false, error: 'Geen access token ontvangen' };
  } catch (error) {
    console.error('Chiron validation error:', error);
    return { success: false, error: 'Kon geen verbinding maken met Chiron API' };
  }
}
