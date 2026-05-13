/**
 * stripe-sync-subscriptions
 * Reconciliation pass: for every company with stripe_customer_id (or fallback contact_email),
 * fetch the most recent subscription from Stripe and apply it.
 *
 * Auth: caller must present Authorization: Bearer <SERVICE_ROLE_KEY> (cron) OR
 * be an authenticated platform_admin user (manual force-sync).
 */
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { applySubscriptionToCompany } from "../_shared/stripe-sync.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const log = (s: string, d?: unknown) =>
  console.log(`[STRIPE-SYNC] ${s}${d ? " " + JSON.stringify(d) : ""}`);

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
  const STRIPE_KEY = Deno.env.get("STRIPE_SECRET_KEY") ?? "";

  if (!STRIPE_KEY || !SERVICE_ROLE || !SUPABASE_URL) {
    return new Response(JSON.stringify({ error: "Missing env" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(SUPABASE_URL, SERVICE_ROLE, {
    auth: { persistSession: false },
  });

  // Auth check
  const auth = req.headers.get("Authorization") ?? "";
  const token = auth.replace("Bearer ", "").trim();
  let triggeredBy: "cron" | "admin" = "cron";
  let onlyCompanyId: string | null = null;
  let mode: "per-company" | "full" = "per-company";

  try {
    const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
    onlyCompanyId = body?.company_id ?? null;
    if (body?.mode === "full") mode = "full";
  } catch {
    // ignore
  }

  if (token === SERVICE_ROLE) {
    triggeredBy = "cron";
  } else if (token) {
    const userClient = createClient(SUPABASE_URL, Deno.env.get("SUPABASE_ANON_KEY") ?? "");
    const { data: u } = await userClient.auth.getUser(token);
    if (!u.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const { data: hasRole } = await supabase.rpc("has_role", { _user_id: u.user.id, _role: "platform_admin" });
    if (!hasRole) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    triggeredBy = "admin";
  } else {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }

  const stripe = new Stripe(STRIPE_KEY, { apiVersion: "2025-08-27.basil" });

  const { data: runRow } = await supabase
    .from("stripe_sync_runs")
    .insert({ triggered_by: triggeredBy })
    .select("id")
    .single();
  const runId = runRow?.id as string | undefined;

  let query = supabase
    .from("companies")
    .select("id, name, contact_email, stripe_customer_id, stripe_subscription_id, subscription_status");
  if (onlyCompanyId) query = query.eq("id", onlyCompanyId);

  const { data: companies, error } = await query;
  if (error) {
    log("query error", error.message);
    return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }

  let checked = 0;
  let updated = 0;
  const errors: Array<{ company_id: string; error: string }> = [];

  for (const c of companies ?? []) {
    checked++;
    try {
      let customerId = c.stripe_customer_id as string | null;

      // Email fallback to find a customer if missing
      if (!customerId && c.contact_email) {
        const list = await stripe.customers.list({ email: c.contact_email, limit: 1 });
        if (list.data.length > 0) {
          customerId = list.data[0].id;
          await supabase.from("companies").update({ stripe_customer_id: customerId }).eq("id", c.id);
        }
      }

      if (!customerId) continue;

      // Most recent subscription (any status)
      const subs = await stripe.subscriptions.list({ customer: customerId, status: "all", limit: 1 });
      if (subs.data.length === 0) {
        // No subscription on Stripe → if local thinks it has one, clear billing
        if (c.stripe_subscription_id) {
          await supabase.from("companies").update({
            status: "suspended",
            subscription_status: "canceled",
            stripe_subscription_id: null,
            cancel_at_period_end: false,
            current_period_end: null,
            billing_plan_name: null,
            billing_vehicle_count: null,
            billing_price_per_unit: null,
            billing_mrr: null,
            billing_cycle: null,
            last_stripe_sync_at: new Date().toISOString(),
          }).eq("id", c.id);
          updated++;
        }
        continue;
      }

      const sub = subs.data[0];
      const result = await applySubscriptionToCompany(supabase, c.id as string, sub);
      if (!result.ok) {
        errors.push({ company_id: c.id as string, error: result.error ?? "unknown" });
      } else {
        updated++;
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      log("company error", { id: c.id, msg });
      errors.push({ company_id: c.id as string, error: msg });
    }
  }

  if (runId) {
    await supabase.from("stripe_sync_runs").update({
      finished_at: new Date().toISOString(),
      companies_checked: checked,
      companies_updated: updated,
      errors: errors as unknown as object,
    }).eq("id", runId);
  }

  log("done", { checked, updated, errors: errors.length, triggeredBy });
  return new Response(JSON.stringify({ ok: true, checked, updated, errors }), {
    status: 200,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
