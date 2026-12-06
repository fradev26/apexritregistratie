// admin-resync-stripe-subscription
// Backfills a company's Stripe subscription state when webhooks were missed
// or the checkout success redirect never landed.
//
// Input: { company_id: string, cancel_older_duplicates?: boolean }
// Auth : caller must be authenticated. If caller is not the company's own
//        user, they must have the platform_admin role.
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getAdmin, syncSubscription } from "../_shared/stripeSync.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const log = (s: string, d?: unknown) =>
  console.log(`[ADMIN-RESYNC] ${s}${d ? " - " + JSON.stringify(d) : ""}`);

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const admin = getAdmin();
    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") ?? "", {
      apiVersion: "2025-08-27.basil",
    });

    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace("Bearer ", "");
    const anon = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
    );
    const { data: userData, error: userErr } = await anon.auth.getUser(token);
    if (userErr || !userData.user) {
      return new Response(JSON.stringify({ error: "unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const userId = userData.user.id;

    const body = await req.json().catch(() => ({}));
    const companyId = body.company_id as string | undefined;
    const cancelOlder = !!body.cancel_older_duplicates;
    if (!companyId) {
      return new Response(JSON.stringify({ error: "company_id_required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Authorization: allow if caller belongs to the company, or is platform_admin.
    const { data: company } = await admin
      .from("companies")
      .select("id, owner_user_id, stripe_customer_id, billing_email")
      .eq("id", companyId)
      .maybeSingle();
    if (!company) {
      return new Response(JSON.stringify({ error: "company_not_found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: isAdminRow } = await admin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "platform_admin")
      .maybeSingle();
    const isOwner = company.owner_user_id === userId;
    if (!isOwner && !isAdminRow) {
      return new Response(JSON.stringify({ error: "forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Resolve Stripe customer: prefer stored id; otherwise fall back to email.
    let customerId = company.stripe_customer_id as string | null;
    if (!customerId && company.billing_email) {
      const list = await stripe.customers.list({
        email: company.billing_email as string,
        limit: 1,
      });
      customerId = list.data[0]?.id ?? null;
    }
    if (!customerId) {
      return new Response(JSON.stringify({ error: "no_stripe_customer" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const subs = await stripe.subscriptions.list({
      customer: customerId,
      status: "all",
      limit: 20,
    });
    const priority = ["active", "trialing", "past_due", "unpaid"];
    const eligible = subs.data
      .filter((s: { status: string }) => priority.includes(s.status))
      .sort((a: { created: number }, b: { created: number }) => b.created - a.created);

    if (eligible.length === 0) {
      return new Response(
        JSON.stringify({ ok: false, reason: "no_active_subscription", customerId }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 },
      );
    }

    const primary = eligible[0];
    const { companyId: syncedCompanyId } = await syncSubscription(admin, primary);

    const canceled: string[] = [];
    if (cancelOlder && eligible.length > 1) {
      for (const dup of eligible.slice(1)) {
        try {
          await stripe.subscriptions.cancel(dup.id, {
            invoice_now: false,
            prorate: false,
          });
          canceled.push(dup.id);
          log("duplicate_canceled", { sub: dup.id });
        } catch (err) {
          log("duplicate_cancel_failed", { sub: dup.id, err: String(err) });
        }
      }
    }

    return new Response(
      JSON.stringify({
        ok: true,
        companyId: syncedCompanyId,
        syncedSubscriptionId: primary.id,
        status: primary.status,
        canceledDuplicates: canceled,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 },
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    log("ERROR", { msg });
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
