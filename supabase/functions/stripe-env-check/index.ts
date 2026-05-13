/**
 * stripe-env-check — admin-only diagnostic.
 * Reports environment consistency: keys present, live/test, account info,
 * and registered webhook endpoints (vs. expected URL).
 */
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
  const ANON = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const STRIPE_KEY = Deno.env.get("STRIPE_SECRET_KEY") ?? "";
  const WEBHOOK_SECRET = Deno.env.get("STRIPE_WEBHOOK_SECRET") ?? "";

  // admin auth
  const auth = req.headers.get("Authorization") ?? "";
  const token = auth.replace("Bearer ", "").trim();
  if (!token) return json({ error: "Unauthorized" }, 401);
  const supabase = createClient(SUPABASE_URL, SERVICE_ROLE, { auth: { persistSession: false } });
  const userClient = createClient(SUPABASE_URL, ANON);
  const { data: u } = await userClient.auth.getUser(token);
  if (!u.user) return json({ error: "Unauthorized" }, 401);
  const { data: ok } = await supabase.rpc("has_role", { _user_id: u.user.id, _role: "platform_admin" });
  if (!ok) return json({ error: "Forbidden" }, 403);

  const expectedWebhook = `${SUPABASE_URL.replace(".supabase.co", ".functions.supabase.co")}/stripe-webhook`;

  const result: Record<string, unknown> = {
    secret_key_present: !!STRIPE_KEY,
    secret_key_mode: STRIPE_KEY.startsWith("sk_live_") ? "live" : STRIPE_KEY.startsWith("sk_test_") ? "test" : "unknown",
    webhook_secret_present: !!WEBHOOK_SECRET,
    webhook_secret_looks_valid: WEBHOOK_SECRET.startsWith("whsec_"),
    supabase_url: SUPABASE_URL,
    expected_webhook_url: expectedWebhook,
  };

  if (!STRIPE_KEY) return json(result);

  try {
    const stripe = new Stripe(STRIPE_KEY, { apiVersion: "2025-08-27.basil" });
    const acct = await stripe.accounts.retrieve();
    result.account_id = acct.id;
    result.account_country = acct.country;
    result.account_business = (acct.business_profile as { name?: string } | null)?.name ?? null;
    result.charges_enabled = acct.charges_enabled;

    const endpoints = await stripe.webhookEndpoints.list({ limit: 100 });
    result.webhooks = endpoints.data.map((w) => ({
      id: w.id,
      url: w.url,
      status: w.status,
      enabled_events: w.enabled_events,
      matches_expected: w.url === expectedWebhook,
    }));
    const matching = endpoints.data.filter((w) => w.url === expectedWebhook);
    result.matching_endpoint_count = matching.length;
    result.health_ok = matching.length === 1
      && !!WEBHOOK_SECRET
      && matching[0].status === "enabled";
  } catch (e) {
    result.stripe_error = e instanceof Error ? e.message : String(e);
  }

  return json(result);
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
