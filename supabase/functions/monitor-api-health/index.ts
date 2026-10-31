// Sprint 4 — Server-side API health monitor.
// Draait via pg_cron (elke 15 min) en stuurt api-broken-alert (level 1) of
// api-broken-escalation (level 2) zonder dat de manager hoeft in te loggen.

import { createClient } from 'npm:@supabase/supabase-js@2.57.2'
import { requireCronSecret } from '../_shared/auth.ts'
import { planChironNotifications, type NotifyCandidate } from '../_shared/chiron-notify.ts'
import { notificationWithinDeadline } from '../_shared/arrival-deadline.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
}

const SUPPORT_EMAIL = 'support@frades.be'

interface BrokenRow {
  company_id: string
  company_name: string | null
  contact_email: string | null
  last_success_at: string | null
  last_error_at: string | null
  last_error_code: string | null
  current_alert_level: number
  next_alert_level: number
  hours_since_first_alert: number
}

function fmtDateTime(iso: string | null): string | undefined {
  if (!iso) return undefined
  try {
    return new Date(iso).toLocaleString('nl-BE', { dateStyle: 'short', timeStyle: 'short' })
  } catch {
    return iso
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    { auth: { persistSession: false } },
  )
  // deno-lint-ignore no-explicit-any
  const denied = await requireCronSecret(req, supabase as any, corsHeaders)
  if (denied) return denied

  try {
    const { data, error } = await supabase.rpc('detect_broken_api_companies')
    if (error) throw error

    const rows = (data ?? []) as BrokenRow[]
    const results: Array<{ company_id: string; level: number; sent: boolean; error?: string }> = []

    for (const row of rows) {
      // Skip when nothing changes (next == current and we already alerted recently)
      if (row.next_alert_level === row.current_alert_level && row.current_alert_level > 0) {
        continue
      }
      if (!row.contact_email) {
        results.push({ company_id: row.company_id, level: row.next_alert_level, sent: false, error: 'no_contact_email' })
        continue
      }

      const isEscalation = row.next_alert_level === 2
      const templateName = isEscalation ? 'api-broken-escalation' : 'api-broken-alert'
      const idempotencyKey = `api-broken-${row.company_id}-L${row.next_alert_level}-${new Date().toISOString().slice(0, 10)}`

      const templateData: Record<string, unknown> = {
        companyName: row.company_name ?? 'Uw bedrijf',
        lastErrorAt: fmtDateTime(row.last_error_at),
        lastErrorCode: row.last_error_code ?? undefined,
      }
      if (isEscalation) {
        templateData.hoursBroken = row.hours_since_first_alert
      }

      try {
        // Primary alert to the company contact
        const { error: emailErr } = await supabase.functions.invoke('send-transactional-email', {
          body: {
            templateName,
            recipientEmail: row.contact_email,
            idempotencyKey,
            templateData,
          },
        })
        if (emailErr) throw emailErr

        // Escalation: BCC support as well
        if (isEscalation) {
          await supabase.functions.invoke('send-transactional-email', {
            body: {
              templateName,
              recipientEmail: SUPPORT_EMAIL,
              idempotencyKey: `${idempotencyKey}-support`,
              templateData: { ...templateData, companyName: `[ESCALATIE] ${templateData.companyName}` },
            },
          })
        }

        const { error: markErr } = await supabase.rpc('mark_api_alert_sent', {
          p_company_id: row.company_id,
          p_level: row.next_alert_level,
        })
        if (markErr) throw markErr

        results.push({ company_id: row.company_id, level: row.next_alert_level, sent: true })
      } catch (e) {
        results.push({
          company_id: row.company_id,
          level: row.next_alert_level,
          sent: false,
          error: e instanceof Error ? e.message : String(e),
        })
      }
    }

    // Fase 5.1 — gebundelde Chiron-meldingen (max. 1 per bedrijf per kwartier).
    const notify = await sendChironNotifications(supabase)

    return new Response(
      JSON.stringify({ ok: true, scanned: rows.length, processed: results.length, results, notify }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 },
    )
  } catch (e) {
    console.error('[monitor-api-health] error', e)
    return new Response(
      JSON.stringify({ ok: false, error: e instanceof Error ? e.message : String(e) }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 },
    )
  }
})

function fmtDeadline(iso: string | null): string | null {
  if (!iso) return null
  try { return new Date(iso).toLocaleString('nl-BE', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Brussels' }) } catch { return iso }
}

// deno-lint-ignore no-explicit-any
async function sendChironNotifications(supabase: any) {
  const { data, error } = await supabase.rpc('get_chiron_notification_candidates')
  if (error) return { error: error.message }
  const plan = planChironNotifications((data ?? []) as NotifyCandidate[], new Date())
  const sent: Array<{ company_id: string; items: number; ok: boolean; error?: string }> = []
  for (const mail of plan.mails) {
    try {
      for (const r of mail.recipients) {
        const items = mail.items.filter(i => notificationWithinDeadline(i.kind, i.deadline));
        if (!items.length) continue;
        const { error: e } = await supabase.functions.invoke('send-transactional-email', {
          body: {
            templateName: 'chiron-outbox-alert',
            recipientEmail: r.email,
            idempotencyKey: r.idempotencyKey,
            templateData: {
              companyName: mail.companyName,
              companyId: mail.companyId,
              isAdminCopy: r.isAdmin,
              items: items.map((i) => ({ ...i, deadlineIso: i.deadline, deadline: fmtDeadline(i.deadline) })),
            },
          },
        })
        if (e) throw e
      }
      const { error: insErr } = await supabase.from('chiron_notifications').upsert(mail.records, { onConflict: 'kind,item_key', ignoreDuplicates: true })
      if (insErr) throw insErr
      sent.push({ company_id: mail.companyId, items: mail.items.length, ok: true })
    } catch (e) {
      sent.push({ company_id: mail.companyId, items: mail.items.length, ok: false, error: e instanceof Error ? e.message : String(e) })
    }
  }
  return { mails: sent, skipped: plan.skipped }
}
