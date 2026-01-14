import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Helper logging function for enhanced debugging
const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[CREATE-CHECKOUT] ${step}${detailsStr}`);
};

// Pricing tiers mapping based on vehicle count
const PRICING_TIERS = {
  starter: {
    price_id: "price_1SpZF3Jr9hwWIyJDzSYSMX2Q",
    product_id: "prod_Tn9YX12WF9t7zK",
    name: "Starter",
    min_vehicles: 1,
    max_vehicles: 1,
    price_per_vehicle: 69.95,
  },
  team: {
    price_id: "price_1SpZHDJr9hwWIyJDxMSXkAhy",
    product_id: "prod_Tn9a67OXZONmOb",
    name: "Team",
    min_vehicles: 2,
    max_vehicles: 5,
    price_per_vehicle: 59.95,
  },
  professional: {
    price_id: "price_1SpZHQJr9hwWIyJDOA0Qs7C4",
    product_id: "prod_Tn9alZvSQ16rtV",
    name: "Professional",
    min_vehicles: 6,
    max_vehicles: 10,
    price_per_vehicle: 49.95,
  },
  enterprise: {
    price_id: "price_1SpZHiJr9hwWIyJDCw42OV0C",
    product_id: "prod_Tn9aBOu6wvgSok",
    name: "Enterprise",
    min_vehicles: 11,
    max_vehicles: null,
    price_per_vehicle: 39.95,
  },
};

type PricingTier = {
  price_id: string;
  product_id: string;
  name: string;
  min_vehicles: number;
  max_vehicles: number | null;
  price_per_vehicle: number;
};

function getTierByVehicleCount(vehicleCount: number): PricingTier {
  if (vehicleCount <= 1) return PRICING_TIERS.starter;
  if (vehicleCount <= 5) return PRICING_TIERS.team;
  if (vehicleCount <= 10) return PRICING_TIERS.professional;
  return PRICING_TIERS.enterprise;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_ANON_KEY") ?? ""
  );

  try {
    logStep("Function started");

    const { vehicleCount, companyId } = await req.json();
    logStep("Request payload", { vehicleCount, companyId });

    if (!vehicleCount || !companyId) {
      throw new Error("Vehicle count and company ID are required");
    }

    const authHeader = req.headers.get("Authorization")!;
    const token = authHeader.replace("Bearer ", "");
    const { data } = await supabaseClient.auth.getUser(token);
    const user = data.user;
    if (!user?.email) throw new Error("User not authenticated or email not available");
    logStep("User authenticated", { userId: user.id, email: user.email });

    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) throw new Error("STRIPE_SECRET_KEY is not set");

    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });
    
    // Get the appropriate tier based on vehicle count
    const tier = getTierByVehicleCount(vehicleCount);
    logStep("Selected tier", { tierName: tier.name, priceId: tier.price_id });

    // Check if a Stripe customer record exists for this user
    const customers = await stripe.customers.list({ email: user.email, limit: 1 });
    let customerId;
    if (customers.data.length > 0) {
      customerId = customers.data[0].id;
      logStep("Found existing customer", { customerId });
    }

    // Calculate total price (price per vehicle * vehicle count)
    // We'll use the unit price and set quantity to vehicle count
    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      customer_email: customerId ? undefined : user.email,
      line_items: [
        {
          price: tier.price_id,
          quantity: vehicleCount,
        },
      ],
      mode: "subscription",
      success_url: `${req.headers.get("origin")}/manager?payment=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${req.headers.get("origin")}/manager?payment=canceled`,
      metadata: {
        company_id: companyId,
        vehicle_count: vehicleCount.toString(),
        tier_name: tier.name,
      },
      subscription_data: {
        metadata: {
          company_id: companyId,
          vehicle_count: vehicleCount.toString(),
        },
      },
    });

    logStep("Checkout session created", { sessionId: session.id, url: session.url });

    return new Response(JSON.stringify({ url: session.url }), {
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
