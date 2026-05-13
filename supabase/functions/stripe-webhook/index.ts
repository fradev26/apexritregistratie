import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { Resend } from "https://esm.sh/resend@2.0.0";
import { PRODUCT_TO_TIER } from "../_shared/pricing.ts";
import { resolveCompanyForEvent, applySubscriptionToCompany, computeBilling } from "../_shared/stripe-sync.ts";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const logStep = (step: string, details?: Record<string, unknown>) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[STRIPE-WEBHOOK] ${step}${detailsStr}`);
};

serve(async (req) => {
  const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
    apiVersion: "2025-08-27.basil",
  });

  const supabaseAdmin = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } }
  );

  // 1) Signature verification
  const signature = req.headers.get("stripe-signature");
  if (!signature) {
    logStep("ERROR: No signature header");
    return new Response("No signature", { status: 400 });
  }

  const body = await req.text();
  const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  if (!webhookSecret) {
    logStep("ERROR: Webhook secret not configured");
    return new Response("Webhook secret not configured", { status: 500 });
  }

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(body, signature, webhookSecret);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    logStep("ERROR: Signature verification failed", { error: message });
    // Still log the failed-signature attempt for diagnostics
    await supabaseAdmin.from('stripe_webhook_events').insert({
      event_id: `sigfail_${crypto.randomUUID()}`,
      type: 'signature.failed',
      status: 'error',
      signature_verified: false,
      error: message,
      received_at: new Date().toISOString(),
    }).catch(() => {});
    return new Response(`Webhook signature verification failed: ${message}`, { status: 400 });
  }

  logStep("Event received", { type: event.type, id: event.id });

  // 2) Idempotency: insert event row, skip if already processed
  const customerId = extractCustomerId(event);
  const subscriptionId = extractSubscriptionId(event);

  const { data: existing } = await supabaseAdmin
    .from('stripe_webhook_events')
    .select('event_id, status, processed_at')
    .eq('event_id', event.id)
    .maybeSingle();

  if (existing?.processed_at) {
    logStep("Duplicate event skipped", { eventId: event.id, status: existing.status });
    return ok({ received: true, duplicate: true });
  }

  if (!existing) {
    const { error: insErr } = await supabaseAdmin.from('stripe_webhook_events').insert({
      event_id: event.id,
      type: event.type,
      livemode: (event as Stripe.Event).livemode ?? null,
      event_created_at: event.created ? new Date(event.created * 1000).toISOString() : null,
      signature_verified: true,
      payload: event as unknown as Record<string, unknown>,
      status: 'received',
      customer_id: customerId,
      subscription_id: subscriptionId,
    });
    if (insErr) {
      logStep("WARN: Could not insert webhook audit row", { error: insErr.message });
      // continue processing — audit is best-effort
    }
  }

  try {
    let resolvedCompanyId: string | null = null;
    let outcomeStatus: 'processed' | 'error' | 'skipped' = 'processed';
    let outcomeError: string | null = null;

    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        resolvedCompanyId = await handleCheckoutCompleted(supabaseAdmin, stripe, session);
        break;
      }

      case "customer.subscription.created":
      case "customer.subscription.updated": {
        const subscription = event.data.object as Stripe.Subscription;
        const isNew = event.type === "customer.subscription.created";
        const result = await handleSubscriptionChange(supabaseAdmin, stripe, subscription, isNew);
        resolvedCompanyId = result.companyId;
        if (!result.companyId) {
          outcomeStatus = 'error';
          outcomeError = `Company not resolved (source=${result.source})`;
        }
        break;
      }

      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;
        const result = await handleSubscriptionChange(supabaseAdmin, stripe, subscription, false);
        resolvedCompanyId = result.companyId;
        if (result.companyId) {
          // also send goodbye email
          await sendCancellationEmail(supabaseAdmin, result.companyId).catch((e) =>
            logStep("ERROR: cancellation email failed", { error: String(e) })
          );
        } else {
          outcomeStatus = 'error';
          outcomeError = `Company not resolved (source=${result.source})`;
        }
        break;
      }

      case "invoice.paid":
      case "invoice.payment_succeeded": {
        const invoice = event.data.object as Stripe.Invoice;
        resolvedCompanyId = await handleInvoicePaid(supabaseAdmin, stripe, invoice);
        break;
      }

      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        resolvedCompanyId = await handleInvoicePaymentFailed(supabaseAdmin, stripe, invoice);
        break;
      }

      case "invoice.upcoming": {
        const invoice = event.data.object as Stripe.Invoice;
        resolvedCompanyId = await handleUpcomingInvoice(supabaseAdmin, stripe, invoice);
        break;
      }

      default:
        logStep("Unhandled event type", { type: event.type });
        outcomeStatus = 'skipped';
    }

    await supabaseAdmin
      .from('stripe_webhook_events')
      .update({
        processed_at: new Date().toISOString(),
        status: outcomeStatus,
        company_id: resolvedCompanyId,
        company_id_resolved: resolvedCompanyId,
        db_update_ok: outcomeStatus === 'processed',
        error: outcomeError,
      })
      .eq('event_id', event.id);

    return ok({ received: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    const stack = error instanceof Error ? (error.stack ?? null) : null;
    logStep("ERROR: Unhandled exception", { eventId: event.id, message });
    await supabaseAdmin
      .from('stripe_webhook_events')
      .update({
        status: 'error',
        error: message,
        error_stack: stack,
        db_update_ok: false,
        processed_at: new Date().toISOString(),
      })
      .eq('event_id', event.id);
    // Always return 200 — Stripe should not retry; we have it logged.
    return ok({ received: true, error: message });
  }
});

function ok(body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    headers: { "Content-Type": "application/json" },
    status: 200,
  });
}

function extractCustomerId(event: Stripe.Event): string | null {
  const obj = event.data.object as Record<string, unknown>;
  const cust = obj?.customer;
  if (typeof cust === 'string') return cust;
  if (cust && typeof cust === 'object' && 'id' in cust) return (cust as { id: string }).id;
  return null;
}

function extractSubscriptionId(event: Stripe.Event): string | null {
  const obj = event.data.object as Record<string, unknown>;
  if (event.type.startsWith('customer.subscription')) return (obj?.id as string) ?? null;
  const sub = obj?.subscription;
  if (typeof sub === 'string') return sub;
  if (sub && typeof sub === 'object' && 'id' in sub) return (sub as { id: string }).id;
  return null;
}

async function handleCheckoutCompleted(
  supabase: SupabaseClient,
  stripe: Stripe,
  session: Stripe.Checkout.Session
): Promise<string | null> {
  logStep("checkout.session.completed", { sessionId: session.id });
  const companyIdMeta = session.metadata?.company_id ?? null;
  const customerId = typeof session.customer === 'string' ? session.customer : session.customer?.id ?? null;

  const resolved = await resolveCompanyForEvent(supabase, stripe, {
    metadataCompanyId: companyIdMeta,
    customerId,
  });

  if (!resolved.companyId) {
    logStep("checkout.session.completed: company not resolved", { customerId, companyIdMeta });
    return null;
  }

  // Persist customer id for future events
  if (customerId) {
    await supabase
      .from('companies')
      .update({ stripe_customer_id: customerId, updated_at: new Date().toISOString() })
      .eq('id', resolved.companyId);
    await supabase
      .from('company_billing_details')
      .update({ stripe_customer_id: customerId, synced_to_stripe_at: new Date().toISOString() })
      .eq('company_id', resolved.companyId);
  }

  // Eagerly apply subscription if available
  const subId = typeof session.subscription === 'string'
    ? session.subscription
    : session.subscription?.id;
  if (subId) {
    try {
      const sub = await stripe.subscriptions.retrieve(subId);
      const result = await applySubscriptionToCompany(supabase, resolved.companyId, sub);
      if (result.wasFirstActivation) {
        await sendActivationEmails(supabase, resolved.companyId, sub).catch((e) =>
          logStep("ERROR: activation emails failed", { error: String(e) })
        );
      }
    } catch (e) {
      logStep("checkout.session.completed: subscription apply failed", { error: String(e) });
    }
  }

  return resolved.companyId;
}

async function handleSubscriptionChange(
  supabase: SupabaseClient,
  stripe: Stripe,
  subscription: Stripe.Subscription,
  _isNew: boolean
): Promise<{ companyId: string | null; source: string }> {
  logStep("Processing subscription change", {
    subscriptionId: subscription.id,
    status: subscription.status,
  });

  const customerId = typeof subscription.customer === 'string'
    ? subscription.customer
    : subscription.customer.id;
  const metadataCompanyId = subscription.metadata?.company_id ?? null;

  const resolved = await resolveCompanyForEvent(supabase, stripe, {
    metadataCompanyId,
    customerId,
  });

  if (!resolved.companyId) {
    logStep("Subscription change: company not resolved", { customerId, metadataCompanyId, source: resolved.source });
    return { companyId: null, source: resolved.source };
  }

  const result = await applySubscriptionToCompany(supabase, resolved.companyId, subscription);
  if (!result.ok) {
    logStep("ERROR: applySubscriptionToCompany failed", { error: result.error });
    return { companyId: resolved.companyId, source: resolved.source };
  }

  logStep("Company subscription synced", {
    companyId: resolved.companyId,
    source: resolved.source,
    status: subscription.status,
    firstActivation: result.wasFirstActivation,
  });

  if (result.wasFirstActivation) {
    await sendActivationEmails(supabase, resolved.companyId, subscription).catch((e) =>
      logStep("ERROR: activation emails failed", { error: String(e) })
    );
  }

  return { companyId: resolved.companyId, source: resolved.source };
}

async function handleInvoicePaid(
  supabase: SupabaseClient,
  stripe: Stripe,
  invoice: Stripe.Invoice
): Promise<string | null> {
  const customerId = typeof invoice.customer === 'string' ? invoice.customer : invoice.customer?.id ?? null;
  const resolved = await resolveCompanyForEvent(supabase, stripe, { customerId, metadataCompanyId: null });
  if (!resolved.companyId) {
    logStep("invoice.paid: company not resolved", { customerId });
    return null;
  }
  // Confirm active + refresh current_period_end via subscription
  const subId = typeof invoice.subscription === 'string' ? invoice.subscription : invoice.subscription?.id;
  if (subId) {
    try {
      const sub = await stripe.subscriptions.retrieve(subId);
      await applySubscriptionToCompany(supabase, resolved.companyId, sub);
    } catch (e) {
      logStep("invoice.paid: subscription retrieve failed", { error: String(e) });
    }
  }
  logStep("invoice.paid processed", { companyId: resolved.companyId, amount: invoice.amount_paid });
  return resolved.companyId;
}

async function handleInvoicePaymentFailed(
  supabase: SupabaseClient,
  stripe: Stripe,
  invoice: Stripe.Invoice
): Promise<string | null> {
  const customerId = typeof invoice.customer === 'string' ? invoice.customer : invoice.customer?.id ?? null;
  const resolved = await resolveCompanyForEvent(supabase, stripe, { customerId, metadataCompanyId: null });
  if (!resolved.companyId) {
    logStep("invoice.payment_failed: company not resolved", { customerId });
    return null;
  }
  // Set subscription_status to past_due, status to suspended (do not clear billing yet).
  await supabase
    .from('companies')
    .update({
      subscription_status: 'past_due',
      status: 'suspended',
      last_stripe_sync_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', resolved.companyId);

  await sendPaymentFailedEmail(supabase, resolved.companyId, invoice).catch((e) =>
    logStep("ERROR: payment failed email", { error: String(e) })
  );
  return resolved.companyId;
}

async function handleUpcomingInvoice(
  supabase: SupabaseClient,
  stripe: Stripe,
  invoice: Stripe.Invoice
): Promise<string | null> {
  const customerId = typeof invoice.customer === 'string' ? invoice.customer : invoice.customer?.id ?? null;
  const resolved = await resolveCompanyForEvent(supabase, stripe, { customerId, metadataCompanyId: null });
  if (!resolved.companyId) return null;

  // Send reminder email (best effort; idempotency handled at webhook level)
  await sendUpcomingInvoiceEmail(supabase, resolved.companyId, invoice, stripe).catch((e) =>
    logStep("ERROR: upcoming invoice email", { error: String(e) })
  );
  return resolved.companyId;
}

// =====================================================
// EMAIL HELPERS (kept compact; same templates as before)
// =====================================================

async function getCompanyForEmail(supabase: SupabaseClient, companyId: string) {
  const { data } = await supabase
    .from('companies')
    .select('id, name, contact_email, kbo_number')
    .eq('id', companyId)
    .maybeSingle();
  return data;
}

async function sendActivationEmails(
  supabase: SupabaseClient,
  companyId: string,
  subscription: Stripe.Subscription
) {
  const company = await getCompanyForEmail(supabase, companyId);
  if (!company?.contact_email) return;

  const billing = computeBilling(subscription);
  const tierName = billing.productId ? (PRODUCT_TO_TIER[billing.productId] ?? 'Unknown') : 'Unknown';
  const cycleLabel = billing.billingCycle === 'yearly' ? '/jaar' : '/maand';
  const fmtEur = (v: number) => new Intl.NumberFormat('nl-BE', { style: 'currency', currency: 'EUR' }).format(v);
  const startDate = new Date().toLocaleDateString('nl-BE', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

  // Welcome email to manager
  try {
    await resend.emails.send({
      from: "APEX Tracker <noreply@apextracker.be>",
      to: [company.contact_email as string],
      subject: `🎉 Welkom bij APEX Tracker - Uw ${tierName} abonnement is actief!`,
      html: `<!DOCTYPE html><html><body style="font-family:'Segoe UI',Tahoma,sans-serif;background:#f4f4f5;margin:0;padding:24px;">
        <div style="max-width:600px;margin:0 auto;background:white;border-radius:12px;padding:32px;">
          <h1 style="color:#16a34a;margin:0 0 16px 0;">🎉 Abonnement actief</h1>
          <p>Beste beheerder van <strong>${company.name}</strong>,</p>
          <p>Uw <strong>${tierName}</strong> abonnement is succesvol geactiveerd op ${startDate}.</p>
          <table style="width:100%;border-collapse:collapse;margin:16px 0;">
            <tr><td style="padding:8px 0;color:#71717a;">Voertuigen</td><td style="text-align:right;font-weight:600;">${billing.vehicleCount}</td></tr>
            <tr><td style="padding:8px 0;color:#71717a;">Maandelijks bedrag</td><td style="text-align:right;font-weight:600;">${fmtEur(billing.mrr)} excl. BTW</td></tr>
          </table>
          <p style="text-align:center;margin:24px 0;"><a href="https://apextracker.be/manager" style="background:#16a34a;color:white;padding:12px 24px;text-decoration:none;border-radius:8px;">Naar dashboard →</a></p>
        </div></body></html>`,
    });
    logStep("Activation email sent", { companyId });
  } catch (e) {
    logStep("ERROR: activation email", { error: String(e) });
  }

  // Admin notification
  try {
    await resend.emails.send({
      from: "APEX Tracker <noreply@apextracker.be>",
      to: ["taxi@frades.be"],
      subject: `Nieuwe subscription — ${company.name} — ${tierName}`,
      html: `<!DOCTYPE html><html><body style="font-family:sans-serif;background:#f4f4f5;padding:24px;">
        <div style="max-width:600px;margin:0 auto;background:white;padding:24px;border-radius:12px;">
          <h1 style="color:#16a34a;">💰 Nieuwe Subscription</h1>
          <p>MRR: <strong>${fmtEur(billing.mrr)}</strong> (ARR: ${fmtEur(billing.arr)})</p>
          <p>${company.name} · ${tierName}${cycleLabel} · ${billing.vehicleCount} voertuigen</p>
          <p>KBO: ${company.kbo_number || '-'} · ${company.contact_email}</p>
        </div></body></html>`,
    });
    await supabase.from('email_send_log').insert({
      template_name: 'admin_subscription_created',
      recipient_email: 'taxi@frades.be',
      status: 'sent',
      metadata: { company_id: companyId, mrr: billing.mrr, arr: billing.arr, tier: tierName },
    });
  } catch (e) {
    logStep("ERROR: admin notification", { error: String(e) });
  }
}

async function sendCancellationEmail(supabase: SupabaseClient, companyId: string) {
  const company = await getCompanyForEmail(supabase, companyId);
  if (!company?.contact_email) return;
  const cancelledDate = new Date().toLocaleDateString('nl-BE', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  await resend.emails.send({
    from: "APEX Tracker <noreply@apextracker.be>",
    to: [company.contact_email as string],
    subject: `Bevestiging: Uw APEX Tracker abonnement is beëindigd`,
    html: `<!DOCTYPE html><html><body style="font-family:'Segoe UI',sans-serif;background:#f4f4f5;padding:24px;">
      <div style="max-width:600px;margin:0 auto;background:white;border-radius:12px;padding:32px;">
        <h1>Abonnement Beëindigd</h1>
        <p>Beste beheerder van <strong>${company.name}</strong>,</p>
        <p>Uw abonnement is beëindigd per ${cancelledDate}. U kunt op elk moment een nieuw abonnement starten via uw dashboard.</p>
        <p style="text-align:center;margin:24px 0;"><a href="https://apextracker.be/manager" style="background:#18181b;color:white;padding:12px 24px;text-decoration:none;border-radius:8px;">Opnieuw abonneren →</a></p>
      </div></body></html>`,
  });
}

async function sendPaymentFailedEmail(supabase: SupabaseClient, companyId: string, invoice: Stripe.Invoice) {
  const company = await getCompanyForEmail(supabase, companyId);
  if (!company?.contact_email) return;
  const amount = new Intl.NumberFormat('nl-BE', { style: 'currency', currency: invoice.currency?.toUpperCase() || 'EUR' })
    .format((invoice.amount_due || 0) / 100);
  await resend.emails.send({
    from: "APEX Tracker <noreply@apextracker.be>",
    to: [company.contact_email as string],
    subject: `⚠️ Betalingsprobleem - ${company.name}`,
    html: `<!DOCTYPE html><html><body style="font-family:sans-serif;background:#f4f4f5;padding:24px;">
      <div style="max-width:600px;margin:0 auto;background:white;border-radius:12px;padding:32px;">
        <h1 style="color:#dc2626;">⚠️ Betalingsprobleem</h1>
        <p>Beste beheerder van <strong>${company.name}</strong>,</p>
        <p>De betaling van <strong>${amount}</strong> is mislukt. Werk uw betalingsgegevens bij via "Abonnement Beheren" in uw dashboard.</p>
        <p style="text-align:center;margin:24px 0;"><a href="https://apextracker.be/manager?tab=subscription" style="background:#18181b;color:white;padding:12px 24px;text-decoration:none;border-radius:8px;">Naar dashboard →</a></p>
      </div></body></html>`,
  });
}

async function sendUpcomingInvoiceEmail(
  supabase: SupabaseClient,
  companyId: string,
  invoice: Stripe.Invoice,
  _stripe: Stripe
) {
  const company = await getCompanyForEmail(supabase, companyId);
  if (!company?.contact_email) return;
  const amount = new Intl.NumberFormat('nl-BE', { style: 'currency', currency: invoice.currency?.toUpperCase() || 'EUR' })
    .format((invoice.amount_due || 0) / 100);
  const dueDate = invoice.due_date
    ? new Date(invoice.due_date * 1000)
    : invoice.period_end
      ? new Date(invoice.period_end * 1000)
      : new Date(Date.now() + 3 * 24 * 3600 * 1000);
  await resend.emails.send({
    from: "APEX Tracker <noreply@apextracker.be>",
    to: [company.contact_email as string],
    subject: `📅 Herinnering: factuur van ${amount} nadert`,
    html: `<!DOCTYPE html><html><body style="font-family:sans-serif;background:#f4f4f5;padding:24px;">
      <div style="max-width:600px;margin:0 auto;background:white;border-radius:12px;padding:32px;">
        <h1>Factuur Herinnering</h1>
        <p>Beste beheerder van <strong>${company.name}</strong>,</p>
        <p>Uw volgende factuur van <strong>${amount}</strong> wordt afgeschreven op ${dueDate.toLocaleDateString('nl-BE', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}.</p>
      </div></body></html>`,
  });
}
