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

// Pricing tiers mapping based on vehicle count - Monthly prices (Production)
const PRICING_TIERS_MONTHLY = {
  starter: {
    price_id: "price_1Sv2W7JTaFwog6N1TkSzFoW8",
    product_id: "prod_Tso8ivbCXZTimr",
    name: "Starter",
    min_vehicles: 1,
    max_vehicles: 1,
    price_per_vehicle: 69.95,
  },
  team: {
    price_id: "price_1Sv2WaJTaFwog6N1LWeInKwB",
    product_id: "prod_Tso8mbwkMJr1Qv",
    name: "Team",
    min_vehicles: 2,
    max_vehicles: 5,
    price_per_vehicle: 59.95,
  },
  professional: {
    price_id: "price_1Sv2WgJTaFwog6N1qxX7uA9Z",
    product_id: "prod_Tso8lHZKC8JlUG",
    name: "Professional",
    min_vehicles: 6,
    max_vehicles: 10,
    price_per_vehicle: 49.95,
  },
  enterprise: {
    price_id: "price_1Sv2WhJTaFwog6N1PxqR2Dht",
    product_id: "prod_Tso8dsZo9jLtRA",
    name: "Enterprise",
    min_vehicles: 11,
    max_vehicles: null,
    price_per_vehicle: 39.95,
  },
};

// Pricing tiers mapping based on vehicle count - Yearly prices with monthly billing (10% discount) (Production)
// These prices bill monthly but with a 12-month commitment via cancel_at
const PRICING_TIERS_YEARLY = {
  starter: {
    price_id: "price_1Sv37KJTaFwog6N1kiHJDCkP", // €62.96/month (yearly rate)
    product_id: "prod_Tsok0UMma8tIOk",
    name: "Starter Yearly",
    min_vehicles: 1,
    max_vehicles: 1,
    price_per_vehicle: 62.96, // 69.95 * 0.90 (10% discount)
  },
  team: {
    price_id: "price_1Sv37LJTaFwog6N1Qf1Q8K7V", // €53.96/month (yearly rate)
    product_id: "prod_Tsokwiwkgm77ug",
    name: "Team Yearly",
    min_vehicles: 2,
    max_vehicles: 5,
    price_per_vehicle: 53.96, // 59.95 * 0.90 (10% discount)
  },
  professional: {
    price_id: "price_1Sv37NJTaFwog6N1oqaumBsj", // €44.96/month (yearly rate)
    product_id: "prod_TsokU6Sme4lk2P",
    name: "Professional Yearly",
    min_vehicles: 6,
    max_vehicles: 10,
    price_per_vehicle: 44.96, // 49.95 * 0.90 (10% discount)
  },
  enterprise: {
    price_id: "price_1Sv37OJTaFwog6N1PQewu13K", // €35.96/month (yearly rate)
    product_id: "prod_Tsok0CfQYAx82e",
    name: "Enterprise Yearly",
    min_vehicles: 11,
    max_vehicles: null,
    price_per_vehicle: 35.96, // 39.95 * 0.90 (10% discount)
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

function getTierByVehicleCount(vehicleCount: number, billingCycle: 'monthly' | 'yearly'): PricingTier {
  const tiers = billingCycle === 'yearly' ? PRICING_TIERS_YEARLY : PRICING_TIERS_MONTHLY;
  
  if (vehicleCount <= 1) return tiers.starter;
  if (vehicleCount <= 5) return tiers.team;
  if (vehicleCount <= 10) return tiers.professional;
  return tiers.enterprise;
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

    const { vehicleCount, companyId, billingCycle = 'monthly' } = await req.json();
    logStep("Request payload", { vehicleCount, companyId, billingCycle });

    if (!vehicleCount || !companyId) {
      throw new Error("Vehicle count and company ID are required");
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("No authorization header provided");
    }
    const token = authHeader.replace("Bearer ", "");
    const { data } = await supabaseClient.auth.getUser(token);
    const user = data.user;
    if (!user?.email) throw new Error("User not authenticated or email not available");
    logStep("User authenticated", { userId: user.id, email: user.email });

    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) throw new Error("STRIPE_SECRET_KEY is not set");

    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });
    
    // Get the appropriate tier based on vehicle count and billing cycle
    const tier = getTierByVehicleCount(vehicleCount, billingCycle as 'monthly' | 'yearly');
    logStep("Selected tier", { tierName: tier.name, priceId: tier.price_id, billingCycle });

    // Normalize email to lowercase for consistent Stripe lookups
    const normalizedEmail = user.email.toLowerCase();
    logStep("Normalized email for Stripe lookup", { original: user.email, normalized: normalizedEmail });
    
    // Check if a Stripe customer record exists for this user
    const customers = await stripe.customers.list({ email: normalizedEmail, limit: 1 });
    let customerId;
    if (customers.data.length > 0) {
      customerId = customers.data[0].id;
      logStep("Found existing customer", { customerId });
    }

    // Calculate cancel_at for yearly subscriptions (12 month commitment after trial)
    // For yearly billing: subscription runs for 12 months after the 7-day trial
    const isYearly = billingCycle === 'yearly';
    const trialDays = 7;
    
    // Create checkout session with the appropriate price and 7-day trial
    const sessionConfig: any = {
      customer: customerId,
      customer_email: customerId ? undefined : normalizedEmail,
      line_items: [
        {
          price: tier.price_id,
          quantity: vehicleCount,
        },
      ],
      mode: "subscription",
      payment_method_collection: 'always',
      success_url: `${req.headers.get("origin")}/manager?payment=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${req.headers.get("origin")}/manager?payment=canceled`,
      metadata: {
        company_id: companyId,
        vehicle_count: vehicleCount.toString(),
        tier_name: tier.name,
        billing_cycle: billingCycle,
      },
      subscription_data: {
        trial_period_days: trialDays,
        metadata: {
          company_id: companyId,
          vehicle_count: vehicleCount.toString(),
          billing_cycle: billingCycle,
        },
      },
    };

    // For yearly billing, add description to clarify 12-month commitment
    if (isYearly) {
      sessionConfig.subscription_data.description = "Jaarcontract - 12 maanden commitment met maandelijkse facturering";
    }

    const session = await stripe.checkout.sessions.create(sessionConfig);

    logStep("Checkout session created", { sessionId: session.id, url: session.url, billingCycle });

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
