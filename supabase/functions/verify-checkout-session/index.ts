// verify-checkout-session
// Fallback voor de redirect-race: na succesvolle Stripe Checkout haalt de client
// dit eindpunt aan om de subscription onmiddellijk te syncen, zonder te wachten
// op de webhook. Idempotent: webhook mag later hetzelfde event nog verwerken.
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { syncSubscription, getAdmin } from "../_shared/stripeSync.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const log = (s: string, d?: unknown) =>
  console.log(`[VERIFY-CHECKOUT] ${s}${d ? " - " + JSON.stringify(d) : ""}`);

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) throw new Error("STRIPE_SECRET_KEY missing");

    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const userClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );
    const token = authHeader.replace("Bearer ", "");
    const { data: claims, error: claimsErr } = await userClient.auth.getClaims(token);
    if (claimsErr || !claims?.claims?.sub) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const userId = claims.claims.sub as string;

    const body = await req.json().catch(() => ({}));
    const sessionId = (body?.session_id as string | undefined) ?? null;
    if (!sessionId) {
      return new Response(JSON.stringify({ error: "missing_session_id" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });
    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ["subscription"],
    });

    const companyId = (session.metadata?.company_id as string | undefined) ?? null;
    if (!companyId) {
      return new Response(JSON.stringify({ error: "no_company_metadata" }), {
        status: 422,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Authorize: caller moet manager zijn van deze company (of platform_admin)
    const admin = getAdmin();
    const { data: roles } = await admin
      .from("user_roles")
      .select("role, company_id")
      .eq("user_id", userId);
    const isAdmin = roles?.some((r) => r.role === "platform_admin");
    const isManager = roles?.some(
      (r) => r.role === "company_manager" && r.company_id === companyId,
    );
    if (!isAdmin && !isManager) {
      return new Response(JSON.stringify({ error: "forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const isComplete =
      session.status === "complete" ||
      session.payment_status === "paid" ||
      session.payment_status === "no_payment_required";

    if (!isComplete) {
      log("session_not_complete", { sessionId, status: session.status, paymentStatus: session.payment_status });
      return new Response(
        JSON.stringify({ synced: false, status: session.status, payment_status: session.payment_status }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    if (session.metadata?.billing_remediation === "true" && (!session.livemode || session.status !== "complete")) {
      return new Response(JSON.stringify({ synced: false }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Koppel customer alvast (mocht subscription.created later komen)
    const customerId = typeof session.customer === "string"
      ? session.customer
      : session.customer?.id ?? null;
    if (customerId) {
      await admin
        .from("companies")
        .update({
          stripe_customer_id: customerId,
          plan_selected_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", companyId);
    }

    let synced = false;
    const sub = session.subscription;
    if (sub && typeof sub !== "string") {
      await syncSubscription(admin, sub as Stripe.Subscription);
      synced = true;
    } else if (typeof sub === "string") {
      const fetched = await stripe.subscriptions.retrieve(sub);
      await syncSubscription(admin, fetched);
      synced = true;
    }

    // Lees verse lifecycle state terug voor de client
    const { data: company } = await admin
      .from("companies")
      .select("lifecycle_state, subscription_status")
      .eq("id", companyId)
      .maybeSingle();

    log("verified", { sessionId, companyId, synced, lifecycle: company?.lifecycle_state });

    return new Response(
      JSON.stringify({
        synced,
        subscription_id: typeof sub === 'string' ? sub : sub?.id ?? null,
        company_id: companyId,
        lifecycle_state: company?.lifecycle_state ?? null,
        subscription_status: company?.subscription_status ?? null,
        billing_remediation: session.metadata?.billing_remediation === "true",
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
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
