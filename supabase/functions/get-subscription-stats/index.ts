import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const logStep = (step: string, details?: Record<string, unknown>) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[GET-SUBSCRIPTION-STATS] ${step}${detailsStr}`);
};

// Product ID to tier name mapping
const PRODUCT_TO_TIER: Record<string, string> = {
  'prod_SQBnZ1qvlJiGIq': 'Apex Starter',
  'prod_SQBofiqxg0aAMH': 'Apex Team',
  'prod_SQBpF2I9o9H8vu': 'Apex Professional',
  'prod_SQBpOSLZxrYb2B': 'Apex Enterprise',
};

// Price per vehicle per tier (monthly in cents)
const TIER_PRICES: Record<string, number> = {
  'prod_SQBnZ1qvlJiGIq': 6995, // €69.95
  'prod_SQBofiqxg0aAMH': 5995, // €59.95
  'prod_SQBpF2I9o9H8vu': 4995, // €49.95
  'prod_SQBpOSLZxrYb2B': 3995, // €39.95
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    logStep("Function started");

    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) throw new Error("STRIPE_SECRET_KEY is not set");
    logStep("Stripe key verified");

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error("Supabase environment variables not set");
    }

    const supabaseClient = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false },
    });

    // Verify admin access
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("No authorization header provided");

    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabaseClient.auth.getUser(token);
    if (userError) throw new Error(`Authentication error: ${userError.message}`);
    
    const user = userData.user;
    if (!user) throw new Error("User not authenticated");
    logStep("User authenticated", { userId: user.id });

    // Check if user is platform admin
    const { data: roleData } = await supabaseClient
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .eq('role', 'platform_admin')
      .single();

    if (!roleData) {
      throw new Error("Access denied: Platform admin required");
    }
    logStep("Admin access verified");

    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });

    // Get all active subscriptions
    const subscriptions = await stripe.subscriptions.list({
      status: "active",
      limit: 100,
      expand: ['data.items.data.price'],
    });
    logStep("Fetched active subscriptions", { count: subscriptions.data.length });

    let mrr = 0;
    let totalVehicles = 0;
    const tierBreakdown: Record<string, { count: number; vehicles: number; revenue: number }> = {};

    for (const sub of subscriptions.data) {
      for (const item of sub.items.data) {
        const price = item.price;
        const quantity = item.quantity || 1;
        const productId = typeof price.product === 'string' ? price.product : price.product.id;
        const tierName = PRODUCT_TO_TIER[productId] || 'Unknown';
        
        // Calculate monthly amount
        let monthlyAmount = 0;
        if (price.recurring) {
          const unitAmount = price.unit_amount || 0;
          if (price.recurring.interval === 'month') {
            monthlyAmount = unitAmount * quantity;
          } else if (price.recurring.interval === 'year') {
            monthlyAmount = (unitAmount * quantity) / 12;
          }
        }

        mrr += monthlyAmount;
        totalVehicles += quantity;

        // Track tier breakdown
        if (!tierBreakdown[tierName]) {
          tierBreakdown[tierName] = { count: 0, vehicles: 0, revenue: 0 };
        }
        tierBreakdown[tierName].count += 1;
        tierBreakdown[tierName].vehicles += quantity;
        tierBreakdown[tierName].revenue += monthlyAmount;
      }
    }

    const activeSubscriptions = subscriptions.data.length;
    const avgRevenuePerSubscription = activeSubscriptions > 0 ? mrr / activeSubscriptions : 0;
    const avgRevenuePerVehicle = totalVehicles > 0 ? mrr / totalVehicles : 0;

    // Convert from cents to euros
    const mrrEuros = mrr / 100;
    const avgPerSubEuros = avgRevenuePerSubscription / 100;
    const avgPerVehicleEuros = avgRevenuePerVehicle / 100;

    // Convert tier breakdown to euros
    const tierBreakdownEuros = Object.fromEntries(
      Object.entries(tierBreakdown).map(([tier, data]) => [
        tier,
        { ...data, revenue: data.revenue / 100 }
      ])
    );

    logStep("Calculated MRR", { 
      mrr: mrrEuros, 
      activeSubscriptions, 
      totalVehicles,
      avgPerSubscription: avgPerSubEuros 
    });

    // Get fallback estimated MRR from database (for companies without Stripe subscription yet)
    const { data: estimatedData } = await supabaseClient
      .from('companies')
      .select(`
        estimated_vehicles,
        selected_plan_id,
        is_internal,
        pricing_plans!companies_selected_plan_id_fkey (
          price_per_vehicle
        )
      `)
      .not('selected_plan_id', 'is', null)
      .is('onboarding_completed_at', null);

    let estimatedMrr = 0;
    let pendingCompanies = 0;
    let pendingVehicles = 0;

    if (estimatedData) {
      for (const company of estimatedData) {
        // Skip internal companies from estimated MRR
        if ((company as any).is_internal) continue;
        
        const vehicles = company.estimated_vehicles || 0;
        const pricePerVehicle = (company.pricing_plans as any)?.price_per_vehicle || 0;
        estimatedMrr += vehicles * pricePerVehicle;
        pendingVehicles += vehicles;
        pendingCompanies++;
      }
    }

    logStep("Calculated estimated MRR from pending companies", { 
      estimatedMrr, 
      pendingCompanies, 
      pendingVehicles 
    });

    // Count internal companies separately
    const { count: internalCompaniesCount } = await supabaseClient
      .from('companies')
      .select('*', { count: 'exact', head: true })
      .eq('is_internal', true);

    logStep("Internal companies count", { internalCompaniesCount });

    const response = {
      mrr: mrrEuros,
      active_subscriptions: activeSubscriptions,
      total_vehicles: totalVehicles,
      avg_per_subscription: avgPerSubEuros,
      avg_per_vehicle: avgPerVehicleEuros,
      tier_breakdown: tierBreakdownEuros,
      // Estimated/pending data
      estimated_mrr: estimatedMrr,
      pending_companies: pendingCompanies,
      pending_vehicles: pendingVehicles,
      // Combined totals
      total_mrr: mrrEuros + estimatedMrr,
      total_potential_vehicles: totalVehicles + pendingVehicles,
      // Internal companies (free unlimited)
      internal_companies: internalCompaniesCount || 0,
    };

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
