import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const logStep = (step: string, details?: Record<string, unknown>) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[CUSTOMER-PORTAL] ${step}${detailsStr}`);
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) throw new Error("STRIPE_SECRET_KEY is not set");

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } }
    );

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("No authorization header provided");
    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabase.auth.getUser(token);
    if (userError) throw new Error(`Authentication error: ${userError.message}`);
    const user = userData.user;
    if (!user?.email) throw new Error("User not authenticated");

    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });
    const authEmail = user.email.toLowerCase();

    // Resolve company via user_roles (manager) — driver/admin path is not supported here
    const { data: role } = await supabase
      .from('user_roles')
      .select('company_id, role')
      .eq('user_id', user.id)
      .in('role', ['company_manager', 'platform_admin'])
      .maybeSingle();

    const companyId = role?.company_id ?? null;

    // 1) companies.stripe_customer_id
    let customerId: string | null = null;
    let lookupSource = 'none';

    if (companyId) {
      const { data: c } = await supabase
        .from('companies')
        .select('stripe_customer_id')
        .eq('id', companyId)
        .maybeSingle();
      if (c?.stripe_customer_id) {
        customerId = c.stripe_customer_id as string;
        lookupSource = 'companies.stripe_customer_id';
      }
    }

    // 2) company_billing_details.stripe_customer_id
    if (!customerId && companyId) {
      const { data: b } = await supabase
        .from('company_billing_details')
        .select('stripe_customer_id, billing_email')
        .eq('company_id', companyId)
        .maybeSingle();
      if (b?.stripe_customer_id) {
        customerId = b.stripe_customer_id as string;
        lookupSource = 'company_billing_details';
      } else if (b?.billing_email) {
        // 3) Stripe lookup by billing email
        const list = await stripe.customers.list({ email: (b.billing_email as string).toLowerCase(), limit: 1 });
        if (list.data.length > 0) {
          customerId = list.data[0].id;
          lookupSource = 'stripe.billing_email';
        }
      }
    }

    // 4) Stripe lookup by auth email
    if (!customerId) {
      const list = await stripe.customers.list({ email: authEmail, limit: 1 });
      if (list.data.length > 0) {
        customerId = list.data[0].id;
        lookupSource = 'stripe.auth_email';
      }
    }

    if (!customerId) {
      logStep("No Stripe customer found", { userId: user.id, companyId });
      return new Response(
        JSON.stringify({ error: "NO_STRIPE_CUSTOMER", code: "NO_STRIPE_CUSTOMER" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 404 }
      );
    }

    // Persist back to companies for future calls
    if (companyId) {
      await supabase
        .from('companies')
        .update({ stripe_customer_id: customerId, updated_at: new Date().toISOString() })
        .eq('id', companyId);
    }

    logStep("Found Stripe customer", { customerId, lookupSource });

    const origin = req.headers.get("origin") || "https://apextracker.be";
    const portalSession = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: `${origin}/manager?tab=subscription`,
    });

    return new Response(JSON.stringify({ url: portalSession.url }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logStep("ERROR", { message });
    return new Response(JSON.stringify({ error: message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
