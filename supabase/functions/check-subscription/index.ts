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
  console.log(`[CHECK-SUBSCRIPTION] ${step}${detailsStr}`);
};

// Product ID to tier name mapping
const PRODUCT_TO_TIER: Record<string, string> = {
  "prod_Tn9YX12WF9t7zK": "Starter",
  "prod_Tn9a67OXZONmOb": "Team",
  "prod_Tn9alZvSQ16rtV": "Professional",
  "prod_Tn9aBOu6wvgSok": "Enterprise",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } }
  );

  try {
    logStep("Function started");

    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) throw new Error("STRIPE_SECRET_KEY is not set");
    logStep("Stripe key verified");

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      logStep("No authorization header - returning 401");
      return new Response(JSON.stringify({ error: "No authorization header provided" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 401,
      });
    }
    logStep("Authorization header found");

    const token = authHeader.replace("Bearer ", "");
    logStep("Validating JWT token");
    
    // Use getClaims() instead of getUser() - it validates JWT signature without checking session on server
    // This prevents 401 errors when session is expired server-side but token is still cryptographically valid
    const { data: claimsData, error: claimsError } = await supabaseClient.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      logStep("JWT validation failed - returning 401", { error: claimsError?.message });
      return new Response(JSON.stringify({ error: `Authentication error: ${claimsError?.message || 'Invalid token'}` }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 401,
      });
    }
    
    const claims = claimsData.claims;
    const userId = claims.sub as string;
    const userEmail = claims.email as string;
    
    if (!userEmail) {
      logStep("No email in JWT claims - returning 401");
      return new Response(JSON.stringify({ error: "User email not available in token" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 401,
      });
    }
    logStep("JWT validated", { userId, email: userEmail });

    // Check if this is an internal company (free unlimited subscription)
    const { data: company } = await supabaseClient
      .from('companies')
      .select('is_internal')
      .eq('contact_email', userEmail)
      .single();

    if (company?.is_internal) {
      logStep("Internal company detected - returning unlimited subscription", { email: userEmail });
      return new Response(JSON.stringify({
        subscribed: true,
        tier_name: "Internal",
        vehicle_count: 999,
        subscription_end: null,
        subscription_id: null,
        product_id: null,
        is_internal: true,
        is_admin: false
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    // Check if user is a platform admin (they don't need subscriptions)
    const { data: adminRole } = await supabaseClient
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .eq('role', 'platform_admin')
      .maybeSingle();

    if (adminRole) {
      logStep("Platform admin detected - returning unlimited access", { email: userEmail });
      return new Response(JSON.stringify({
        subscribed: true,
        tier_name: "Admin",
        vehicle_count: null,
        subscription_end: null,
        subscription_id: null,
        product_id: null,
        is_internal: false,
        is_admin: true
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });
    const customers = await stripe.customers.list({ email: userEmail, limit: 1 });
    
    if (customers.data.length === 0) {
      logStep("No customer found, returning unsubscribed state");
      return new Response(JSON.stringify({ subscribed: false }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    const customerId = customers.data[0].id;
    logStep("Found Stripe customer", { customerId });

    // Fetch all subscriptions and filter for active or trialing
    const subscriptions = await stripe.subscriptions.list({
      customer: customerId,
      limit: 10,
    });
    
    // Find a valid subscription (active or trialing)
    const validSubscription = subscriptions.data.find(
      (sub: Stripe.Subscription) => sub.status === 'active' || sub.status === 'trialing'
    );
    
    const hasValidSub = !!validSubscription;
    let productId = null;
    let tierName = null;
    let subscriptionEnd = null;
    let vehicleCount = null;
    let subscriptionId = null;
    let isTrialing = false;
    let trialEnd = null;

    if (hasValidSub && validSubscription) {
      subscriptionId = validSubscription.id;
      subscriptionEnd = new Date(validSubscription.current_period_end * 1000).toISOString();
      isTrialing = validSubscription.status === 'trialing';
      
      if (validSubscription.trial_end) {
        trialEnd = new Date(validSubscription.trial_end * 1000).toISOString();
      }
      
      logStep("Valid subscription found", { 
        subscriptionId, 
        status: validSubscription.status,
        isTrialing,
        trialEnd,
        endDate: subscriptionEnd 
      });
      
      productId = validSubscription.items.data[0].price.product as string;
      tierName = PRODUCT_TO_TIER[productId] || "Unknown";
      vehicleCount = validSubscription.items.data[0].quantity || 1;
      
      logStep("Subscription details", { productId, tierName, vehicleCount });
    } else {
      logStep("No active or trialing subscription found");
    }

    return new Response(JSON.stringify({
      subscribed: hasValidSub,
      is_trialing: isTrialing,
      trial_end: trialEnd,
      product_id: productId,
      tier_name: tierName,
      vehicle_count: vehicleCount,
      subscription_id: subscriptionId,
      subscription_end: subscriptionEnd,
      is_internal: false,
      is_admin: false
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR in check-subscription", { message: errorMessage });
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
