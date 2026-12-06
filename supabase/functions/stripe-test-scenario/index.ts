// stripe-test-scenario — admin-only test harness for the Stripe + email pipeline.
// Three actions:
//  - "create_trial_checkout": creates a test-mode Stripe Checkout session with a 7-day trial,
//    returns the hosted URL so an admin can complete it in the browser.
//  - "simulate_webhook": builds a sample Stripe event payload for a given company,
//    signs it with STRIPE_WEBHOOK_SECRET and POSTs it to the deployed stripe-webhook function.
//    Returns the webhook response, the matching row in stripe_webhook_events, and any newly
//    enqueued rows in email_send_log so the admin can verify the end-to-end flow.
//  - "recent_activity": returns the latest webhook events + email send logs for inspection.
//
// All actions require an authenticated platform_admin.

import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false } },
);

const stripeKey = Deno.env.get("STRIPE_SECRET_KEY") ?? "";
const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET") ?? "";
const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const projectRef = supabaseUrl.replace(/^https?:\/\//, "").split(".")[0];

const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });

async function isPlatformAdmin(userId: string): Promise<boolean> {
  const { data } = await admin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "platform_admin")
    .maybeSingle();
  return !!data;
}

async function signStripeEvent(rawBody: string, secret: string): Promise<string> {
  const ts = Math.floor(Date.now() / 1000);
  const payload = `${ts}.${rawBody}`;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  const hex = Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `t=${ts},v1=${hex}`;
}

