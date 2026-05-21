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

    // Block double-booking when an admin-granted manual subscription is already active
    try {
      const { data: effective } = await supabaseAdmin.rpc('get_effective_subscription', { p_company_id: companyId });
      if (effective && (effective as { source?: string; status?: string }).source === 'manual'
          && (effective as { status?: string }).status === 'active') {
        logStep("Manual subscription active - blocking checkout", { companyId });
        return new Response(
          JSON.stringify({
            error: "MANUAL_SUBSCRIPTION_ACTIVE",
            code: "MANUAL_SUBSCRIPTION_ACTIVE",
            message: "An admin-granted subscription is already active for this company.",
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 409 },
        );
      }
    } catch (e) {
      logStep("get_effective_subscription failed (continuing)", { error: String(e) });
    }


    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) throw new Error("STRIPE_SECRET_KEY is not set");
    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });

    const tier = getTierByVehicleCount(vehicleCount);
    const isYearly = billingCycle === 'yearly';
    const priceId = isYearly ? tier.stripeYearlyPriceId : tier.stripeMonthlyPriceId;
    // Enforce minimum vehicles per tier so customers can't pay less by under-reporting fleet size
    const billedQuantity = Math.max(vehicleCount, tier.minVehicles);
    logStep("Selected tier", { tierName: tier.name, priceId, billingCycle, requestedQty: vehicleCount, billedQty: billedQuantity });

    const normalizedEmailAuth = user.email.toLowerCase();

    // REQUIRE billing details before any Stripe call (incl. trial)
    const { data: billing, error: billingErr } = await supabaseAdmin
      .from('company_billing_details')
      .select('*')
      .eq('company_id', companyId)
      .maybeSingle();

    if (billingErr) {
      logStep("Billing fetch error", { error: billingErr.message });
    }

    const requiredFieldsOk = !!(
      billing &&
      billing.company_name &&
      billing.address_line1 &&
      billing.postal_code &&
      billing.city &&
      billing.country &&
      billing.billing_email &&
      billing.contact_name
    );

    if (!requiredFieldsOk) {
      logStep("Billing details missing or incomplete", { companyId });
      return new Response(
        JSON.stringify({ error: "BILLING_DETAILS_REQUIRED", code: "BILLING_DETAILS_REQUIRED" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 }
      );
    }

    const tier = getTierByVehicleCount(vehicleCount);
    const isYearly = billingCycle === 'yearly';
    const priceId = isYearly ? tier.stripeYearlyPriceId : tier.stripeMonthlyPriceId;
    const billedQuantity = Math.max(vehicleCount, tier.minVehicles);
    logStep("Selected tier", { tierName: tier.name, billingCycle });

    const billingEmailNormalized = (billing.billing_email as string).toLowerCase();

    const rawBtw = (billing.vat_number ?? '').replace(/[\s.\-]/g, '').toUpperCase();
    const validBtw = /^[A-Z]{2}[A-Z0-9]{2,12}$/.test(rawBtw)
      ? (rawBtw.startsWith('BE') ? (/^BE[01]\d{9}$/.test(rawBtw) ? rawBtw : null) : rawBtw)
      : null;

    const stripeAddress = {
      line1: billing.address_line1 as string,
      line2: (billing.address_line2 as string | null) || undefined,
      postal_code: billing.postal_code as string,
      city: billing.city as string,
      country: (billing.country as string) || 'BE',
    };

    const customerMetadata: Record<string, string> = {
      company_id: companyId,
      tenant_id: companyId,
      company_name: billing.company_name as string,
      contact_name: billing.contact_name as string,
      peppol_id: (billing.peppol_id as string | null) ?? '',
    };

    // Prefer existing stripe_customer_id, then auth email, then billing email
    let customerId: string | null = (billing.stripe_customer_id as string | null) ?? null;

    if (!customerId) {
      const lookup = await stripe.customers.list({ email: billingEmailNormalized, limit: 1 });
      if (lookup.data.length > 0) customerId = lookup.data[0].id;
      else {
        const lookup2 = await stripe.customers.list({ email: normalizedEmailAuth, limit: 1 });
        if (lookup2.data.length > 0) customerId = lookup2.data[0].id;
      }
    }

    if (customerId) {
      logStep("Updating existing customer");
      await stripe.customers.update(customerId, {
        email: billingEmailNormalized,
        name: billing.company_name as string,
        address: stripeAddress,
        metadata: customerMetadata,
      });

      if (validBtw) {
        try {
          const taxIds = await stripe.customers.listTaxIds(customerId);
          const hasVat = taxIds.data.some((t: any) => t.value === validBtw);
          if (!hasVat) {
            await stripe.customers.createTaxId(customerId, { type: 'eu_vat', value: validBtw });
          }
        } catch (taxError: any) {
          logStep("Warning: tax id update failed", { error: taxError.message });
        }
      }
    } else {
      const createParams: any = {
        email: billingEmailNormalized,
        name: billing.company_name as string,
        address: stripeAddress,
        metadata: customerMetadata,
      };
      if (validBtw) createParams.tax_id_data = [{ type: 'eu_vat', value: validBtw }];
      try {
        const newCustomer = await stripe.customers.create(createParams);
        customerId = newCustomer.id;
      } catch (createErr: any) {
        logStep("Customer create failed, retry without tax id", { error: createErr.message });
        delete createParams.tax_id_data;
        const newCustomer = await stripe.customers.create(createParams);
        customerId = newCustomer.id;
      }
      logStep("Created new customer");
    }

    // Persist Stripe customer id back to billing record (best effort)
    try {
      await supabaseAdmin
        .from('company_billing_details')
        .update({ stripe_customer_id: customerId, synced_to_stripe_at: new Date().toISOString() })
        .eq('company_id', companyId);
    } catch (syncErr: any) {
      logStep("Warning: could not persist stripe_customer_id", { error: syncErr.message });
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
          contact_name: billing.contact_name as string,
          peppol_id: (billing.peppol_id as string | null) ?? '',
        },
      },
    };

    if (isYearly) {
      sessionConfig.subscription_data.description = "Jaarcontract - 12 maanden commitment";
    }

    const session = await stripe.checkout.sessions.create(sessionConfig);
    logStep("Checkout session created", { sessionId: session.id });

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
