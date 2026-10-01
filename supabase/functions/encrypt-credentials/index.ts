import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://esm.sh/zod@3.23.8";
import { encrypt, isEncrypted } from "../_shared/crypto.ts";
import { normalizePrivateKeyPem, importChironPrivateKey } from "../_shared/chiron-oauth.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Input validation schema
const credentialsSchema = z.object({
  companyId: z.string().uuid("Company ID must be a valid UUID"),
  provider: z.enum(['chiron', 'uber', 'bolt', 'other']),
  displayName: z.string().optional().nullable(),
  clientId: z.string().optional().nullable(),
  clientSecret: z.string().optional().nullable(),
  apiKey: z.string().optional().nullable(),
  webhookUrl: z.string().optional().nullable(),
  environment: z.enum(['test', 'production']).default('test'),
  isActive: z.boolean().default(true),
  testPhaseCompletedAt: z.string().optional().nullable(), // ISO date string
  // JWT assertion auth (RS256) — optional alternative to client_secret
  authMethod: z.enum(['client_credentials', 'jwt_assertion']).optional(),
  jwtKid: z.string().optional().nullable(),
  jwtPrivateKey: z.string().optional().nullable(), // PEM
});

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Verify authentication
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const encryptionKey = Deno.env.get('CREDENTIALS_ENCRYPTION_KEY');

    if (!encryptionKey) {
      console.error('CREDENTIALS_ENCRYPTION_KEY not configured');
      return new Response(
        JSON.stringify({ error: 'Encryption not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Verify user with their token
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } }
    });

    const token = authHeader.replace('Bearer ', '');
    const { data: claimsData, error: claimsError } = await userClient.auth.getClaims(token);
    
    if (claimsError || !claimsData?.claims) {
      return new Response(
        JSON.stringify({ error: 'Invalid token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Parse and validate input
    const rawBody = await req.json();
    const validationResult = credentialsSchema.safeParse(rawBody);

    if (!validationResult.success) {
      const errors = validationResult.error.errors.map(e => ({
        field: e.path.join('.'),
        message: e.message
      }));
      return new Response(
        JSON.stringify({ error: 'Validation failed', details: errors }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const input = validationResult.data;

    // ============= COMPANY-LEVEL AUTHORIZATION =============
    // The caller must be platform_admin OR a company_manager of the target company.
    // Otherwise any authenticated user could deactivate/overwrite another company's credentials.
    const callerUserId = claimsData.claims.sub as string | undefined;
    if (!callerUserId) {
      return new Response(
        JSON.stringify({ error: 'Invalid token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    const adminClient = createClient(supabaseUrl, supabaseServiceKey);
    const { data: roleRows } = await adminClient
      .from('user_roles')
      .select('role, company_id')
      .eq('user_id', callerUserId);
    const isAdmin = (roleRows ?? []).some((r: { role: string }) => r.role === 'platform_admin');
    const isManagerOfCompany = (roleRows ?? []).some(
      (r: { role: string; company_id: string | null }) =>
        r.role === 'company_manager' && r.company_id === input.companyId,
    );
    if (!isAdmin && !isManagerOfCompany) {
      return new Response(
        JSON.stringify({ error: 'Forbidden: not a manager of this company' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Encrypt sensitive fields only if not already encrypted
    let encryptedClientSecret = input.clientSecret;
    let encryptedApiKey = input.apiKey;
    let encryptedJwtPrivateKey = input.jwtPrivateKey;

    if (input.clientSecret && !isEncrypted(input.clientSecret)) {
      encryptedClientSecret = await encrypt(input.clientSecret, encryptionKey);
    }

    if (input.apiKey && !isEncrypted(input.apiKey)) {
      encryptedApiKey = await encrypt(input.apiKey, encryptionKey);
    }

    if (input.jwtPrivateKey && !isEncrypted(input.jwtPrivateKey)) {
      // PKCS#1 ("BEGIN RSA PRIVATE KEY") → PKCS#8 en controleren dat de sleutel bruikbaar is.
      let normalized: string;
      try {
        normalized = normalizePrivateKeyPem(input.jwtPrivateKey);
        await importChironPrivateKey(normalized);
      } catch {
        return new Response(
          JSON.stringify({ error: 'De private key is ongeldig. Gebruik een RSA-sleutel in PEM-formaat (PKCS#8 of PKCS#1).', code: 'INVALID_PRIVATE_KEY' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      encryptedJwtPrivateKey = await encrypt(normalized, encryptionKey);
    }

    // Use service role for database operations
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Deactivate ALL existing active credentials for this company/provider to prevent
    // stale records from previous environments (e.g. test record left active after production switch)
    const { error: deactivateError } = await supabase
      .from('company_api_credentials')
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq('company_id', input.companyId)
      .eq('provider', input.provider)
      .eq('is_active', true);

    if (deactivateError) {
      console.warn('Deactivate existing credentials warning:', deactivateError);
      // Continue anyway - this is a cleanup step
    }

    // Check if credential already exists for this provider/company (by display_name for updates)
    const { data: existing } = await supabase
      .from('company_api_credentials')
      .select('id')
      .eq('company_id', input.companyId)
      .eq('provider', input.provider)
      .eq('display_name', input.displayName || null)
      .maybeSingle();

    const credentialData: Record<string, unknown> = {
      company_id: input.companyId,
      provider: input.provider,
      display_name: input.displayName || null,
      client_id: input.clientId || null,
      client_secret: encryptedClientSecret || null,
      api_key: encryptedApiKey || null,
      webhook_url: input.webhookUrl || null,
      environment: input.environment,
      is_active: input.isActive,
      auth_method: input.authMethod ?? 'client_credentials',
      jwt_kid: input.jwtKid || null,
      jwt_private_key: encryptedJwtPrivateKey || null,
      updated_at: new Date().toISOString(),
    };

    // test_phase_completed_at wordt NOOIT uit de app overgenomen; enkel server-side
    // via complete_chiron_test_phase (controle op 10 echte geslaagde testritten).

    if (existing) {
      // Update existing
      const { error } = await supabase
        .from('company_api_credentials')
        .update(credentialData)
        .eq('id', existing.id);

      if (error) {
        console.error('Update error:', error);
        throw new Error('Failed to update credentials');
      }
    } else {
      // Insert new
      const { error } = await supabase
        .from('company_api_credentials')
        .insert(credentialData);

      if (error) {
        console.error('Insert error:', error);
        throw new Error('Failed to save credentials');
      }
    }

    // Testfase-datum overnemen/afleiden (server-side controle); triggert eventueel de activatie.
    const { error: phaseError } = await supabase.rpc('complete_chiron_test_phase', { _company_id: input.companyId });
    if (phaseError) console.error('complete_chiron_test_phase failed:', phaseError.message);

    return new Response(
      JSON.stringify({ success: true, message: 'Credentials encrypted and saved' }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Encrypt credentials error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
