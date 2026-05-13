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
import { applySubscriptionToCompany, resolveCompanyForEvent } from "../_shared/stripe-sync.ts";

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
  const orphans: Array<{ subscription_id: string; customer_id: string }> = [];

  // ===== FULL MODE: walk all Stripe subscriptions and reconcile =====
  if (mode === "full") {
    let starting_after: string | undefined = undefined;
    const seenCustomers = new Set<string>();
    while (true) {
      const page = await stripe.subscriptions.list({
        status: "all",
        limit: 100,
        starting_after,
      });
      for (const sub of page.data) {
        checked++;
        const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
        seenCustomers.add(customerId);
        const metadataCompanyId = sub.metadata?.company_id ?? null;
        const resolved = await resolveCompanyForEvent(supabase, stripe, {
          metadataCompanyId,
          customerId,
        });
        if (!resolved.companyId) {
          orphans.push({ subscription_id: sub.id, customer_id: customerId });
          continue;
        }
        const result = await applySubscriptionToCompany(supabase, resolved.companyId, sub);
        if (!result.ok) {
          errors.push({ company_id: resolved.companyId, error: result.error ?? "unknown" });
        } else {
          updated++;
        }
      }
      if (!page.has_more) break;
      starting_after = page.data[page.data.length - 1]?.id;
      if (!starting_after) break;
    }

    // Mark companies WITHOUT a Stripe sub: write empty snapshot so drift RPC can act
    const { data: allCompanies } = await supabase
      .from("companies")
      .select("id, stripe_customer_id");
    for (const c of allCompanies ?? []) {
      const cid = c.stripe_customer_id as string | null;
      if (cid && !seenCustomers.has(cid)) {
        await supabase.from("company_stripe_snapshot").upsert({
          company_id: c.id,
          last_seen_subscription_id: null,
          last_seen_status: null,
          last_seen_customer_id: cid,
          snapshot_at: new Date().toISOString(),
          sync_ok: true,
        }, { onConflict: "company_id" });
      }
    }
  } else {
    // ===== PER-COMPANY MODE (existing behaviour) =====
    let query = supabase
      .from("companies")
      .select("id, name, contact_email, stripe_customer_id, stripe_subscription_id, subscription_status");
    if (onlyCompanyId) query = query.eq("id", onlyCompanyId);

    const { data: companies, error } = await query;
    if (error) {
      log("query error", error.message);
      return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    for (const c of companies ?? []) {
      checked++;
      try {
        let customerId = c.stripe_customer_id as string | null;
        if (!customerId && c.contact_email) {
          const list = await stripe.customers.list({ email: c.contact_email, limit: 1 });
          if (list.data.length > 0) {
            customerId = list.data[0].id;
            await supabase.from("companies").update({ stripe_customer_id: customerId }).eq("id", c.id);
          }
        }
        if (!customerId) continue;

        const subs = await stripe.subscriptions.list({ customer: customerId, status: "all", limit: 1 });
        if (subs.data.length === 0) {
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
          // snapshot: empty but verified
          await supabase.from("company_stripe_snapshot").upsert({
            company_id: c.id,
            last_seen_subscription_id: null,
            last_seen_status: null,
            last_seen_customer_id: customerId,
            snapshot_at: new Date().toISOString(),
            sync_ok: true,
          }, { onConflict: "company_id" });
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
  }

  if (runId) {
    await supabase.from("stripe_sync_runs").update({
      finished_at: new Date().toISOString(),
      companies_checked: checked,
      companies_updated: updated,
      errors: { errors, orphans, mode } as unknown as object,
    }).eq("id", runId);
  }

  log("done", { mode, checked, updated, errors: errors.length, orphans: orphans.length, triggeredBy });
  return new Response(JSON.stringify({ ok: true, mode, checked, updated, errors, orphans }), {
    status: 200,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
