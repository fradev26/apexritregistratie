/**
 * send-driver-push — APNs push "Nieuwe rit toegewezen" (ride_assigned) of "Rit loopt nog" (ride_open) (token-based .p8 auth, no Firebase).
 *
 * Called by the DB trigger notify_driver_assignment_push with only { job_id }.
 * Access: service role, OR a still-pending job id from driver_push_queue (< 15 min).
 * The job is claimed atomically, so a replayed/forged call can never send anything
 * that the database did not queue. All content is loaded from the database.
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { isServiceRole } from '../_shared/auth.ts';
import { hasArrivalTimeLeft } from '../_shared/arrival-deadline.ts';
import { buildMessage, buildOpenRideMessage, classify, type PushKind, envOrder, normalizeLocale, type ApnsEnv } from './message.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

const b64url = (buf: ArrayBuffer | Uint8Array | string) => {
  const bytes = typeof buf === 'string' ? new TextEncoder().encode(buf) : new Uint8Array(buf as ArrayBuffer);
  let s = '';
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

let cachedJwt: { token: string; at: number } | null = null;
async function apnsJwt(keyId: string, teamId: string, pem: string): Promise<string> {
  if (cachedJwt && Date.now() - cachedJwt.at < 50 * 60 * 1000) return cachedJwt.token;
  const der = Uint8Array.from(
    atob(pem.replace(/\\n/g, '\n').replace(/-----[^-]+-----/g, '').replace(/\s+/g, '')),
    (c) => c.charCodeAt(0),
  );
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const header = b64url(JSON.stringify({ alg: 'ES256', kid: keyId }));
  const claims = b64url(JSON.stringify({ iss: teamId, iat: Math.floor(Date.now() / 1000) }));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(`${header}.${claims}`));
  const token = `${header}.${claims}.${b64url(sig)}`;
  cachedJwt = { token, at: Date.now() };
  return token;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  let jobId: string | null = null;
  try {
    const body = await req.json();
    if (typeof body?.job_id === 'string' && /^[0-9a-f-]{36}$/i.test(body.job_id)) jobId = body.job_id;
  } catch { /* invalid body */ }
  if (!jobId) return json({ error: 'job_id required' }, 400);

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  // Atomically claim the pending job (also the access check for non-service callers)
  const since = new Date(Date.now() - 15 * 60 * 1000).toISOString();
  let claim = admin.from('driver_push_queue')
    .update({ status: 'failed', detail: 'processing', processed_at: new Date().toISOString() })
    .eq('id', jobId).eq('status', 'pending');
  if (!isServiceRole(req)) claim = claim.gte('created_at', since);
  const { data: job } = await claim.select('id, ride_id, driver_id, kind').maybeSingle();
  if (!job) return json({ error: 'Forbidden' }, 403);

  const finish = (status: 'sent' | 'skipped' | 'failed', detail: string) =>
    admin.from('driver_push_queue').update({ status, detail, processed_at: new Date().toISOString() }).eq('id', job.id);

  // Ride must still be assigned to this driver
  const { data: ride } = await admin.from('rides')
    .select('id, driver_id, ride_status, pickup_time, pickup_address, start_time')
    .eq('id', job.ride_id).maybeSingle();
  const kind: PushKind = job.kind === 'ride_open' ? 'ride_open' : 'ride_assigned';
  const expectedStatus = kind === 'ride_open' ? ['started', 'arrived'] : ['assigned'];
  if (!ride || ride.driver_id !== job.driver_id || !expectedStatus.includes(ride.ride_status)) {
    await finish('skipped', 'ride_changed');
    return json({ success: true, skipped: 'ride_changed' });
  }
  if (kind === 'ride_open' && !hasArrivalTimeLeft(ride.start_time)) {
    await finish('skipped', 'expired');
    return json({ success: true, skipped: 'expired' });
  }

  const keyId = Deno.env.get('APNS_KEY_ID');
  const teamId = Deno.env.get('APNS_TEAM_ID');
  const pem = Deno.env.get('APNS_PRIVATE_KEY');
  const bundleId = Deno.env.get('APNS_BUNDLE_ID') ?? 'be.apextracker.driver';
  if (!keyId || !teamId || !pem) {
    await finish('skipped', 'apns_not_configured');
    return json({ success: true, skipped: 'apns_not_configured' });
  }

  const { data: tokens } = await admin.from('driver_push_tokens')
    .select('id, token, environment, locale').eq('driver_id', job.driver_id);
  if (!tokens?.length) {
    await finish('skipped', 'no_tokens');
    return json({ success: true, skipped: 'no_tokens' });
  }

  let jwt: string;
  try {
    jwt = await apnsJwt(keyId, teamId, pem);
  } catch (e) {
    console.error('[send-driver-push] invalid APNS_PRIVATE_KEY', (e as Error).message);
    await finish('failed', 'invalid_key');
    return json({ success: false, error: 'invalid_key' });
  }

  const defaultEnv = Deno.env.get('APNS_ENV') === 'sandbox' ? 'sandbox' : null;
  let sent = 0;
  for (const tk of tokens) {
    const msg = kind === 'ride_open'
      ? buildOpenRideMessage(normalizeLocale(tk.locale))
      : buildMessage(normalizeLocale(tk.locale), ride.pickup_time, ride.pickup_address);
    const payload = JSON.stringify({
      aps: { alert: { title: msg.title, body: msg.body }, sound: 'default' },
      type: kind,
      ride_id: ride.id,
    });
    for (const env of envOrder(tk.environment ?? defaultEnv) as ApnsEnv[]) {
      const host = env === 'sandbox' ? 'api.sandbox.push.apple.com' : 'api.push.apple.com';
      try {
        if (kind === 'ride_open' && !hasArrivalTimeLeft(ride.start_time)) {
          await finish('skipped', 'expired');
          return json({ success: true, skipped: 'expired' });
        }
        const res = await fetch(`https://${host}/3/device/${tk.token}`, {
          method: 'POST',
          headers: {
            authorization: `bearer ${jwt}`,
            'apns-topic': bundleId,
            'apns-push-type': 'alert',
            'apns-priority': '10',
            'content-type': 'application/json',
          },
          body: payload,
        });
        let reason: string | null = null;
        if (res.status !== 200) {
          try { reason = (await res.json())?.reason ?? null; } catch { /* no body */ }
        } else {
          await res.body?.cancel();
        }
        const action = classify(res.status, reason);
        if (action === 'ok') {
          sent++;
          if (tk.environment !== env) await admin.from('driver_push_tokens').update({ environment: env }).eq('id', tk.id);
          break;
        }
        if (action === 'remove') {
          await admin.from('driver_push_tokens').delete().eq('id', tk.id);
          break;
        }
        if (action === 'try-other-env') {
          if (tk.environment) { // known env but rejected → token is dead
            await admin.from('driver_push_tokens').delete().eq('id', tk.id);
            break;
          }
          continue;
        }
        console.warn('[send-driver-push] APNs error', res.status, reason);
        break;
      } catch (e) {
        console.warn('[send-driver-push] APNs request failed', (e as Error).message);
        break;
      }
    }
  }

  await finish(sent > 0 ? 'sent' : 'failed', `sent=${sent}/${tokens.length}`);
  return json({ success: true, sent });
});
