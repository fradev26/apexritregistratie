import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const UserSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("existing"), userId: z.string().uuid() }),
  z.object({ mode: z.literal("new"), email: z.string().email(), name: z.string().min(1), phone: z.string().optional().nullable() }),
]);

const CompanySchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("existing"), companyId: z.string().uuid() }),
  z.object({ mode: z.literal("new") }),
]);

const Schema = z.object({
  user: UserSchema,
  company: CompanySchema,
  details: z.object({
    name: z.string().min(1),
    kboNumber: z.string().min(1),
    btwNumber: z.string().optional().nullable(),
    contactEmail: z.string().email(),
    contactPhone: z.string().optional().nullable(),
    exploitatievergunningNummer: z.string().optional().nullable(),
  }),
  billing: z.object({
    companyName: z.string().min(1),
    contactName: z.string().min(1),
    billingEmail: z.string().email(),
    addressLine1: z.string().min(1),
    addressLine2: z.string().optional().nullable(),
    postalCode: z.string().min(1),
    city: z.string().min(1),
    country: z.string().default("BE"),
    vatNumber: z.string().optional().nullable(),
    peppolId: z.string().optional().nullable(),
  }),
  subscription: z.discriminatedUnion("kind", [
    z.object({
      kind: z.literal("manual"),
      planId: z.string().uuid(),
      vehicleCount: z.number().int().min(1),
      startsAt: z.string().optional().nullable(),
      endsAt: z.string().optional().nullable(),
      reason: z.string().optional().nullable(),
      replaceExisting: z.boolean().optional().default(false),
    }),
    z.object({
      kind: z.literal("stripe"),
      vehicleCount: z.number().int().min(1),
      billingCycle: z.enum(["monthly", "yearly"]).default("monthly"),
    }),
  ]),
  sendEmail: z.boolean().optional().default(true),
});

