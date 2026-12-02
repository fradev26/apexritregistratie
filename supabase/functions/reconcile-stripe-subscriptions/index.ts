import Stripe from 'https://esm.sh/stripe@18.5.0';
import { getAdmin, syncSubscription } from '../_shared/stripeSync.ts';
import { requireCronSecret, requireUser } from '../_shared/auth.ts';
import { periodEnd, selectSubscription } from '../_shared/stripeReconciliation.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const headers = { ...corsHeaders, 'Access-Control-Allow-Headers': `${corsHeaders['Access-Control-Allow-Headers']}, x-cron-secret`, 'Content-Type': 'application/json' };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return reply('ok');
  if (req.method !== 'POST') return reply({ error: 'method_not_allowed' }, 405);
  const admin = getAdmin();
  let triggeredBy = 'cron';
  if (req.headers.has('x-cron-secret')) {
    const denied = await requireCronSecret(req, admin, headers);
    if (denied) return denied;
  } else {
    const user = await requireUser(req, admin, headers);
    if (user instanceof Response) return user;
    const { data, error } = await admin.from('user_roles').select('role').eq('user_id', user.userId).eq('role', 'platform_admin').maybeSingle();
    if (error || !data) return reply({ error: 'forbidden' }, 403);
    triggeredBy = 'platform_admin';
  }
  // No client filters: always reconcile every stored Stripe customer.
  const { data: run, error: runError } = await admin.from('stripe_sync_runs').insert({ triggered_by: triggeredBy }).select('id').maybeSingle();
  if (runError || !run) return reply({ error: 'run_creation_failed' }, 500);
  const reports: Record<string, unknown>[] = [];
  const errors: Record<string, unknown>[] = [];
  let checked = 0;
  let updated = 0;
  try {
    const key = Deno.env.get('STRIPE_SECRET_KEY');
    if (!key) throw new Error('stripe_not_configured');
    const stripe = new Stripe(key, { apiVersion: '2025-08-27.basil' });
    let offset = 0;
    while (true) {
      const { data: companies, error } = await admin.from('companies').select('id,name,stripe_customer_id,is_demo,subscription_source').not('stripe_customer_id', 'is', null).order('id').range(offset, offset + 99);
      if (error) throw new Error('company_query_failed');
      for (const company of companies ?? []) {
        checked++;
        if (company.is_demo) { reports.push({ company: company.name, result: 'demo_skipped' }); continue; }
        try {
          // Stripe calls here are exclusively GET/list; never cancel duplicates.
          const subscriptions = (await stripe.subscriptions.list({ customer: company.stripe_customer_id, status: 'all', limit: 100 }).autoPagingToArray({ limit: 10000 })) as unknown as Stripe.Subscription[];
          const primary = selectSubscription(subscriptions);
          const invoices = await stripe.invoices.list({ customer: company.stripe_customer_id, limit: 1 });
          const latest = invoices.data[0];
          if (primary) {
            // The stored customer id must match; metadata may never redirect a bulk sync.
            const result = await syncSubscription(admin, { ...primary, metadata: { ...primary.metadata, company_id: company.id } });
            if (result.companyId !== company.id) throw new Error('company_mismatch');
            updated++;
          }
          reports.push({ company: company.name, company_id: company.id, subscription_source: company.subscription_source,
            status: primary?.status ?? 'no_subscription', current_period_end: primary && periodEnd(primary) ? new Date(Number(periodEnd(primary)) * 1000).toISOString() : null,
            latest_invoice_date: latest ? new Date(latest.created * 1000).toISOString() : null, latest_invoice_status: latest?.status ?? null,
            subscription_count: subscriptions.length, live_subscription_count: subscriptions.filter(s => !['canceled', 'incomplete_expired'].includes(s.status)).length,
            subscriptions: subscriptions.map(s => ({ id: s.id, status: s.status })) });
        } catch (err) {
          const code = (err as { code?: string }).code ?? 'sync_failed';
          errors.push({ company_id: company.id, code });
          reports.push({ company: company.name, result: 'error', code });
          console.error('[stripe-reconcile] company sync failed', { code });
        }
      }
      if (!companies || companies.length < 100) break;
      offset += 100;
    }
  } catch {
    errors.push({ code: 'run_failed' });
  }
  // Include manual customers, missing Stripe IDs and failed Stripe lookups as well.
  const { error: graceError } = await admin.rpc('refresh_billing_grace');
  if (graceError) errors.push({ code: 'billing_grace_refresh_failed' });
  const { error: finishError } = await admin.from('stripe_sync_runs').update({ finished_at: new Date().toISOString(), companies_checked: checked, companies_updated: updated, errors }).eq('id', run.id);
  if (finishError) return reply({ error: 'run_finalization_failed', run_id: run.id }, 500);
  return reply({ ok: errors.length === 0, run_id: run.id, checked, updated, errors, reports });
});