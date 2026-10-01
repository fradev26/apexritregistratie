// Fase 6.1 — dagelijkse AVG-maskering van oude Chiron-payloads (pg_cron, x-cron-secret).
import { createClient } from 'npm:@supabase/supabase-js@2.57.2'
import { requireCronSecret } from '../_shared/auth.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  const supabase = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', { auth: { persistSession: false } })
  // deno-lint-ignore no-explicit-any
  const denied = await requireCronSecret(req, supabase as any, corsHeaders)
  if (denied) return denied
  const { data, error } = await supabase.rpc('mask_old_chiron_payloads')
  if (error) {
    console.error('[chiron-retention] error', error.message)
    return new Response(JSON.stringify({ ok: false, error: error.message }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
  }
  return new Response(JSON.stringify({ ok: true, result: data }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
})
