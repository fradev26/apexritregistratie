import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const logStep = (step: string, details?: Record<string, unknown>) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[GET-SUBSCRIPTION-STATS] ${step}${detailsStr}`);
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !supabaseServiceKey || !supabaseAnonKey) throw new Error("Supabase env not set");

    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) throw new Error("No authorization header provided");
    const token = authHeader.replace("Bearer ", "");

    // Validate JWT via anon client + getClaims (works with signing-keys system)
    const authClient = createClient(supabaseUrl, supabaseAnonKey);
    const { data: claimsData, error: claimsError } = await authClient.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) throw new Error(`Authentication error: ${claimsError?.message ?? "invalid token"}`);
    const userId = claimsData.claims.sub as string;

    // Service-role client for data access (bypasses RLS)
    const supabaseClient = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false },
    });

    const { data: roleData } = await supabaseClient
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .eq('role', 'platform_admin')
      .maybeSingle();

    if (!roleData) throw new Error("Access denied: Platform admin required");

    // Only Stripe subscriptions count. Source of truth: the Stripe mirror on
    // `companies` (written by syncSubscription via webhook + daily reconciliation).
    // The manual `subscriptions` table and `subscription_source` are NOT used here:
    // they include manual/legacy rows and are not reliably set for Stripe customers.
    // Paying = Stripe status active or past_due. Trials are reported separately and
    // never count as an active subscription or MRR.
    const { data: stripeCompanies, error: stripeError } = await supabaseClient
      .from('companies')
      .select('id, subscription_status, cancel_at_period_end, billing_mrr, billing_vehicle_count, billing_plan_name, is_internal, is_demo')
      .not('stripe_subscription_id', 'is', null)
      .in('subscription_status', ['active', 'past_due', 'trialing']);
    if (stripeError) throw stripeError;

    let mrr = 0;
    let totalVehicles = 0;
    let activeSubscriptions = 0;
    let trialingSubscriptions = 0;
    let trialingMrr = 0;
    const tierBreakdown: Record<string, { count: number; vehicles: number; revenue: number }> = {};
    const stripeCompanyIds = new Set<string>();

    for (const c of (stripeCompanies ?? []) as Array<{
      id: string;
      subscription_status: string | null;
      cancel_at_period_end: boolean | null;
      billing_mrr: number | string | null;
      billing_vehicle_count: number | null;
      billing_plan_name: string | null;
      is_internal: boolean | null;
      is_demo: boolean | null;
    }>) {
      if (c.is_internal || c.is_demo) continue;
      stripeCompanyIds.add(c.id);
      const monthly = Number(c.billing_mrr ?? 0);
      const vehicles = c.billing_vehicle_count ?? 0;

      if (c.subscription_status === 'trialing') {
        // A trial that is already cancelled ends without a charge: not expected revenue.
        if (c.cancel_at_period_end) continue;
        trialingSubscriptions += 1;
        trialingMrr += monthly;
        continue;
      }

      mrr += monthly;
      totalVehicles += vehicles;
      activeSubscriptions += 1;
      const tierName = (c.billing_plan_name ?? 'Onbekend').replace(/^APEX\s+/i, '');
      if (!tierBreakdown[tierName]) tierBreakdown[tierName] = { count: 0, vehicles: 0, revenue: 0 };
      tierBreakdown[tierName].count += 1;
      tierBreakdown[tierName].vehicles += vehicles;
      tierBreakdown[tierName].revenue += monthly;
    }

    const avgPerSub = activeSubscriptions > 0 ? mrr / activeSubscriptions : 0;
    const avgPerVehicle = totalVehicles > 0 ? mrr / totalVehicles : 0;

    // Estimated MRR from companies with a selected plan, still in onboarding and without any Stripe subscription
    const { data: pending } = await supabaseClient
      .from('companies')
      .select('id, estimated_vehicles, is_internal, is_demo, pricing_plans:selected_plan_id(price_per_vehicle)')
      .not('selected_plan_id', 'is', null)
      .is('onboarding_completed_at', null);

    let estimatedMrr = 0;
    let pendingCompanies = 0;
    let pendingVehicles = 0;

    for (const c of (pending ?? []) as unknown as Array<{
      id: string;
      estimated_vehicles: number | null;
      is_internal: boolean | null;
      is_demo?: boolean | null;
      pricing_plans: { price_per_vehicle: number | string } | null;
    }>) {
      if (c.is_internal || c.is_demo) continue;
      if (stripeCompanyIds.has(c.id)) continue;
      const vehicles = c.estimated_vehicles ?? 0;
      const price = Number(c.pricing_plans?.price_per_vehicle ?? 0);
      estimatedMrr += vehicles * price;
      pendingVehicles += vehicles;
      pendingCompanies += 1;
    }

    const { count: internalCompaniesCount } = await supabaseClient
      .from('companies')
      .select('*', { count: 'exact', head: true })
      .eq('is_internal', true);

    const response = {
      mrr,
      active_subscriptions: activeSubscriptions,
      total_vehicles: totalVehicles,
      avg_per_subscription: avgPerSub,
      avg_per_vehicle: avgPerVehicle,
      tier_breakdown: tierBreakdown,
      trialing_subscriptions: trialingSubscriptions,
      trialing_mrr: trialingMrr,
      estimated_mrr: estimatedMrr,
      pending_companies: pendingCompanies,
      pending_vehicles: pendingVehicles,
      total_mrr: mrr + estimatedMrr,
      total_potential_vehicles: totalVehicles + pendingVehicles,
      internal_companies: internalCompaniesCount || 0,
    };

    logStep("Computed", { mrr, activeSubscriptions, totalVehicles, trialingSubscriptions, estimatedMrr });

    return new Response(JSON.stringify(response), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR", { message: errorMessage });
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
