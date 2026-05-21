import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[CHECK-SUBSCRIPTION] ${step}${detailsStr}`);
};

const PRODUCT_TO_TIER: Record<string, string> = {
  // Monthly products
  "prod_Tso8ivbCXZTimr": "Starter",
  "prod_Tso8mbwkMJr1Qv": "Team",
  "prod_Tso8lHZKC8JlUG": "Professional",
  "prod_Tso8dsZo9jLtRA": "Enterprise",
  // Yearly products
  "prod_Tsok0UMma8tIOk": "Starter",
  "prod_Tsokwiwkgm77ug": "Team",
  "prod_TsokU6Sme4lk2P": "Professional",
  "prod_Tsok0CfQYAx82e": "Enterprise",
  // Legacy products (backwards compatibility)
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

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "No authorization header provided" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 401,
      });
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await supabaseClient.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: `Authentication error: ${claimsError?.message || 'Invalid token'}` }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 401,
      });
    }

    const claims = claimsData.claims;
    const userId = claims.sub as string;
    const userEmail = claims.email as string;

    if (!userEmail) {
      return new Response(JSON.stringify({ error: "User email not available in token" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 401,
      });
    }
    logStep("JWT validated", { userId, email: userEmail });

    // Parse optional body for admin company_id override
    let overrideCompanyId: string | null = null;
    try {
      const body = await req.json();
      if (body?.company_id) {
        overrideCompanyId = body.company_id;
      }
    } catch {
      // No body or invalid JSON - that's fine
    }

    // If a company_id was passed, only honor it for platform admins.
    // Non-admins fall through to their own normal lookup (don't 403 them).
    if (overrideCompanyId) {
      const { data: adminRole } = await supabaseClient
        .from('user_roles')
        .select('role')
        .eq('user_id', userId)
        .eq('role', 'platform_admin')
        .maybeSingle();

      if (!adminRole) {
        logStep("Non-admin passed company_id, ignoring override and using own context", { userId });
        overrideCompanyId = null;
      } else {
        logStep("Admin override - checking subscription for company", { companyId: overrideCompanyId });

        const { data: company } = await supabaseClient
          .from('companies')
          .select('contact_email, is_internal')
          .eq('id', overrideCompanyId)
          .single();

        if (!company) {
          return new Response(JSON.stringify({ error: "Company not found" }), {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
            status: 404,
          });
        }

        // Resolver-first: manual / internal grants short-circuit Stripe lookup
        const effective = await resolveEffective(supabaseClient, overrideCompanyId);
        if (effective && (effective.source === 'manual' || effective.source === 'internal')) {
          return jsonResponse(effectiveToResponse(effective, false), 200, corsHeaders);
        }

        const { data: managerRole } = await supabaseClient
          .from('user_roles')
          .select('user_id')
          .eq('company_id', overrideCompanyId)
          .eq('role', 'company_manager')
          .maybeSingle();

        let managerAuthEmail: string | null = null;
        if (managerRole?.user_id) {
          const { data: authUser } = await supabaseClient.auth.admin.getUserById(managerRole.user_id);
          managerAuthEmail = authUser?.user?.email || null;
        }

        const lookupEmail = managerAuthEmail || company.contact_email;
        logStep("Admin override - using email for Stripe lookup", { lookupEmail });

        return await checkSubscriptionForEmail(lookupEmail, !!company.is_internal, false, stripeKey, corsHeaders, effective);
      }

    }

    // Normal flow: lookup ALL roles via user_roles table (user can have multiple)
    const { data: userRoles } = await supabaseClient
      .from('user_roles')
      .select('role, company_id')
      .eq('user_id', userId);

    if (userRoles && userRoles.length > 1) {
      logStep("WARNING: User has multiple roles", { userId, count: userRoles.length, roles: userRoles.map(r => r.role) });
    }

    // Pick highest-priority role for subscription check
    const rolePriority = ['platform_admin', 'company_manager', 'driver', 'sales'];
    const userRole = (userRoles ?? [])
      .slice()
      .sort((a, b) => {
        const ai = rolePriority.indexOf(a.role);
        const bi = rolePriority.indexOf(b.role);
        return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
      })[0];

    logStep("User role lookup", { role: userRole?.role, companyId: userRole?.company_id, totalRoles: userRoles?.length ?? 0 });

    // Platform admin
    if (userRole?.role === 'platform_admin') {
      logStep("Platform admin detected", { email: userEmail });
      return jsonResponse({
        subscribed: true,
        source: 'internal',
        status: 'active',
        tier_name: "Admin",
        vehicle_count: null,
        subscription_end: null,
        ends_at: null,
        cancel_at_period_end: false,
        subscription_id: null,
        product_id: null,
        is_internal: false,
        is_admin: true,
        conflict: false,
      }, 200, corsHeaders);
    }

    // Company manager - resolver first, then fall back to Stripe lookup
    if (userRole?.role === 'company_manager' && userRole.company_id) {
      const effective = await resolveEffective(supabaseClient, userRole.company_id);
      if (effective && (effective.source === 'manual' || effective.source === 'internal')) {
        logStep("Effective subscription resolved (non-stripe)", { source: effective.source, status: effective.status });
        return jsonResponse(effectiveToResponse(effective, false), 200, corsHeaders);
      }

      // Use auth email for Stripe lookup (matches create-checkout flow)
      logStep("Company manager - checking Stripe", { email: userEmail, companyId: userRole.company_id });
      return await checkSubscriptionForEmail(userEmail, false, false, stripeKey, corsHeaders, effective);
    }


    // Driver or other role - no subscription needed
    logStep("No subscription role found", { role: userRole?.role });
    return new Response(JSON.stringify({ subscribed: false }), {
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

interface EffectiveSubscription {
  subscribed: boolean;
  source: 'stripe' | 'manual' | 'internal' | 'none';
  status: string | null;
  tier_name: string | null;
  vehicle_count: number | null;
  ends_at: string | null;
  cancel_at_period_end: boolean;
  granted_by: string | null;
  reason: string | null;
  conflict: boolean;
}

async function resolveEffective(
  client: ReturnType<typeof createClient>,
  companyId: string,
): Promise<EffectiveSubscription | null> {
  try {
    const { data, error } = await client.rpc('get_effective_subscription', { p_company_id: companyId });
    if (error) {
      logStep("resolveEffective error", { message: error.message });
      return null;
    }
    return data as EffectiveSubscription;
  } catch (e) {
    logStep("resolveEffective threw", { message: String(e) });
    return null;
  }
}

function effectiveToResponse(eff: EffectiveSubscription, isAdmin: boolean): Record<string, unknown> {
  return {
    subscribed: eff.subscribed,
    source: eff.source,
    status: eff.status,
    subscription_status: eff.status,
    is_trialing: eff.status === 'trialing',
    trial_end: null,
    tier_name: eff.tier_name,
    vehicle_count: eff.vehicle_count,
    subscription_end: eff.ends_at,
    ends_at: eff.ends_at,
    cancel_at_period_end: eff.cancel_at_period_end,
    subscription_id: null,
    product_id: null,
    is_internal: eff.source === 'internal',
    is_admin: isAdmin,
    granted_by: eff.granted_by,
    reason: eff.reason,
    conflict: eff.conflict,
  };
}

function jsonResponse(body: unknown, status: number, corsHeaders: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
    status,
  });
}

async function checkSubscriptionForEmail(
  email: string,
  isInternal: boolean,
  isAdmin: boolean,
  stripeKey: string,
  corsHeaders: Record<string, string>,
  effective?: EffectiveSubscription | null,
): Promise<Response> {
  if (isInternal) {
    return jsonResponse({
      subscribed: true,
      source: 'internal',
      status: 'active',
      tier_name: "Internal",
      vehicle_count: 999,
      subscription_end: null,
      ends_at: null,
      cancel_at_period_end: false,
      subscription_id: null,
      product_id: null,
      is_internal: true,
      is_admin: false,
      conflict: false,
    }, 200, corsHeaders);
  }

  const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });
  const normalizedEmail = email.toLowerCase();
  logStep("Stripe customer lookup", { originalEmail: email, normalizedEmail });
  const customers = await stripe.customers.list({ email: normalizedEmail, limit: 1 });

  if (customers.data.length === 0) {
    logStep("No customer found", { email });
    // No Stripe → if we have an expired manual record, surface it; otherwise none
    if (effective && effective.source === 'manual') {
      return jsonResponse(effectiveToResponse(effective, isAdmin), 200, corsHeaders);
    }
    return jsonResponse({
      subscribed: false,
      source: 'none',
      status: null,
      tier_name: null,
      vehicle_count: null,
      subscription_end: null,
      ends_at: null,
      cancel_at_period_end: false,
      is_internal: false,
      is_admin: isAdmin,
      conflict: false,
    }, 200, corsHeaders);
  }

  const customerId = customers.data[0].id;
  const subscriptions = await stripe.subscriptions.list({ customer: customerId, limit: 10 });
  const statusPriority = ['active', 'trialing', 'past_due'];
  const validSubscription = [...subscriptions.data]
    .filter((sub: Stripe.Subscription) => statusPriority.includes(sub.status))
    .sort((a, b) => statusPriority.indexOf(a.status) - statusPriority.indexOf(b.status))[0];

  let productId = null;
  let tierName = null;
  let subscriptionEnd = null;
  let vehicleCount = null;
  let subscriptionId = null;
  let isTrialing = false;
  let trialEnd = null;
  let subscriptionStatus: string | null = null;
  let cancelAtPeriodEnd = false;

  if (validSubscription) {
    subscriptionId = validSubscription.id;
    subscriptionStatus = validSubscription.status;
    cancelAtPeriodEnd = Boolean((validSubscription as { cancel_at_period_end?: boolean }).cancel_at_period_end);
    if (validSubscription.current_period_end) {
      try {
        subscriptionEnd = new Date(validSubscription.current_period_end * 1000).toISOString();
      } catch { /* invalid date */ }
    }
    isTrialing = validSubscription.status === 'trialing';
    if (validSubscription.trial_end) {
      try {
        trialEnd = new Date(validSubscription.trial_end * 1000).toISOString();
      } catch { /* invalid date */ }
    }
    productId = validSubscription.items.data[0].price.product as string;
    tierName = PRODUCT_TO_TIER[productId] || "Unknown";
    vehicleCount = validSubscription.items.data[0].quantity || 1;
    logStep("Subscription found", { subscriptionId, tierName, vehicleCount, isTrialing });
  } else {
    logStep("No active subscription", { email });
  }

  const source: 'stripe' | 'none' = validSubscription ? 'stripe' : 'none';

  return jsonResponse({
    subscribed: !!validSubscription,
    source,
    status: subscriptionStatus,
    subscription_status: subscriptionStatus,
    is_trialing: isTrialing,
    trial_end: trialEnd,
    product_id: productId,
    tier_name: tierName,
    vehicle_count: vehicleCount,
    subscription_id: subscriptionId,
    subscription_end: subscriptionEnd,
    ends_at: subscriptionEnd,
    cancel_at_period_end: cancelAtPeriodEnd,
    is_internal: isInternal,
    is_admin: isAdmin,
    conflict: false,
  }, 200, corsHeaders);
}

