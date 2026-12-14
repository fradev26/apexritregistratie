// stripe-webhook — verwerkt Stripe events:
//  - checkout.session.completed         → koppel customer/subscription aan company
//  - customer.subscription.*            → sync naar companies via apply_stripe_subscription
//  - invoice.finalized / paid / failed  → upsert stripe_invoices + lifecycle update
//  - customer.subscription.trial_will_end → herinneringsmail (optioneel)
//
// Peppol-verzending wordt door Billit (Stripe app) afgehandeld; we loggen alleen de status.

import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import {
  getAdmin,
  findCompanyByCustomer,
  syncSubscription as sharedSyncSubscription,
} from "../_shared/stripeSync.ts";
import { invoiceSubscriptionId } from '../_shared/stripeReconciliation.ts';

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "stripe-signature, content-type",
};

const log = (s: string, d?: unknown) =>
  console.log(`[STRIPE-WEBHOOK] ${s}${d ? " - " + JSON.stringify(d) : ""}`);

const admin = getAdmin();

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") ?? "", {
  apiVersion: "2025-08-27.basil",
});

async function upsertInvoice(invoice: Stripe.Invoice, eventType: string): Promise<{ companyId: string | null; subscriptionId: string | null; customerId: string | null; }> {
  const customerId = typeof invoice.customer === "string"
    ? invoice.customer
    : invoice.customer?.id ?? null;
  const subscriptionId = invoiceSubscriptionId(invoice);

  // Prefer metadata.company_id (used by test simulator + future-proof)
  const metaCompanyId = (invoice.metadata?.company_id as string | undefined) ?? null;
  const companyId = metaCompanyId
    ?? (customerId ? await findCompanyByCustomer(admin, customerId) : null);
  if (!companyId) {
    log("invoice_no_company", { invoiceId: invoice.id, customerId });
    return { companyId: null, subscriptionId, customerId };
  }

  const status = invoice.status ?? "unknown";
  const paidAt = invoice.status === "paid"
    ? new Date((invoice.status_transitions?.paid_at ?? Math.floor(Date.now() / 1000)) * 1000).toISOString()
    : null;

  // Peppol-status afleiden via Billit metadata, anders 'pending'
  const peppolStatus = (invoice.metadata?.peppol_status as string | undefined)
    ?? (invoice.metadata?.billit_status as string | undefined)
    ?? "pending";
  const peppolMessageId = (invoice.metadata?.peppol_message_id as string | undefined)
    ?? (invoice.metadata?.billit_id as string | undefined)
    ?? null;

  await admin.from("stripe_invoices").upsert(
    {
      company_id: companyId,
      stripe_invoice_id: invoice.id,
      stripe_subscription_id: subscriptionId,
      stripe_customer_id: customerId,
      invoice_number: invoice.number ?? null,
      amount_total: (invoice.total ?? 0) / 100,
      amount_tax: (invoice.tax ?? 0) / 100,
      currency: (invoice.currency ?? "eur").toUpperCase(),
      status,
      invoice_pdf_url: invoice.invoice_pdf ?? null,
      hosted_invoice_url: invoice.hosted_invoice_url ?? null,
      period_start: invoice.period_start
        ? new Date(invoice.period_start * 1000).toISOString()
        : null,
      period_end: invoice.period_end
        ? new Date(invoice.period_end * 1000).toISOString()
        : null,
      paid_at: paidAt,
      peppol_status: peppolStatus,
      peppol_sent_at: peppolMessageId ? new Date().toISOString() : null,
      peppol_message_id: peppolMessageId,
      raw_payload: invoice as unknown as Record<string, unknown>,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "stripe_invoice_id" }
  );

  // Lifecycle update bij payment_failed
  if (eventType === "invoice.payment_failed") {
    await admin
      .from("companies")
      .update({
        payment_status: "past_due",
        updated_at: new Date().toISOString(),
      })
      .eq("id", companyId);
  } else if (eventType === "invoice.paid") {
    await admin
      .from("companies")
      .update({
        payment_status: "ok",
        updated_at: new Date().toISOString(),
      })
      .eq("id", companyId);
  }

  // Email triggers
  try {
    const { email: recipient, name: companyName } = await resolveBillingRecipient(companyId);
    if (!recipient) log("invoice_email_no_recipient", { invoiceId: invoice.id, companyId });
    if (recipient) {
      if (eventType === "invoice.payment_failed") {
        await admin.functions.invoke("send-transactional-email", {
          body: {
            templateName: "invoice-payment-failed",
            recipientEmail: recipient,
            idempotencyKey: `invoice-failed-${invoice.id}`,
            templateData: {
              companyName,
              invoiceNumber: invoice.number ?? "",
              amount: ((invoice.total ?? 0) / 100).toFixed(2),
              hostedInvoiceUrl: invoice.hosted_invoice_url ?? "",
            },
          },
        });
      } else if (eventType === "invoice.paid") {
        await admin.functions.invoke("send-transactional-email", {
          body: {
            templateName: "invoice-paid",
            recipientEmail: recipient,
            idempotencyKey: `invoice-paid-${invoice.id}`,
            templateData: {
              companyName,
              invoiceNumber: invoice.number ?? "",
              amount: ((invoice.total ?? 0) / 100).toFixed(2),
              invoicePdfUrl: invoice.invoice_pdf ?? "",
              peppolSent: !!peppolMessageId,
            },
          },
        });
      }
    }
  } catch (mailErr) {
    log("invoice_email_failed", { err: String(mailErr) });
  }

  log("invoice_upserted", { invoiceId: invoice.id, status, companyId });

  // Trigger Billit → Peppol verzending op finalized (best-effort, fire-and-forget log).
  // Gated by site_settings.billing_provider — alleen wanneer "billit" actief is.
  if (eventType === "invoice.finalized" || eventType === "invoice.paid") {
    const { isBillitActive } = await import("../_shared/billingProvider.ts");
    if (!(await isBillitActive())) {
      log("billit_skipped_provider_stripe", { invoiceId: invoice.id });
    } else {
      try {
        await admin.functions.invoke("send-invoice-to-billit", {
          body: { stripe_invoice_id: invoice.id },
        });
      } catch (billitErr) {
        log("billit_dispatch_failed", { invoiceId: invoice.id, err: String(billitErr) });
      }
    }
  }

  return { companyId, subscriptionId, customerId };
}

