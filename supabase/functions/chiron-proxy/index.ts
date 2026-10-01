// chiron-proxy — "verstuur deze outbox-rij nu" (realtime poging direct na start_ride/complete_ride).
// De rij wordt via claim_chiron_outbox geclaimd (SKIP LOCKED), dus een gelijktijdige worker
// of tweede oproep verstuurt nooit hetzelfde bericht. Lukt het niet, dan neemt de worker over.
// Altijd HTTP 200 met {success, state, errorCodes, errors[]} bij Chiron-uitkomsten.
import { createClient } from 'npm:@supabase/supabase-js@2.57.2';
import { z } from 'npm:zod@3.23.8';
import { claimAndProcess } from '../_shared/chiron-outbox.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

const schema = z.object({ outboxId: z.string().uuid() });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) return json({ error: 'Unauthorized' }, 401);
    const url = Deno.env.get('SUPABASE_URL')!;
    const userClient = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: u, error: uErr } = await userClient.auth.getUser(authHeader.slice(7));
    if (uErr || !u?.user) return json({ error: 'Invalid token' }, 401);

    const parsed = schema.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) return json({ error: 'Validation failed', details: parsed.error.flatten().fieldErrors }, 400);

    const db = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { data: row } = await db.from('chiron_outbox').select('id, company_id, state, last_error_codes, last_error_message')
      .eq('id', parsed.data.outboxId).maybeSingle();
    if (!row) return json({ error: 'Not found' }, 404);

    const [{ data: roles }, { data: drv }] = await Promise.all([
      db.from('user_roles').select('role, company_id').eq('user_id', u.user.id),
      db.from('drivers').select('company_id').eq('user_id', u.user.id).eq('company_id', row.company_id).maybeSingle(),
    ]);
    const allowed = !!drv || (roles ?? []).some((r: any) =>
      r.role === 'platform_admin' || (r.role === 'company_manager' && r.company_id === row.company_id));
    if (!allowed) return json({ error: 'Forbidden' }, 403);

    const results = await claimAndProcess(db, Deno.env.get('CREDENTIALS_ENCRYPTION_KEY'), { id: row.id, limit: 1 });
    if (results.length === 0) {
      // Niet claimbaar: al verzonden, al bezig, of aankomst wacht op vertrek → worker doet de rest.
      const delivered = row.state === 'sent' || row.state === 'sent_with_warnings';
      return json({
        success: delivered || row.state === 'pending' || row.state === 'sending',
        queued: !delivered, state: row.state, errorCodes: row.last_error_codes ?? [], errors: [],
        error: delivered ? undefined : row.last_error_message ?? undefined,
      });
    }
    const r = results[0];
    // Pending (tijdelijk) = rit is lokaal geregistreerd, worker verstuurt later → geen blokkade.
    return json({ ...r, success: r.success || r.state === 'pending', queued: r.state === 'pending' });
  } catch (e) {
    console.error('[chiron-proxy] Error:', e instanceof Error ? e.message : 'unknown');
    return json({ success: true, queued: true, state: 'pending', error: 'Interne fout — bericht wordt later verstuurd.' });
  }
});
