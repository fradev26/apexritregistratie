// Chiron outbox worker — via pg_cron elke minuut, beveiligd met x-cron-secret.
import { createClient } from 'npm:@supabase/supabase-js@2.57.2';
import { requireCronSecret } from '../_shared/auth.ts';
import { claimAndProcess } from '../_shared/chiron-outbox.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });
  // deno-lint-ignore no-explicit-any
  const denied = await requireCronSecret(req, db as any, corsHeaders);
  if (denied) return denied;
  try {
    const results = await claimAndProcess(db, Deno.env.get('CREDENTIALS_ENCRYPTION_KEY'), { limit: 50 });
    const summary = results.reduce<Record<string, number>>((acc, r) => {
      acc[r.state] = (acc[r.state] ?? 0) + 1;
      return acc;
    }, {});
    return new Response(JSON.stringify({ processed: results.length, summary }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (e) {
    console.error('[chiron-outbox-worker] error:', e instanceof Error ? e.message : 'unknown');
    return new Response(JSON.stringify({ error: 'worker failed' }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