// Ontvanger voor klantmails: factuur-e-mail uit v_company_billing (override of contact_email),
// terugval op companies.contact_email. companies heeft geen kolom company_name: die select
// faalde vroeger stil, waardoor nooit een factuurmail vertrok.
async function resolveBillingRecipient(companyId: string): Promise<{ email: string | null; name: string }> {
  const [{ data: billing, error: billingErr }, { data: company, error: companyErr }] = await Promise.all([
    admin.from("v_company_billing").select("billing_email, company_name").eq("company_id", companyId).maybeSingle(),
    admin.from("companies").select("name, contact_email").eq("id", companyId).maybeSingle(),
  ]);
  if (billingErr) log("billing_recipient_lookup_failed", { companyId, err: billingErr.message });
  if (companyErr) log("company_recipient_lookup_failed", { companyId, err: companyErr.message });
  const email = ((billing?.billing_email as string | null | undefined) || (company?.contact_email as string | null | undefined) || "").trim();
  const name = ((billing?.company_name as string | null | undefined) || (company?.name as string | null | undefined) || "").trim();
  return { email: email || null, name };
}

async function syncSubscription(sub: Stripe.Subscription) {
  return await sharedSyncSubscription(admin, sub);
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const sig = req.headers.get("stripe-signature");
  const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  if (!sig || !secret) {
    return new Response(JSON.stringify({ error: "no_signature" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const rawBody = await req.text();
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(rawBody, sig, secret);
  } catch (err) {
    log("signature_verify_failed", { err: String(err) });
    return new Response(JSON.stringify({ error: "invalid_signature" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  log("event_received", { type: event.type, id: event.id });

  // Idempotency: log+skip dupes
  const { data: existing } = await admin
    .from("stripe_webhook_events")
    .select("id")
    .eq("event_id", event.id)
    .maybeSingle();
  if (existing) {
    log("event_already_processed", { id: event.id });
    return new Response(JSON.stringify({ received: true, deduped: true }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  let resolvedCompanyId: string | null = null;
  let resolvedCustomerId: string | null = null;
  let resolvedSubscriptionId: string | null = null;
  let dbUpdateOk = true;

  try {
    // Every invoice event refreshes Stripe state, even when cached state looks valid.
    // Failure returns 500 and is not recorded as processed, allowing Stripe retries.
    if (event.type.startsWith('invoice.')) {
      const subscriptionId = invoiceSubscriptionId(event.data.object as Stripe.Invoice);
      if (subscriptionId) {
        const result = await syncSubscription(await stripe.subscriptions.retrieve(subscriptionId));
        resolvedCompanyId = result.companyId;
        resolvedSubscriptionId = subscriptionId;
      }
    }
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const companyId = session.metadata?.company_id ?? null;
        const customerId = typeof session.customer === "string"
          ? session.customer
          : session.customer?.id ?? null;
        resolvedCompanyId = companyId;
        resolvedCustomerId = customerId;
        resolvedSubscriptionId = typeof session.subscription === "string"
          ? session.subscription
          : session.subscription?.id ?? null;
        if (companyId && customerId) {
          await admin
            .from("companies")
            .update({
              stripe_customer_id: customerId,
              plan_selected_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            })
            .eq("id", companyId);
        }
        if (resolvedSubscriptionId) {
          const result = await syncSubscription(await stripe.subscriptions.retrieve(resolvedSubscriptionId));
          resolvedCompanyId = result.companyId;
        }
        break;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.resumed": {
        const sub = event.data.object as Stripe.Subscription;
        resolvedSubscriptionId = sub.id;
        resolvedCustomerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
        const res = await syncSubscription(sub);
        resolvedCompanyId = res.companyId;
        break;
      }
      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
        resolvedSubscriptionId = sub.id;
        resolvedCustomerId = customerId;
        const companyId = await findCompanyByCustomer(admin, customerId);
        resolvedCompanyId = companyId;
        await syncSubscription(sub);
        break;
      }
      case "customer.subscription.trial_will_end": {
        const sub = event.data.object as Stripe.Subscription;
        const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
        resolvedSubscriptionId = sub.id;
        resolvedCustomerId = customerId;
        const companyId = await findCompanyByCustomer(admin, customerId);
        resolvedCompanyId = companyId;
        if (companyId) {
          const { email: recipient, name: companyName } = await resolveBillingRecipient(companyId);
          if (recipient && sub.trial_end) {
            await admin.functions.invoke("send-transactional-email", {
              body: {
                templateName: "trial-ending-soon",
                recipientEmail: recipient,
                idempotencyKey: `trial-ending-${sub.id}`,
                templateData: {
                  companyName,
                  trialEndsAt: new Date(sub.trial_end * 1000).toLocaleDateString("nl-BE"),
                },
              },
            });
          }
        }
        break;
      }
      case "invoice.finalized":
      case "invoice.paid":
      case "invoice.payment_failed":
      case "invoice.payment_succeeded":
      case "invoice.updated": {
        const res = await upsertInvoice(event.data.object as Stripe.Invoice, event.type);
        resolvedCompanyId = res.companyId;
        resolvedCustomerId = res.customerId;
        resolvedSubscriptionId = res.subscriptionId;
        break;
      }
      default:
        log("event_ignored", { type: event.type });
    }

    {
      const { error: logErr } = await admin.from("stripe_webhook_events").insert({
        event_id: event.id,
        type: event.type,
        livemode: (event as any).livemode ?? false,
        payload: event as unknown as Record<string, unknown>,
        received_at: new Date().toISOString(),
        processed_at: new Date().toISOString(),
        status: "processed",
        signature_verified: true,
        event_created_at: event.created
          ? new Date(event.created * 1000).toISOString()
          : null,
        customer_id: resolvedCustomerId,
        subscription_id: resolvedSubscriptionId,
        company_id_resolved: resolvedCompanyId,
        db_update_ok: dbUpdateOk,
      });
      if (logErr) log("event_log_insert_failed", { err: logErr.message, id: event.id });
    }


    return new Response(JSON.stringify({ received: true }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    log("ERROR", { msg, type: event.type });
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
