import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { TIER_LIST, YEARLY_DISCOUNT } from "../_shared/pricing.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const log = (step: string, details?: Record<string, unknown>) => {
  console.log(`[VERIFY-PRICING-SYNC] ${step}${details ? ' - ' + JSON.stringify(details) : ''}`);
};

const EPSILON = 0.01; // EUR tolerance

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) throw new Error("STRIPE_SECRET_KEY is not set");

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } }
    );

    // Auth check: platform_admin only
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("No authorization header");
    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabase.auth.getUser(token);
    if (userError || !userData.user) throw new Error("Authentication failed");

    const { data: roleData } = await supabase
      .from('user_roles').select('role')
      .eq('user_id', userData.user.id).eq('role', 'platform_admin').maybeSingle();
    if (!roleData) throw new Error("Access denied: Platform admin required");

    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });

    // Load DB pricing
    const { data: dbPlans } = await supabase
      .from('pricing_plans')
      .select('name, price_per_vehicle, min_vehicles')
      .eq('is_active', true);

    const dbByMin = new Map<number, number>();
    (dbPlans ?? []).forEach((p: any) => dbByMin.set(p.min_vehicles, Number(p.price_per_vehicle)));

    const results: Array<Record<string, unknown>> = [];
    const mismatches: string[] = [];

    for (const tier of TIER_LIST) {
      const expectedMonthly = tier.monthly;
      const expectedYearlyPerMonth = Math.round(tier.monthly * (1 - YEARLY_DISCOUNT) * 100) / 100;
      const dbPrice = dbByMin.get(tier.minVehicles);

      let stripeMonthly: number | null = null;
      let stripeYearlyPerMonth: number | null = null;
      let stripeMonthlyActive = false;
      let stripeYearlyActive = false;
      let stripeYearlyInterval: string | null = null;

      try {
        const m = await stripe.prices.retrieve(tier.stripeMonthlyPriceId);
        stripeMonthly = (m.unit_amount ?? 0) / 100;
        stripeMonthlyActive = m.active;
      } catch (e) {
        log("Could not fetch monthly price", { tier: tier.key, err: String(e) });
      }
      try {
        const y = await stripe.prices.retrieve(tier.stripeYearlyPriceId);
        stripeYearlyInterval = y.recurring?.interval ?? null;
        const yearlyAnnual = (y.unit_amount ?? 0) / 100;
        // If interval is year, divide by 12 to get monthly equivalent. If month, treat as already monthly.
        stripeYearlyPerMonth = stripeYearlyInterval === 'year'
          ? Math.round((yearlyAnnual / 12) * 100) / 100
          : yearlyAnnual;
        stripeYearlyActive = y.active;
      } catch (e) {
        log("Could not fetch yearly price", { tier: tier.key, err: String(e) });
      }

      const issues: string[] = [];
      if (stripeMonthly === null || Math.abs(stripeMonthly - expectedMonthly) > EPSILON) {
        issues.push(`monthly_price_mismatch (expected €${expectedMonthly}, got €${stripeMonthly})`);
      }
      if (stripeYearlyPerMonth === null || Math.abs(stripeYearlyPerMonth - expectedYearlyPerMonth) > EPSILON) {
        issues.push(`yearly_price_mismatch (expected €${expectedYearlyPerMonth}/m, got €${stripeYearlyPerMonth}/m)`);
      }
      if (stripeYearlyInterval && stripeYearlyInterval !== 'year') {
        issues.push(`yearly_interval_wrong (got ${stripeYearlyInterval}, must be year)`);
      }
      if (!stripeMonthlyActive) issues.push('monthly_price_inactive');
      if (!stripeYearlyActive) issues.push('yearly_price_inactive');
      if (dbPrice === undefined || Math.abs(dbPrice - expectedMonthly) > EPSILON) {
        issues.push(`db_price_mismatch (expected €${expectedMonthly}, got €${dbPrice})`);
      }

      const mismatch = issues.length > 0;
      if (mismatch) mismatches.push(`${tier.name}: ${issues.join(', ')}`);

      results.push({
        tier: tier.key,
        name: tier.name,
        config_monthly: expectedMonthly,
        config_yearly_per_month: expectedYearlyPerMonth,
        stripe_monthly: stripeMonthly,
        stripe_monthly_active: stripeMonthlyActive,
        stripe_yearly_per_month: stripeYearlyPerMonth,
        stripe_yearly_interval: stripeYearlyInterval,
        stripe_yearly_active: stripeYearlyActive,
        db_monthly: dbPrice ?? null,
        mismatch,
        issues,
      });
    }

    // Log mismatches into client_error_logs for admin alert
    if (mismatches.length > 0) {
      try {
        await supabase.from('client_error_logs').insert({
          severity: 'warning',
          error_message: `Pricing sync mismatch: ${mismatches.join(' | ')}`,
          page_url: 'verify-pricing-sync',
          user_id: userData.user.id,
          user_role: 'platform_admin',
        });
      } catch (e) {
        log("Could not log mismatch", { err: String(e) });
      }
    }

    return new Response(JSON.stringify({
      ok: mismatches.length === 0,
      checked_at: new Date().toISOString(),
      mismatches_count: mismatches.length,
      results,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    log("ERROR", { message: msg });
    return new Response(JSON.stringify({ error: msg }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
