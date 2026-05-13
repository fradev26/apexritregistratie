/**
 * stripe-admin-tools — admin-only.
 * Actions:
 *  - list_webhooks
 *  - reset_webhook  (deletes all endpoints, creates exactly 1 with required events)
 *  - retry_failed_event  ({ event_id })  -> re-runs handler from stored payload
 *
 * Required events for reset_webhook:
 *   checkout.session.completed,
 *   customer.subscription.created/updated/deleted,
 *   invoice.paid,
 *   invoice.payment_failed
 */
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { applySubscriptionToCompany, resolveCompanyForEvent } from "../_shared/stripe-sync.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const REQUIRED_EVENTS = [
  "checkout.session.completed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "invoice.paid",
  "invoice.payment_failed",
];

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
  const ANON = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const STRIPE_KEY = Deno.env.get("STRIPE_SECRET_KEY") ?? "";

  if (!STRIPE_KEY) return json({ error: "STRIPE_SECRET_KEY missing" }, 500);

  const auth = req.headers.get("Authorization") ?? "";
  const token = auth.replace("Bearer ", "").trim();
  if (!token) return json({ error: "Unauthorized" }, 401);
  const supabase = createClient(SUPABASE_URL, SERVICE_ROLE, { auth: { persistSession: false } });
  const userClient = createClient(SUPABASE_URL, ANON);
  const { data: u } = await userClient.auth.getUser(token);
  if (!u.user) return json({ error: "Unauthorized" }, 401);
  const { data: ok } = await supabase.rpc("has_role", { _user_id: u.user.id, _role: "platform_admin" });
  if (!ok) return json({ error: "Forbidden" }, 403);

  const body = await req.json().catch(() => ({}));
  const action = body?.action as string | undefined;
  const stripe = new Stripe(STRIPE_KEY, { apiVersion: "2025-08-27.basil" });
  const expectedUrl = `${SUPABASE_URL.replace(".supabase.co", ".functions.supabase.co")}/stripe-webhook`;

  try {
    if (action === "list_webhooks") {
      const list = await stripe.webhookEndpoints.list({ limit: 100 });
      return json({
        expected_url: expectedUrl,
        endpoints: list.data.map((w) => ({
          id: w.id, url: w.url, status: w.status, enabled_events: w.enabled_events,
        })),
      });
    }

    if (action === "reset_webhook") {
      const list = await stripe.webhookEndpoints.list({ limit: 100 });
      const deleted: string[] = [];
      for (const ep of list.data) {
        try {
          await stripe.webhookEndpoints.del(ep.id);
          deleted.push(ep.id);
        } catch (e) {
          console.error("delete endpoint failed", ep.id, e);
        }
      }
      const created = await stripe.webhookEndpoints.create({
        url: expectedUrl,
        enabled_events: REQUIRED_EVENTS as unknown as Stripe.WebhookEndpointCreateParams.EnabledEvent[],
        description: "APEX Tracker — managed by admin tools",
      });
      return json({
        ok: true,
        deleted,
        created: { id: created.id, url: created.url, status: created.status },
        secret: created.secret, // shown ONCE — admin must paste into STRIPE_WEBHOOK_SECRET
        instructions: "Copy 'secret' into STRIPE_WEBHOOK_SECRET (Lovable Cloud secrets). Old secret stops working immediately.",
      });
    }

    if (action === "retry_failed_event") {
      const eventId = body?.event_id as string | undefined;
      if (!eventId) return json({ error: "event_id required" }, 400);
      const { data: row } = await supabase
        .from("stripe_webhook_events")
        .select("*")
        .eq("event_id", eventId)
        .maybeSingle();
      if (!row) return json({ error: "event not found" }, 404);
      const event = row.payload as Stripe.Event;
      let resolved: string | null = null;
      if (event.type.startsWith("customer.subscription") || event.type === "checkout.session.completed") {
        const obj = event.data.object as Record<string, unknown>;
        const customer = typeof obj?.customer === "string" ? (obj.customer as string) : null;
        const metaCompany = (obj as { metadata?: Record<string, string> })?.metadata?.company_id ?? null;
        const r = await resolveCompanyForEvent(supabase, stripe, { metadataCompanyId: metaCompany, customerId: customer });
        resolved = r.companyId;
        if (resolved) {
          let sub: Stripe.Subscription | null = null;
          if (event.type === "checkout.session.completed") {
            const sid = (obj as { subscription?: string | { id: string } })?.subscription;
            const subId = typeof sid === "string" ? sid : sid?.id;
            if (subId) sub = await stripe.subscriptions.retrieve(subId);
          } else {
            sub = obj as unknown as Stripe.Subscription;
          }
          if (sub) await applySubscriptionToCompany(supabase, resolved, sub);
        }
      }
      await supabase.from("stripe_webhook_events").update({
        status: resolved ? "processed" : "error",
        company_id_resolved: resolved,
        db_update_ok: !!resolved,
        processed_at: new Date().toISOString(),
        error: resolved ? null : "Could not resolve company on retry",
      }).eq("event_id", eventId);
      return json({ ok: true, resolved_company: resolved });
    }

    return json({ error: "Unknown action" }, 400);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[STRIPE-ADMIN-TOOLS] error", msg);
    return json({ error: msg }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
