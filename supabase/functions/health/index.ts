import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';

// Public, read-only probe. No customer data or diagnostic details leave this endpoint.
Deno.serve(async (req) => {
  const headers = { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
  if (req.method === 'OPTIONS') return new Response('ok', { headers });
  if (req.method !== 'GET') return new Response(JSON.stringify({ error: 'method_not_allowed' }), { status: 405, headers });
  const checked_at = new Date().toISOString();
  try {
    const url = Deno.env.get('SUPABASE_URL');
    const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !key) throw new Error('configuration');
    const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { error } = await client.from('pricing_plans').select('id').limit(1).abortSignal(AbortSignal.timeout(5000));
    if (error) throw new Error('probe');
    return new Response(JSON.stringify({ status: 'ok', checked_at }), { status: 200, headers });
  } catch {
    return new Response(JSON.stringify({ status: 'unavailable', checked_at }), { status: 503, headers });
  }
});