function err(code: string, status = 400, extra: Record<string, unknown> = {}) {
  return new Response(JSON.stringify({ error: code, ...extra }), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const siteUrl = "https://apextracker.be";

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return err("unauthorized", 401);

  const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });
  const { data: userData } = await userClient.auth.getUser();
  if (!userData.user) return err("unauthorized", 401);

  const admin = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: roleRows } = await admin.from("user_roles").select("role").eq("user_id", userData.user.id);
  if (!roleRows?.some((r: { role: string }) => r.role === "platform_admin")) return err("forbidden", 403);

  const parsed = Schema.safeParse(await req.json());
  if (!parsed.success) return err("invalid_input", 400, { details: parsed.error.flatten() });
  const { user, company, details, billing, subscription, sendEmail } = parsed.data;

  // Track resources we create so we can roll back on failure
  const createdUserId: { v: string | null } = { v: null };
  const createdCompanyId: { v: string | null } = { v: null };

  async function rollback(stage: string, message: string) {
    try {
      if (createdCompanyId.v) await admin.from("companies").delete().eq("id", createdCompanyId.v);
    } catch (e) { console.error("rollback company failed", e); }
    try {
      if (createdUserId.v) await admin.auth.admin.deleteUser(createdUserId.v);
    } catch (e) { console.error("rollback user failed", e); }
    return err("rollback", 500, { stage, message });
  }

  try {
    // ---- 1. User
    let userId: string;
    let userEmail: string;
    let userName: string;

    if (user.mode === "existing") {
      const { data: existing, error } = await admin.auth.admin.getUserById(user.userId);
      if (error || !existing.user) return err("user_not_found", 404);
      userId = existing.user.id;
      userEmail = existing.user.email!;
      userName = (existing.user.user_metadata?.name as string) || userEmail;
    } else {
      const { data: list } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
      if (list?.users.some((u) => u.email?.toLowerCase() === user.email.toLowerCase())) {
        return err("email_exists", 409);
      }
      const { data: created, error } = await admin.auth.admin.createUser({
        email: user.email,
        email_confirm: false,
        user_metadata: { name: user.name, phone: user.phone ?? null },
      });
      if (error || !created.user) return err("user_create_failed", 500, { detail: error?.message });
      userId = created.user.id;
      createdUserId.v = userId;
      userEmail = user.email;
      userName = user.name;
    }

    // ---- 2. Company
    let companyId: string;
    if (company.mode === "existing") {
      const { data: c, error } = await admin.from("companies").select("id").eq("id", company.companyId).maybeSingle();
      if (error || !c) return err("company_not_found", 404);
      companyId = c.id;
      // Update with details
      const { error: updErr } = await admin.from("companies").update({
        name: details.name,
        kbo_number: details.kboNumber,
        btw_number: details.btwNumber || null,
        contact_email: details.contactEmail,
        contact_phone: details.contactPhone || null,
        exploitatievergunning_nummer: details.exploitatievergunningNummer || null,
      }).eq("id", companyId);
      if (updErr) return rollback("company_update", updErr.message);
    } else {
      const { data: created, error } = await admin.from("companies").insert({
        name: details.name,
        kbo_number: details.kboNumber,
        btw_number: details.btwNumber || null,
        contact_email: details.contactEmail,
        contact_phone: details.contactPhone || null,
        exploitatievergunning_nummer: details.exploitatievergunningNummer || null,
        status: "active",
        admin_verification_status: "verified",
      }).select("id").single();
      if (error || !created) return rollback("company_create", error?.message || "no_company");
      companyId = created.id;
      createdCompanyId.v = companyId;
    }

    // ---- 2b. Link user as company_manager
    const { error: roleErr } = await admin.from("user_roles").upsert({
      user_id: userId,
      role: "company_manager",
      company_id: companyId,
    }, { onConflict: "user_id,role" });
    if (roleErr) return rollback("user_role", roleErr.message);

    // ---- 3. Billing details upsert
    const { error: billErr } = await admin.from("company_billing_details").upsert({
      company_id: companyId,
      company_name: billing.companyName,
      contact_name: billing.contactName,
      billing_email: billing.billingEmail,
      address_line1: billing.addressLine1,
      address_line2: billing.addressLine2 || null,
      postal_code: billing.postalCode,
      city: billing.city,
      country: billing.country || "BE",
      vat_number: billing.vatNumber || null,
      peppol_id: billing.peppolId || null,
    }, { onConflict: "company_id" });
    if (billErr) return rollback("billing", billErr.message);

    // ---- 4. Subscription
    let subscriptionInfo: Record<string, unknown> = {};
    let checkoutUrl: string | null = null;

    if (subscription.kind === "manual") {
      const { data: grantData, error: grantErr } = await admin.rpc("admin_grant_manual_subscription", {
        _company_id: companyId,
        _user_id: userId,
        _plan_id: subscription.planId,
        _vehicle_count: subscription.vehicleCount,
        _starts_at: subscription.startsAt ?? null,
        _ends_at: subscription.endsAt ?? null,
        _reason: subscription.reason ?? null,
        _replace_existing: subscription.replaceExisting ?? false,
        _admin_id: userData.user.id,
      });
      if (grantErr) {
        const msg = grantErr.message || "";
        if (msg.includes("stripe_active")) return err("stripe_active", 409);
        if (msg.includes("manual_active")) return err("manual_active", 409);
        if (msg.includes("plan_inactive")) return err("plan_inactive", 400);
        return rollback("manual_grant", msg);
      }
      subscriptionInfo = { kind: "manual", ...(grantData as Record<string, unknown>) };
    } else {
      // Stripe checkout session — admin generates URL for the customer
      const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
      if (!stripeKey) return rollback("stripe_config", "STRIPE_SECRET_KEY missing");
      const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });

      // Conflict check
      try {
        const { data: effective } = await admin.rpc("get_effective_subscription", { p_company_id: companyId });
        const eff = effective as { source?: string; status?: string } | null;
        if (eff?.source === "manual" && eff.status === "active") {
          return err("manual_active", 409);
        }
      } catch (_) { /* ignore */ }

      // Look up or create customer
      let customerId: string | null = null;
      const lookup = await stripe.customers.list({ email: billing.billingEmail.toLowerCase(), limit: 1 });
      if (lookup.data.length > 0) customerId = lookup.data[0].id;
      if (!customerId) {
        const created = await stripe.customers.create({
          email: billing.billingEmail.toLowerCase(),
          name: billing.companyName,
          address: {
            line1: billing.addressLine1,
            line2: billing.addressLine2 || undefined,
            postal_code: billing.postalCode,
            city: billing.city,
            country: billing.country || "BE",
          },
          metadata: { company_id: companyId, tenant_id: companyId, company_name: billing.companyName, contact_name: billing.contactName },
        });
        customerId = created.id;
      }
      await admin.from("company_billing_details")
        .update({ stripe_customer_id: customerId, synced_to_stripe_at: new Date().toISOString() })
        .eq("company_id", companyId);

      // Fetch tier via shared pricing
      const { getTierByVehicleCount } = await import("../_shared/pricing.ts");
      const tier = getTierByVehicleCount(subscription.vehicleCount);
      const isYearly = subscription.billingCycle === "yearly";
      const priceId = isYearly ? tier.stripeYearlyPriceId : tier.stripeMonthlyPriceId;
      const billedQty = Math.max(subscription.vehicleCount, tier.minVehicles);

      const session = await stripe.checkout.sessions.create({
        customer: customerId,
        line_items: [{ price: priceId, quantity: billedQty }],
        mode: "subscription",
        payment_method_collection: "always",
        success_url: `${siteUrl}/manager?payment=success&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${siteUrl}/manager?payment=canceled`,
        metadata: {
          company_id: companyId,
          vehicle_count: String(subscription.vehicleCount),
          billed_quantity: String(billedQty),
          tier_name: tier.name,
          billing_cycle: subscription.billingCycle,
        },
        subscription_data: {
          trial_period_days: 7,
          metadata: {
            company_id: companyId,
            vehicle_count: String(subscription.vehicleCount),
            billed_quantity: String(billedQty),
            billing_cycle: subscription.billingCycle,
            contact_name: billing.contactName,
          },
        },
      });
      checkoutUrl = session.url;
      subscriptionInfo = { kind: "stripe", checkout_session_id: session.id, checkout_url: checkoutUrl, tier: tier.name, billed_quantity: billedQty };
    }

    // ---- 5. Mark onboarding complete (manual sub) — for Stripe path the webhook will activate
    if (subscription.kind === "manual") {
      await admin.from("companies").update({ onboarding_completed_at: new Date().toISOString() }).eq("id", companyId);
    }

    // ---- 6. Send welcome email (best effort, never rolls back)
    let emailSent = false;
    let emailError: string | null = null;
    if (sendEmail) {
      try {
        const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
          type: "recovery",
          email: userEmail,
          options: { redirectTo: `${siteUrl}/reset-password` },
        });
        if (linkErr) throw linkErr;
        const resetLink = linkData.properties?.action_link;

        const { error: sendErr } = await admin.functions.invoke("send-manager-credentials-email", {
          body: {
            email: userEmail,
            contactName: userName,
            companyName: details.name,
            resetLink,
            checkoutUrl: checkoutUrl ?? undefined,
          },
        });
        if (sendErr) throw sendErr;
        emailSent = true;
      } catch (e) {
        emailError = e instanceof Error ? e.message : String(e);
      }
    }

    // ---- 7. Audit
    await admin.from("admin_activity_log").insert({
      admin_user_id: userData.user.id,
      action: "full_onboarding_completed",
      entity_type: "company",
      entity_id: companyId,
      details: {
        user_id: userId,
        user_mode: user.mode,
        company_mode: company.mode,
        subscription: subscriptionInfo,
        email_sent: emailSent,
        email_error: emailError,
      },
    });

    return new Response(JSON.stringify({
      ok: true,
      user_id: userId,
      company_id: companyId,
      subscription: subscriptionInfo,
      checkout_url: checkoutUrl,
      email_sent: emailSent,
      email_error: emailError,
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    console.error("admin-full-onboarding error", e);
    return rollback("internal", e instanceof Error ? e.message : String(e));
  }
});
