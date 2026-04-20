import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[CREATE-CHECKOUT] ${step}${detailsStr}`);
};

// Pricing tiers mapping - Monthly prices (Production)
const PRICING_TIERS_MONTHLY = {
  starter: { price_id: "price_1Sv2W7JTaFwog6N1TkSzFoW8", product_id: "prod_Tso8ivbCXZTimr", name: "Starter", min_vehicles: 1, max_vehicles: 1, price_per_vehicle: 69.95 },
  team: { price_id: "price_1Sv2WaJTaFwog6N1LWeInKwB", product_id: "prod_Tso8mbwkMJr1Qv", name: "Team", min_vehicles: 2, max_vehicles: 5, price_per_vehicle: 59.95 },
  professional: { price_id: "price_1Sv2WgJTaFwog6N1qxX7uA9Z", product_id: "prod_Tso8lHZKC8JlUG", name: "Professional", min_vehicles: 6, max_vehicles: 10, price_per_vehicle: 49.95 },
  enterprise: { price_id: "price_1Sv2WhJTaFwog6N1PxqR2Dht", product_id: "prod_Tso8dsZo9jLtRA", name: "Enterprise", min_vehicles: 11, max_vehicles: null, price_per_vehicle: 39.95 },
};

// Yearly prices (10% discount, monthly billing with 12-month commitment)
const PRICING_TIERS_YEARLY = {
  starter: { price_id: "price_1Sv37KJTaFwog6N1kiHJDCkP", product_id: "prod_Tsok0UMma8tIOk", name: "Starter Yearly", min_vehicles: 1, max_vehicles: 1, price_per_vehicle: 62.96 },
  team: { price_id: "price_1Sv37LJTaFwog6N1Qf1Q8K7V", product_id: "prod_Tsokwiwkgm77ug", name: "Team Yearly", min_vehicles: 2, max_vehicles: 5, price_per_vehicle: 53.96 },
  professional: { price_id: "price_1Sv37NJTaFwog6N1oqaumBsj", product_id: "prod_TsokU6Sme4lk2P", name: "Professional Yearly", min_vehicles: 6, max_vehicles: 10, price_per_vehicle: 44.96 },
  enterprise: { price_id: "price_1Sv37OJTaFwog6N1PQewu13K", product_id: "prod_Tsok0CfQYAx82e", name: "Enterprise Yearly", min_vehicles: 11, max_vehicles: null, price_per_vehicle: 35.96 },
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

  // Admin client to bypass RLS for company data lookup
  const supabaseAdmin = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );

  try {
    logStep("Function started");

    const { vehicleCount, companyId, billingCycle = 'monthly' } = await req.json();
    logStep("Request payload", { vehicleCount, companyId, billingCycle });

    if (!vehicleCount || !companyId) {
      throw new Error("Vehicle count and company ID are required");
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("No authorization header provided");
    const token = authHeader.replace("Bearer ", "");
    const { data } = await supabaseClient.auth.getUser(token);
    const user = data.user;
    if (!user?.email) throw new Error("User not authenticated or email not available");
    logStep("User authenticated", { userId: user.id, email: user.email });

    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) throw new Error("STRIPE_SECRET_KEY is not set");
    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });

    const tier = getTierByVehicleCount(vehicleCount, billingCycle as 'monthly' | 'yearly');
    // Enforce minimum vehicles per tier so customers can't pay less by under-reporting fleet size
    const billedQuantity = Math.max(vehicleCount, tier.min_vehicles);
    logStep("Selected tier", { tierName: tier.name, priceId: tier.price_id, billingCycle, requestedQty: vehicleCount, billedQty: billedQuantity });

    const normalizedEmail = user.email.toLowerCase();

    // Fetch company data (name + btw_number) from database
    const { data: companyData, error: companyError } = await supabaseAdmin
      .from('companies')
      .select('name, btw_number')
      .eq('id', companyId)
      .single();

    if (companyError) {
      logStep("Warning: could not fetch company data", { error: companyError.message });
    }
    logStep("Company data fetched", { name: companyData?.name, hasBtw: !!companyData?.btw_number });

    // Validate Belgian VAT format: BE + 10 digits, first digit 0 or 1
    // Stripe rejects malformed VATs and would fail the entire checkout
    const rawBtw = companyData?.btw_number?.replace(/[\s.\-]/g, '').toUpperCase() ?? '';
    const validBtw = /^BE[01]\d{9}$/.test(rawBtw) ? rawBtw : null;
    if (companyData?.btw_number && !validBtw) {
      logStep("Skipping invalid BTW format", { btw: companyData.btw_number });
    }

    // Find or create Stripe customer with company details and tax ID
    const customers = await stripe.customers.list({ email: normalizedEmail, limit: 1 });
    let customerId: string;

    if (customers.data.length > 0) {
      customerId = customers.data[0].id;
      logStep("Found existing customer", { customerId });

      // Update customer name if we have company data
      if (companyData?.name) {
        await stripe.customers.update(customerId, { name: companyData.name });
        logStep("Updated customer name");
      }

      // Add tax ID if btw_number exists and not already on customer
      if (validBtw) {
        try {
          const taxIds = await stripe.customers.listTaxIds(customerId);
          const hasVat = taxIds.data.some((t: any) => t.value === validBtw);
          if (!hasVat) {
            await stripe.customers.createTaxId(customerId, {
              type: 'eu_vat',
              value: validBtw,
            });
            logStep("Added VAT tax ID to existing customer");
          } else {
            logStep("Customer already has matching VAT tax ID");
          }
        } catch (taxError: any) {
          logStep("Warning: could not add tax ID", { error: taxError.message });
        }
      }
    } else {
      // Create new Stripe customer with company name and tax ID
      const createParams: any = {
        email: normalizedEmail,
        name: companyData?.name || undefined,
        metadata: { company_id: companyId },
      };
      if (validBtw) {
        createParams.tax_id_data = [{ type: 'eu_vat', value: validBtw }];
      }
      try {
        const newCustomer = await stripe.customers.create(createParams);
        customerId = newCustomer.id;
        logStep("Created new customer", { customerId, hasBtw: !!validBtw });
      } catch (createErr: any) {
        // If tax ID is rejected by Stripe, retry without it so checkout still works
        logStep("Customer create failed, retrying without tax ID", { error: createErr.message });
        delete createParams.tax_id_data;
        const newCustomer = await stripe.customers.create(createParams);
        customerId = newCustomer.id;
      }
    }

    const isYearly = billingCycle === 'yearly';
    const trialDays = 7;

    const sessionConfig: any = {
      customer: customerId,
      line_items: [{ price: tier.price_id, quantity: billedQuantity }],
      mode: "subscription",
      payment_method_collection: 'always',
      success_url: `${req.headers.get("origin")}/manager?payment=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${req.headers.get("origin")}/manager?payment=canceled`,
      metadata: {
        company_id: companyId,
        vehicle_count: vehicleCount.toString(),
        billed_quantity: billedQuantity.toString(),
        tier_name: tier.name,
        tier_min_vehicles: tier.min_vehicles.toString(),
        billing_cycle: billingCycle,
      },
      subscription_data: {
        trial_period_days: trialDays,
        metadata: {
          company_id: companyId,
          vehicle_count: vehicleCount.toString(),
          billed_quantity: billedQuantity.toString(),
          billing_cycle: billingCycle,
        },
      },
    };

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
