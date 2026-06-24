// stripe-webhook — verwerkt Stripe events:
//  - checkout.session.completed         → koppel customer/subscription aan company
//  - customer.subscription.*            → sync naar companies via apply_stripe_subscription
//  - invoice.finalized / paid / failed  → upsert stripe_invoices + lifecycle update
//  - customer.subscription.trial_will_end → herinneringsmail (optioneel)
//
// Peppol-verzending wordt door Billit (Stripe app) afgehandeld; we loggen alleen de status.

import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { PRODUCT_TO_TIER } from "../_shared/pricing.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "stripe-signature, content-type",
};

const log = (s: string, d?: unknown) =>
  console.log(`[STRIPE-WEBHOOK] ${s}${d ? " - " + JSON.stringify(d) : ""}`);

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false } }
);

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") ?? "", {
  apiVersion: "2025-08-27.basil",
});

async function findCompanyByCustomer(customerId: string): Promise<string | null> {
  const { data } = await admin
    .from("companies")
    .select("id")
    .eq("stripe_customer_id", customerId)
    .maybeSingle();
  return data?.id ?? null;
}

async function upsertInvoice(invoice: Stripe.Invoice, eventType: string) {
  const customerId = typeof invoice.customer === "string"
    ? invoice.customer
    : invoice.customer?.id ?? null;

  // Prefer metadata.company_id (used by test simulator + future-proof)
  const metaCompanyId = (invoice.metadata?.company_id as string | undefined) ?? null;
  const companyId = metaCompanyId
    ?? (customerId ? await findCompanyByCustomer(customerId) : null);
  if (!companyId) {
    log("invoice_no_company", { invoiceId: invoice.id, customerId });
    return;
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
      stripe_subscription_id: typeof invoice.subscription === "string"
        ? invoice.subscription
        : invoice.subscription?.id ?? null,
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
    const { data: company } = await admin
      .from("companies")
      .select("billing_email, company_name")
      .eq("id", companyId)
      .maybeSingle();
    const recipient = (company?.billing_email as string | undefined) ?? null;
    if (recipient) {
      if (eventType === "invoice.payment_failed") {
        await admin.functions.invoke("send-transactional-email", {
          body: {
            templateName: "invoice-payment-failed",
            recipientEmail: recipient,
            idempotencyKey: `invoice-failed-${invoice.id}`,
            templateData: {
              companyName: company?.company_name ?? "",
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
              companyName: company?.company_name ?? "",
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
  // Gated by BILLIT_DISPATCH_ENABLED feature flag — uit zolang Billit-integratie niet live is.
  if (eventType === "invoice.finalized" || eventType === "invoice.paid") {
    const billitEnabled = (Deno.env.get("BILLIT_DISPATCH_ENABLED") || "false").toLowerCase() === "true";
    if (!billitEnabled) {
      log("billit_skipped_flag_off", { invoiceId: invoice.id });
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
}

async function syncSubscription(sub: Stripe.Subscription) {
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  const companyId = (sub.metadata?.company_id as string | undefined)
    ?? (await findCompanyByCustomer(customerId));
  if (!companyId) {
    log("sub_no_company", { subId: sub.id, customerId });
    return;
  }

  const item = sub.items.data[0];
  const productId = typeof item?.price.product === "string"
    ? item.price.product
    : item?.price.product?.id ?? null;
  const planName = productId ? PRODUCT_TO_TIER[productId] ?? null : null;

  const patch: Record<string, unknown> = {
    status: sub.status === "active" || sub.status === "trialing" ? "active" : "active",
    subscription_status: sub.status,
    stripe_subscription_id: sub.id,
    stripe_customer_id: customerId,
    cancel_at_period_end: sub.cancel_at_period_end,
    current_period_end: sub.current_period_end
      ? new Date(sub.current_period_end * 1000).toISOString()
      : null,
    billing_plan_name: planName,
    billing_vehicle_count: item?.quantity ?? null,
    billing_price_per_unit: item?.price.unit_amount ? item.price.unit_amount / 100 : null,
    billing_cycle: item?.price.recurring?.interval === "year" ? "yearly" : "monthly",
    billing_mrr: item && item.price.unit_amount
      ? (item.quantity ?? 1) * (item.price.unit_amount / 100) *
        (item.price.recurring?.interval === "year" ? 1 / 12 : 1)
      : null,
    billing_activated_at: sub.start_date
      ? new Date(sub.start_date * 1000).toISOString()
      : null,
    last_stripe_sync_at: new Date().toISOString(),
  };

  await admin.rpc("apply_stripe_subscription", {
    _company_id: companyId,
    _patch: patch,
  });

  // Trial einddatum bijhouden voor UI
  if (sub.trial_end) {
    await admin
      .from("companies")
      .update({
        trial_ends_at: new Date(sub.trial_end * 1000).toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", companyId);
  }

  log("subscription_synced", { subId: sub.id, status: sub.status, companyId });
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

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const companyId = session.metadata?.company_id;
        const customerId = typeof session.customer === "string"
          ? session.customer
          : session.customer?.id;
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
        // Subscription wordt apart gesynct via subscription.created
        break;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.resumed":
        await syncSubscription(event.data.object as Stripe.Subscription);
        break;
      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
        const companyId = await findCompanyByCustomer(customerId);
        if (companyId) {
          await admin
            .from("companies")
            .update({
              subscription_status: "canceled",
              cancel_at_period_end: false,
              updated_at: new Date().toISOString(),
            })
            .eq("id", companyId);
        }
        break;
      }
      case "customer.subscription.trial_will_end": {
        const sub = event.data.object as Stripe.Subscription;
        const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
        const companyId = await findCompanyByCustomer(customerId);
        if (companyId) {
          const { data: company } = await admin
            .from("companies")
            .select("billing_email, company_name")
            .eq("id", companyId)
            .maybeSingle();
          const recipient = (company?.billing_email as string | undefined) ?? null;
          if (recipient && sub.trial_end) {
            await admin.functions.invoke("send-transactional-email", {
              body: {
                templateName: "trial-ending-soon",
                recipientEmail: recipient,
                idempotencyKey: `trial-ending-${sub.id}`,
                templateData: {
                  companyName: company?.company_name ?? "",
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
      case "invoice.updated":
        await upsertInvoice(event.data.object as Stripe.Invoice, event.type);
        break;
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
