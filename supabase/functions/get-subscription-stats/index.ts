import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const YEARLY_DISCOUNT = 0.10;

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

    // Active subscriptions from the manual billing system
    // IMPORTANT: filter on status='active' so cancelled/paused subs don't inflate MRR
    // (Companies-tab does the same — single source of truth).
    const { data: subs, error: subsError } = await supabaseClient
      .from('subscriptions')
      .select('company_id, vehicle_count, billing_cycle, status, pricing_plans:plan_id(name, price_per_vehicle), companies:company_id(is_internal, is_demo)')
      .eq('status', 'active');
    if (subsError) throw subsError;

    let mrr = 0;
    let totalVehicles = 0;
    let activeSubscriptions = 0;
    const tierBreakdown: Record<string, { count: number; vehicles: number; revenue: number }> = {};

    for (const s of (subs ?? []) as unknown as Array<{
      company_id: string;
      vehicle_count: number;
      billing_cycle: string;
      pricing_plans: { name: string | null; price_per_vehicle: number | string } | null;
      companies: { is_internal: boolean | null; is_demo?: boolean | null } | null;
    }>) {
      if (s.companies?.is_internal || s.companies?.is_demo) continue;
      const price = Number(s.pricing_plans?.price_per_vehicle ?? 0);
      const base = price * s.vehicle_count;
      const monthly = s.billing_cycle === 'yearly' ? base * (1 - YEARLY_DISCOUNT) : base;
      mrr += monthly;
      totalVehicles += s.vehicle_count;
      activeSubscriptions += 1;
      const tierName = s.pricing_plans?.name ?? 'Onbekend';
      if (!tierBreakdown[tierName]) tierBreakdown[tierName] = { count: 0, vehicles: 0, revenue: 0 };
      tierBreakdown[tierName].count += 1;
      tierBreakdown[tierName].vehicles += s.vehicle_count;
      tierBreakdown[tierName].revenue += monthly;
    }

    const avgPerSub = activeSubscriptions > 0 ? mrr / activeSubscriptions : 0;
    const avgPerVehicle = totalVehicles > 0 ? mrr / totalVehicles : 0;

    // Estimated MRR from companies with selected plan but no active subscription
    const { data: pending } = await supabaseClient
      .from('companies')
      .select('id, estimated_vehicles, is_internal, is_demo, pricing_plans:selected_plan_id(price_per_vehicle)')
      .not('selected_plan_id', 'is', null)
      .is('onboarding_completed_at', null);

    const activeCompanyIds = new Set((subs ?? []).map((s) => s.company_id));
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
      if (activeCompanyIds.has(c.id)) continue;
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
      estimated_mrr: estimatedMrr,
      pending_companies: pendingCompanies,
      pending_vehicles: pendingVehicles,
      total_mrr: mrr + estimatedMrr,
      total_potential_vehicles: totalVehicles + pendingVehicles,
      internal_companies: internalCompaniesCount || 0,
    };

    logStep("Computed", { mrr, activeSubscriptions, totalVehicles, estimatedMrr });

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
