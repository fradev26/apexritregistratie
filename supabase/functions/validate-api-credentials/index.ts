import { isDemoCompany, DEMO_BLOCKED } from '../_shared/demo.ts';
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://esm.sh/zod@3.23.8";
import { safeDecrypt, encrypt, isEncrypted } from "../_shared/crypto.ts";
import { getChironAccessToken, type ChironOAuthCredentials } from "../_shared/chiron-oauth.ts";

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
  authMethod: z.enum(['client_credentials', 'jwt_assertion']).optional(),
  jwtKid: z.string().optional(),
  jwtPrivateKey: z.string().optional(),
});

// ============= END VALIDATION SCHEMA =============

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // ============= AUTH GUARD =============
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(
        JSON.stringify({ success: false, error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const token = authHeader.replace('Bearer ', '');
    const { data: userData } = await supabase.auth.getUser(token);
    if (!userData?.user) {
      return new Response(
        JSON.stringify({ success: false, error: 'Invalid token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    const userId = userData.user.id;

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

    const {
      provider,
      companyId,
      environment: explicitEnvironment,
      clientId: directClientId,
      clientSecret: directClientSecret,
      authMethod: directAuthMethod,
      jwtKid: directJwtKid,
      jwtPrivateKey: directJwtPrivateKey,
    } = validationResult.data;

    // Verify caller is manager of this company or platform_admin
    const { data: roleRows } = await supabase
      .from('user_roles')
      .select('role, company_id')
      .eq('user_id', userId);
    const allowed = (roleRows ?? []).some(
      (r: { role: string; company_id: string | null }) =>
        r.role === 'platform_admin' ||
        (r.role === 'company_manager' && r.company_id === companyId)
    );
    if (!allowed) {
      return new Response(
        JSON.stringify({ success: false, error: 'Forbidden: not a manager of this company' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (await isDemoCompany(supabase, companyId)) {
      return new Response(JSON.stringify(DEMO_BLOCKED), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    const encryptionKey = Deno.env.get('CREDENTIALS_ENCRYPTION_KEY');

    // If direct credentials are provided, validate them directly (for testing new credentials)
    const hasDirectCreds =
      directClientId &&
      explicitEnvironment &&
      (directClientSecret || (directAuthMethod === 'jwt_assertion' && directJwtKid && directJwtPrivateKey));

    if (hasDirectCreds) {
      console.log(`Validating direct credentials for ${provider} in ${explicitEnvironment} (${directAuthMethod ?? 'client_credentials'})`);

      if (provider === 'chiron') {
        const result = await validateChiron({
          client_id: directClientId,
          client_secret: directClientSecret ?? null,
          environment: explicitEnvironment,
          auth_method: directAuthMethod ?? 'client_credentials',
          jwt_kid: directJwtKid ?? null,
          jwt_private_key: directJwtPrivateKey ?? null,
          cacheKey: `direct-${companyId}-${Date.now()}`,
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
      let privateKey = credentials.jwt_private_key as string | null;
      if (encryptionKey && privateKey) {
        privateKey = await safeDecrypt(privateKey, encryptionKey);
      }

      const result = await validateChiron({
        client_id: credentials.client_id,
        client_secret: clientSecret,
        environment: targetEnvironment,
        auth_method: (credentials.auth_method as any) ?? 'client_credentials',
        jwt_kid: credentials.jwt_kid,
        jwt_private_key: privateKey,
        cacheKey: `validate-${companyId}`,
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
  auth_method?: 'client_credentials' | 'jwt_assertion';
  jwt_kid?: string | null;
  jwt_private_key?: string | null;
  cacheKey?: string;
}): Promise<{ success: boolean; error?: string; demo?: boolean }> {
  if (!credentials.client_id) {
    return { success: false, error: 'Client ID is vereist' };
  }

  // Check for DEMO mode - accept demo credentials as valid
  if (credentials.client_id.startsWith('DEMO-') || credentials.client_id.startsWith('TEST-')) {
    console.log('Demo mode detected - accepting credentials as valid');
    return { success: true, demo: true };
  }

  const method = credentials.auth_method ?? 'client_credentials';

  if (method === 'client_credentials' && !credentials.client_secret) {
    return { success: false, error: 'Client Secret is vereist voor client_credentials auth' };
  }
  if (method === 'jwt_assertion' && (!credentials.jwt_kid || !credentials.jwt_private_key)) {
    return { success: false, error: 'jwt_kid en jwt_private_key zijn vereist voor JWT auth' };
  }

  try {
    const oauthCreds: ChironOAuthCredentials = {
      client_id: credentials.client_id,
      client_secret: credentials.client_secret ?? undefined,
      environment: credentials.environment,
      auth_method: method,
      jwt_kid: credentials.jwt_kid ?? undefined,
      jwt_private_key: credentials.jwt_private_key ?? undefined,
    };
    const token = await getChironAccessToken(oauthCreds, credentials.cacheKey ?? 'validate');
    if (token) {
      console.log(`Chiron ${credentials.environment} (${method}) authentication successful`);
      return { success: true };
    }
    return { success: false, error: 'Geen access token ontvangen' };
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Onbekende fout';
    console.error('Chiron validation error:', msg);
    return { success: false, error: `Authenticatie mislukt: ${msg}` };
  }
}
