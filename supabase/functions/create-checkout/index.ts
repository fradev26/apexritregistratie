import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { getTierByVehicleCount, PRICING_TIERS } from "../_shared/pricing.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[CREATE-CHECKOUT] ${step}${detailsStr}`);
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_ANON_KEY") ?? ""
  );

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

    const tier = getTierByVehicleCount(vehicleCount);
    const isYearly = billingCycle === 'yearly';
    const priceId = isYearly ? tier.stripeYearlyPriceId : tier.stripeMonthlyPriceId;
    // Enforce minimum vehicles per tier so customers can't pay less by under-reporting fleet size
    const billedQuantity = Math.max(vehicleCount, tier.minVehicles);
    logStep("Selected tier", { tierName: tier.name, priceId, billingCycle, requestedQty: vehicleCount, billedQty: billedQuantity });

    const normalizedEmail = user.email.toLowerCase();

    const { data: companyData, error: companyError } = await supabaseAdmin
      .from('companies')
      .select('name, btw_number')
      .eq('id', companyId)
      .single();

    if (companyError) {
      logStep("Warning: could not fetch company data", { error: companyError.message });
    }
    logStep("Company data fetched", { name: companyData?.name, hasBtw: !!companyData?.btw_number });

    const rawBtw = companyData?.btw_number?.replace(/[\s.\-]/g, '').toUpperCase() ?? '';
    const validBtw = /^BE[01]\d{9}$/.test(rawBtw) ? rawBtw : null;
    if (companyData?.btw_number && !validBtw) {
      logStep("Skipping invalid BTW format", { btw: companyData.btw_number });
    }

    const customers = await stripe.customers.list({ email: normalizedEmail, limit: 1 });
    let customerId: string;

    if (customers.data.length > 0) {
      customerId = customers.data[0].id;
      logStep("Found existing customer", { customerId });

      if (companyData?.name) {
        await stripe.customers.update(customerId, { name: companyData.name });
        logStep("Updated customer name");
      }

      if (validBtw) {
        try {
          const taxIds = await stripe.customers.listTaxIds(customerId);
          const hasVat = taxIds.data.some((t: any) => t.value === validBtw);
          if (!hasVat) {
            await stripe.customers.createTaxId(customerId, { type: 'eu_vat', value: validBtw });
            logStep("Added VAT tax ID to existing customer");
          }
        } catch (taxError: any) {
          logStep("Warning: could not add tax ID", { error: taxError.message });
        }
      }
    } else {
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
        logStep("Customer create failed, retrying without tax ID", { error: createErr.message });
        delete createParams.tax_id_data;
        const newCustomer = await stripe.customers.create(createParams);
        customerId = newCustomer.id;
      }
    }

    const trialDays = 7;

    const sessionConfig: any = {
      customer: customerId,
      line_items: [{ price: priceId, quantity: billedQuantity }],
      mode: "subscription",
      payment_method_collection: 'always',
      success_url: `${req.headers.get("origin")}/manager?payment=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${req.headers.get("origin")}/manager?payment=canceled`,
      metadata: {
        company_id: companyId,
        vehicle_count: vehicleCount.toString(),
        billed_quantity: billedQuantity.toString(),
        tier_name: tier.name,
        tier_min_vehicles: tier.minVehicles.toString(),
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
      sessionConfig.subscription_data.description = "Jaarcontract - 12 maanden commitment";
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

// Re-export for backwards compat (unused externally but keeps eslint happy)
export { PRICING_TIERS };
