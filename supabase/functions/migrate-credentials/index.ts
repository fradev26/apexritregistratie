import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { encrypt, isEncrypted } from "../_shared/crypto.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Verify authentication - only platform admins can run this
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
      return new Response(
        JSON.stringify({ error: 'CREDENTIALS_ENCRYPTION_KEY not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Verify user is platform admin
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

    const userId = claimsData.claims.sub;

    // Check if user is platform admin
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    
    const { data: roleData, error: roleError } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .eq('role', 'platform_admin')
      .maybeSingle();

    if (roleError || !roleData) {
      return new Response(
        JSON.stringify({ error: 'Only platform admins can run this migration' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Fetch all credentials
    const { data: credentials, error: fetchError } = await supabase
      .from('company_api_credentials')
      .select('id, client_secret, api_key');

    if (fetchError) {
      console.error('Failed to fetch credentials:', fetchError);
      return new Response(
        JSON.stringify({ error: 'Failed to fetch credentials' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    let migrated = 0;
    let skipped = 0;
    let failed = 0;
    const errors: string[] = [];

    for (const cred of credentials || []) {
      try {
        const updates: Record<string, string> = {};
        let needsUpdate = false;

        // Check and encrypt client_secret if it's plaintext
        if (cred.client_secret && !isEncrypted(cred.client_secret)) {
          updates.client_secret = await encrypt(cred.client_secret, encryptionKey);
          needsUpdate = true;
        }

        // Check and encrypt api_key if it's plaintext
        if (cred.api_key && !isEncrypted(cred.api_key)) {
          updates.api_key = await encrypt(cred.api_key, encryptionKey);
          needsUpdate = true;
        }

        if (needsUpdate) {
          const { error: updateError } = await supabase
            .from('company_api_credentials')
            .update({
              ...updates,
              updated_at: new Date().toISOString(),
            })
            .eq('id', cred.id);

          if (updateError) {
            throw updateError;
          }

          migrated++;
          console.log(`Migrated credential ${cred.id}`);
        } else {
          skipped++;
          console.log(`Skipped credential ${cred.id} (already encrypted or empty)`);
        }
      } catch (err) {
        failed++;
        const errorMsg = err instanceof Error ? err.message : 'Unknown error';
        errors.push(`Credential ${cred.id}: ${errorMsg}`);
        console.error(`Failed to migrate credential ${cred.id}:`, err);
      }
    }

    const result = {
      success: true,
      summary: {
        total: credentials?.length || 0,
        migrated,
        skipped,
        failed,
      },
      errors: errors.length > 0 ? errors : undefined,
    };

    console.log('Migration complete:', result);

    return new Response(
      JSON.stringify(result),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Migration error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
