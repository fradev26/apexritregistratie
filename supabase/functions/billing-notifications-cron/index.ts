import { requireCronSecret } from '../_shared/auth.ts'
import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const RECIPIENT = 'noreply@apextracker.be'
const ADMIN_URL = 'https://apexritregistratie.lovable.app/admin'

function fmtDate(d: string | null | undefined): string | undefined {
  if (!d) return undefined
  const dt = new Date(d)
  if (isNaN(dt.getTime())) return undefined
  return dt.toLocaleDateString('nl-BE', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  )

  const denied = await requireCronSecret(req, supabase as any, corsHeaders)
  if (denied) return denied

  const results = { trialEnded: 0, invoiceReminders: 0, errors: [] as string[] }

  // 1. Trial ended: 7d after subscription start
  try {
    const { data: subs, error } = await supabase
      .from('subscriptions')
      .select('id, company_id, vehicle_count, billing_cycle, started_at, plan_id, pricing_plans(name), companies!inner(id, name, kbo_number, is_internal, is_demo)')
      .is('trial_notification_sent_at', null)
      .eq('status', 'active')
      .lte('started_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString())

    if (error) throw error

    for (const sub of subs ?? []) {
      const company = (sub as any).companies
      if (!company || company.is_internal || company.is_demo) continue

      const planName = (sub as any).pricing_plans?.name
      const { error: sendErr } = await supabase.functions.invoke('send-transactional-email', {
        body: {
          templateName: 'billing-trial-ended',
          recipientEmail: RECIPIENT,
          idempotencyKey: `trial-ended-${sub.id}`,
          templateData: {
            companyName: company.name,
            kbo: company.kbo_number,
            planName,
            vehicleCount: sub.vehicle_count,
            billingCycle: sub.billing_cycle,
            subscriptionStartedAt: fmtDate(sub.started_at),
            adminUrl: ADMIN_URL,
          },
        },
      })

      if (sendErr) {
        results.errors.push(`trial-ended ${sub.id}: ${sendErr.message}`)
        continue
      }

      await supabase
        .from('subscriptions')
        .update({ trial_notification_sent_at: new Date().toISOString() })
        .eq('id', sub.id)
      results.trialEnded++
    }
  } catch (e) {
    results.errors.push(`trial-ended query: ${(e as Error).message}`)
  }

  // 2. Monthly invoices >= 1 month old, not paid/cancelled
  try {
    const { data: invoices, error } = await supabase
      .from('manual_invoices')
      .select('id, company_id, invoice_number, plan_name, vehicle_count, period_start, period_end, created_at, status, companies!inner(name, kbo_number, is_internal, is_demo)')
      .eq('billing_cycle', 'monthly')
      .in('status', ['to_send', 'sent'])
      .is('reminder_sent_at', null)
      .lte('created_at', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString())

    if (error) throw error

    for (const inv of invoices ?? []) {
      const company = (inv as any).companies
      if (!company || company.is_internal || company.is_demo) continue

      const { error: sendErr } = await supabase.functions.invoke('send-transactional-email', {
        body: {
          templateName: 'billing-invoice-reminder',
          recipientEmail: RECIPIENT,
          idempotencyKey: `invoice-reminder-${inv.id}`,
          templateData: {
            companyName: company.name,
            kbo: company.kbo_number,
            invoiceNumber: inv.invoice_number,
            planName: inv.plan_name,
            vehicleCount: inv.vehicle_count,
            periodStart: fmtDate(inv.period_start),
            periodEnd: fmtDate(inv.period_end),
            invoiceCreatedAt: fmtDate(inv.created_at),
            adminUrl: ADMIN_URL,
          },
        },
      })

      if (sendErr) {
        results.errors.push(`invoice-reminder ${inv.id}: ${sendErr.message}`)
        continue
      }

      await supabase
        .from('manual_invoices')
        .update({ reminder_sent_at: new Date().toISOString() })
        .eq('id', inv.id)
      results.invoiceReminders++
    }
  } catch (e) {
    results.errors.push(`invoice-reminder query: ${(e as Error).message}`)
  }

  return new Response(JSON.stringify(results), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    status: 200,
  })
})
