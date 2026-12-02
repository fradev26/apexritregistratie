// cancel-subscription — a manager stops their own subscription.
// Stripe customers: the Stripe subscription is set to cancel_at_period_end (no charge after the
// current paid period or trial), then synced to the database via the shared syncSubscription.
// Customers without a Stripe subscription (manual billing): the existing cancel_my_subscription RPC.
// The response always says whether it worked: { ok: true, ends_at } or { ok: false, reason }.
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { getAdmin, syncSubscription } from "../_shared/stripeSync.ts";
import { decideCancellation } from "../_shared/cancellation.ts";
import { isDemoCompany } from "../_shared/demo.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const log = (s: string, d?: unknown) => console.log(`[CANCEL-SUBSCRIPTION] ${s}${d ? " - " + JSON.stringify(d) : ""}`);

const iso = (unix: number | null) => (unix ? new Date(unix * 1000).toISOString() : null);

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return json({ ok: false, reason: "unauthorized" }, 401);

    const userClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data: claimsData } = await userClient.auth.getClaims(authHeader.replace("Bearer ", ""));
    const userId = claimsData?.claims?.sub as string | undefined;
    if (!userId) return json({ ok: false, reason: "unauthorized" }, 401);

    const { company_id, reason } = (await req.json().catch(() => ({}))) as { company_id?: string; reason?: string };
    const admin = getAdmin();

    const { data: roles } = await admin.from("user_roles").select("role, company_id").eq("user_id", userId);
    const isAdmin = roles?.some((r) => r.role === "platform_admin") ?? false;
    const managerCompanyId = roles?.find((r) => r.role === "company_manager")?.company_id as string | undefined;
    const companyId = company_id ?? managerCompanyId;
    if (!companyId) return json({ ok: false, reason: "no_company" }, 400);
    if (!isAdmin && managerCompanyId !== companyId) return json({ ok: false, reason: "forbidden" }, 403);

    if (await isDemoCompany(admin, companyId)) return json({ ok: false, reason: "demo_company" }, 409);

    const { data: company } = await admin
      .from("companies")
      .select("id, stripe_subscription_id")
      .eq("id", companyId)
      .maybeSingle();
    if (!company) return json({ ok: false, reason: "no_company" }, 404);

    // Manual billing (no Stripe subscription): existing RPC, run as the user so its own checks apply.
    if (!company.stripe_subscription_id) {
      const { data, error } = await userClient.rpc("cancel_my_subscription", {
        _company_id: companyId,
        _reason: reason || "user_self_cancel",
      });
      if (error) return json({ ok: false, reason: "cancel_failed" }, 500);
      const result = data as { ok?: boolean; reason?: string } | null;
      return result?.ok ? json({ ok: true, ends_at: null, source: "manual" }) : json({ ok: false, reason: result?.reason ?? "cancel_failed" }, 409);
    }

    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) throw new Error("STRIPE_SECRET_KEY missing");
    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });

    const current = await stripe.subscriptions.retrieve(company.stripe_subscription_id);
    const decision = decideCancellation(current);
    if (decision.action === "refuse") return json({ ok: false, reason: decision.reason }, 409);
    if (decision.action === "already_scheduled") {
      return json({ ok: true, ends_at: iso(decision.endsAt), source: "stripe", already: true });
    }

    const updated = await stripe.subscriptions.update(current.id, {
      cancel_at_period_end: true,
      metadata: { ...current.metadata, cancel_reason: (reason || "user_self_cancel").slice(0, 100), cancelled_by: userId },
    });
    await syncSubscription(admin, updated);
    log("scheduled", { companyId, subscription: updated.id, endsAt: decision.endsAt });
    return json({ ok: true, ends_at: iso(decision.endsAt), source: "stripe" });
  } catch (err) {
    log("ERROR", { msg: err instanceof Error ? err.message : String(err) });
    return json({ ok: false, reason: "cancel_failed" }, 500);
  }
});