function uniqId(prefix: string) {
  return `${prefix}_test_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
}

interface SimulateBody {
  action: "simulate_webhook";
  company_id: string;
  event_type:
    | "checkout.session.completed"
    | "customer.subscription.created"
    | "customer.subscription.trial_will_end"
    | "invoice.paid"
    | "invoice.payment_failed";
  amount_eur?: number;
}

function buildEvent(body: SimulateBody): Record<string, unknown> {
  const now = Math.floor(Date.now() / 1000);
  const customerId = `cus_test_${body.company_id.slice(0, 8)}`;
  const subId = `sub_test_${body.company_id.slice(0, 8)}`;
  const eventId = uniqId("evt");
  const invoiceId = uniqId("in");
  const amountCents = Math.round((body.amount_eur ?? 188.76) * 100);

  let object: Record<string, unknown>;
  switch (body.event_type) {
    case "checkout.session.completed":
      object = {
        id: uniqId("cs"),
        object: "checkout.session",
        customer: customerId,
        subscription: subId,
        mode: "subscription",
        metadata: { company_id: body.company_id },
      };
      break;
    case "customer.subscription.created":
    case "customer.subscription.trial_will_end":
      object = {
        id: subId,
        object: "subscription",
        customer: customerId,
        status: body.event_type.endsWith("trial_will_end") ? "trialing" : "active",
        cancel_at_period_end: false,
        start_date: now,
        current_period_end: now + 30 * 24 * 60 * 60,
        trial_end: body.event_type.endsWith("trial_will_end") ? now + 2 * 24 * 60 * 60 : null,
        metadata: { company_id: body.company_id },
        items: {
          data: [{
            quantity: 1,
            price: {
              unit_amount: amountCents,
              product: "prod_test",
              recurring: { interval: "month" },
            },
          }],
        },
      };
      break;
    case "invoice.paid":
    case "invoice.payment_failed":
      object = {
        id: invoiceId,
        object: "invoice",
        customer: customerId,
        subscription: subId,
        number: `TEST-${Date.now()}`,
        status: body.event_type === "invoice.paid" ? "paid" : "open",
        total: amountCents,
        tax: Math.round(amountCents * 0.21 / 1.21),
        currency: "eur",
        invoice_pdf: "https://example.com/test-invoice.pdf",
        hosted_invoice_url: "https://invoice.stripe.com/test",
        period_start: now,
        period_end: now + 30 * 24 * 60 * 60,
        status_transitions: { paid_at: body.event_type === "invoice.paid" ? now : null },
        metadata: { company_id: body.company_id, peppol_status: "sent", peppol_message_id: "test-msg-1" },
      };
      break;
  }

  return {
    id: eventId,
    object: "event",
    type: body.event_type,
    api_version: "2025-08-27.basil",
    created: now,
    livemode: false,
    data: { object: object! },
  };
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    // Auth check — extract bearer token and validate via admin client
    const auth = req.headers.get("Authorization");
    const token = auth?.replace(/^Bearer\s+/i, "");
    if (!token) {
      return new Response(JSON.stringify({ error: "unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { data: userData, error: userErr } = await admin.auth.getUser(token);
    const user = userData?.user;
    if (userErr || !user) {
      console.log("[stripe-test-scenario] auth_failed", { err: userErr?.message });
      return new Response(JSON.stringify({ error: "unauthorized", detail: userErr?.message }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!(await isPlatformAdmin(user.id))) {
      console.log("[stripe-test-scenario] not_admin", { userId: user.id });
      return new Response(JSON.stringify({ error: "forbidden", userId: user.id }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!stripeKey || !webhookSecret) {
      return new Response(JSON.stringify({ error: "stripe_not_configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    const action = body?.action;

    // --- ACTION: list_test_prices ---
    if (action === "list_test_prices") {
      const stripeMode = stripeKey.startsWith("sk_live_") ? "live" : "test";
      try {
        const prices = await stripe.prices.list({
          active: true,
          type: "recurring",
          expand: ["data.product"],
          limit: 50,
        });
        const items = prices.data.map((p: { id: string; unit_amount: number | null; currency: string; product: unknown; recurring?: { interval: string } | null }) => {
          const product = typeof p.product === "object" && p.product && "name" in p.product
            ? (p.product as { name: string }).name
            : "Onbekend product";
          return {
            id: p.id,
            product_name: product,
            unit_amount: p.unit_amount ?? 0,
            currency: p.currency,
            interval: p.recurring?.interval ?? null,
          };
        });
        return new Response(
          JSON.stringify({ ok: true, stripe_mode: stripeMode, prices: items }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      } catch (err) {
        console.error("[stripe-test-scenario] list_test_prices_failed", err);
        return new Response(
          JSON.stringify({ error: err instanceof Error ? err.message : String(err), stripe_mode: stripeMode }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
    }

    // --- ACTION: create_trial_checkout ---
    if (action === "create_trial_checkout") {
      const priceId = body?.price_id as string | undefined;
      const companyId = body?.company_id as string | undefined;
      if (!priceId || !/^price_[A-Za-z0-9]{6,}$/.test(priceId)) {
        return new Response(
          JSON.stringify({ error: "price_id_invalid", detail: "Geef een geldige Stripe price-ID (begint met 'price_')." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      const origin = req.headers.get("origin") ?? "https://apextracker.be";
      try {
        const session = await stripe.checkout.sessions.create({
          mode: "subscription",
          payment_method_types: ["card", "bancontact", "sepa_debit"],
          line_items: [{ price: priceId, quantity: 1 }],
          subscription_data: {
            trial_period_days: 7,
            trial_settings: { end_behavior: { missing_payment_method: "cancel" } },
            metadata: companyId ? { company_id: companyId } : undefined,
          },
          payment_method_collection: "always",
          billing_address_collection: "required",
          tax_id_collection: { enabled: true, required: "if_supported" },
          customer_creation: "always",
          metadata: companyId ? { company_id: companyId } : undefined,
          success_url: `${origin}/manager?tab=subscription&test=success`,
          cancel_url: `${origin}/manager?tab=subscription&test=cancel`,
        });
        return new Response(
          JSON.stringify({ ok: true, checkout_url: session.url, session_id: session.id }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      } catch (err) {
        const anyErr = err as { type?: string; code?: string; param?: string; message?: string };
        console.error("[stripe-test-scenario] create_trial_checkout_failed", {
          priceId, code: anyErr.code, type: anyErr.type, message: anyErr.message,
        });
        const isStripeErr = typeof anyErr.type === "string" && anyErr.type.startsWith("Stripe");
        const status = isStripeErr ? 400 : 500;
        return new Response(
          JSON.stringify({
            error: anyErr.message ?? "checkout_failed",
            code: anyErr.code ?? null,
            param: anyErr.param ?? null,
            stripe_mode: stripeKey.startsWith("sk_live_") ? "live" : "test",
          }),
          { status, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
    }

    // --- ACTION: simulate_webhook ---
    if (action === "simulate_webhook") {
      const sim = body as SimulateBody;
      if (!sim.company_id || !sim.event_type) {
        return new Response(JSON.stringify({ error: "company_id_and_event_type_required" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const event = buildEvent(sim);
      const rawBody = JSON.stringify(event);
      const sig = await signStripeEvent(rawBody, webhookSecret);

      const webhookUrl = `https://${projectRef}.supabase.co/functions/v1/stripe-webhook`;
      const before = Date.now();
      const res = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json", "stripe-signature": sig },
        body: rawBody,
      });
      const respText = await res.text();

      // Verify event was logged
      const { data: stored } = await admin
        .from("stripe_webhook_events")
        .select("event_id, event_type:type, processed_at, status, error")
        .eq("event_id", (event as any).id)
        .maybeSingle();

      // Check freshly enqueued emails
      const { data: emails } = await admin
        .from("email_send_log")
        .select("template_name, recipient_email, status, error_message, created_at")
        .gte("created_at", new Date(before - 1000).toISOString())
        .order("created_at", { ascending: false })
        .limit(10);

      return new Response(
        JSON.stringify({
          ok: res.ok,
          event_id: (event as any).id,
          webhook_status: res.status,
          webhook_response: respText.slice(0, 500),
          logged_event: stored,
          recent_emails: emails ?? [],
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // --- ACTION: recent_activity ---
    if (action === "recent_activity") {
      const [events, emails] = await Promise.all([
        admin
          .from("stripe_webhook_events")
          .select("event_id, event_type:type, processed_at")
          .order("received_at", { ascending: false })
          .limit(20),
        admin
          .from("email_send_log")
          .select("template_name, recipient_email, status, error_message, created_at")
          .order("created_at", { ascending: false })
          .limit(20),
      ]);
      return new Response(
        JSON.stringify({ events: events.data ?? [], emails: emails.data ?? [] }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    return new Response(JSON.stringify({ error: "unknown_action" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("[stripe-test-scenario] unhandled", err instanceof Error ? err.stack : err);
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : String(err) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
