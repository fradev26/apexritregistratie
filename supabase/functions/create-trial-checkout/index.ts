// create-trial-checkout
// Maakt een Stripe Checkout sessie voor B2B met verplichte kaart + 7-daagse trial.
// Vereist volledige facturatiegegevens (VAT, adres) op companies.
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { isDemoCompany } from "../_shared/demo.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { PRICING_TIERS, type TierKey } from "../_shared/pricing.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const log = (s: string, d?: unknown) =>
  console.log(`[CREATE-TRIAL-CHECKOUT] ${s}${d ? " - " + JSON.stringify(d) : ""}`);

interface Body {
  company_id: string;
  tier: TierKey;
  vehicle_count: number;
  billing_cycle: "monthly" | "yearly";
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { isBillitActive } = await import("../_shared/billingProvider.ts");
    if (await isBillitActive()) {
      return new Response(
        JSON.stringify({ error: "billing_provider_billit", message: "Stripe checkout is uitgeschakeld omdat Billit als facturatieprovider actief is." }),
        { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) throw new Error("STRIPE_SECRET_KEY missing");

    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const userClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );
    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsErr } = await userClient.auth.getClaims(token);
    if (claimsErr || !claimsData?.claims?.sub) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const userId = claimsData.claims.sub as string;
    const userEmail = (claimsData.claims.email as string | undefined) ?? null;

    const body: Body = await req.json();
    if (!body?.company_id || !body?.tier || !body?.vehicle_count || !body?.billing_cycle) {
      return new Response(JSON.stringify({ error: "invalid_body" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Admin client voor server-side reads/writes na auth-check
    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { persistSession: false } }
    );

    // Authorize: user moet manager van deze company zijn (of platform_admin)
    const { data: roles } = await admin
      .from("user_roles")
      .select("role, company_id")
      .eq("user_id", userId);

    const isAdmin = roles?.some((r) => r.role === "platform_admin");
    const isManager = roles?.some(
      (r) => r.role === "company_manager" && r.company_id === body.company_id
    );
    if (!isAdmin && !isManager) {
      return new Response(JSON.stringify({ error: "forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Haal company (status) + facturatiegegevens (uit v_company_billing view)
    const { data: company, error: cErr } = await admin
      .from("companies")
      .select(
        "id, name, contact_email, stripe_customer_id, stripe_subscription_id, subscription_status"
      )
      .eq("id", body.company_id)
      .maybeSingle();
    if (await isDemoCompany(admin, body.company_id)) {
      return new Response(JSON.stringify({ error: "demo_company" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    if (cErr || !company) {
      return new Response(JSON.stringify({ error: "company_not_found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // We valideren stripe_subscription_id pas na Stripe-instantiatie (zie hieronder),
    // zodat stale IDs uit een andere Stripe-account niet permanent blokkeren.

    // Verplichte facturatiegegevens (B2B + Peppol) — leesbron is v_company_billing
    const { data: billing } = await admin
      .from("v_company_billing" as never)
      .select("*")
      .eq("company_id", body.company_id)
      .maybeSingle() as unknown as {
        data: {
          company_name: string | null;
          vat_number: string | null;
          billing_email: string | null;
          address_line1: string | null;
          address_line2: string | null;
          postal_code: string | null;
          city: string | null;
          country: string | null;
          peppol_id: string | null;
        } | null;
      };

    const missing: string[] = [];
    if (!billing?.company_name && !company.name) missing.push("company_name");
    if (!billing?.vat_number) missing.push("vat_number");
    if (!billing?.billing_email && !company.contact_email) missing.push("billing_email");
    if (!billing?.address_line1) missing.push("address_line1");
    if (!billing?.postal_code) missing.push("postal_code");
    if (!billing?.city) missing.push("city");
    if (!billing?.country) missing.push("country");

    if (missing.length > 0) {
      return new Response(
        JSON.stringify({ error: "missing_billing_details", missing }),
        { status: 422, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const tierConfig = PRICING_TIERS[body.tier];
    if (!tierConfig) {
      return new Response(JSON.stringify({ error: "invalid_tier" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const priceId =
      body.billing_cycle === "yearly"
        ? tierConfig.stripeYearlyPriceId
        : tierConfig.stripeMonthlyPriceId;

    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });

    // Valideer een eventueel reeds opgeslagen subscription tegen Stripe.
    // Alleen blokkeren als de subscription écht bestaat én actief is in dit Stripe-account.
    if (company.stripe_subscription_id) {
      try {
        const sub = await stripe.subscriptions.retrieve(company.stripe_subscription_id);
        if (["active", "trialing", "past_due"].includes(sub.status)) {
          return new Response(
            JSON.stringify({ error: "subscription_already_active" }),
            { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
      } catch (subErr) {
        const code = (subErr as { code?: string }).code;
        if (code !== "resource_missing") throw subErr;
        log("stale_subscription_cleared", { subId: company.stripe_subscription_id });
        // Stale ID — wis veilig en ga door.
        await admin
          .from("companies")
          .update({ stripe_subscription_id: null, updated_at: new Date().toISOString() })
          .eq("id", company.id);
      }
    }

    // Customer reuse of aanmaken
    const billingEmail = billing?.billing_email ?? company.contact_email ?? userEmail!;
    const companyName = billing?.company_name ?? company.name!;
    let customerId = company.stripe_customer_id ?? null;

    // Verifieer bestaande customer; bij resource_missing/deleted: behandel als geen ID.
    if (customerId) {
      try {
        const existing = await stripe.customers.retrieve(customerId);
        if ((existing as Stripe.DeletedCustomer).deleted) {
          log("stale_customer_deleted", { customerId });
          customerId = null;
        }
      } catch (custErr) {
        const code = (custErr as { code?: string }).code;
        if (code === "resource_missing") {
          log("stale_customer_cleared", { customerId });
          customerId = null;
        } else {
          throw custErr;
        }
      }
    }

    if (!customerId) {
      // Probeer eerst bestaande klant te vinden op email
      const existing = await stripe.customers.list({ email: billingEmail, limit: 1 });
      if (existing.data.length > 0) {
        customerId = existing.data[0].id;
      } else {
        const created = await stripe.customers.create({
          email: billingEmail,
          name: companyName,
          address: {
            line1: billing!.address_line1!,
            line2: billing!.address_line2 ?? undefined,
            postal_code: billing!.postal_code!,
            city: billing!.city!,
            country: billing!.country!,
          },
          metadata: {
            company_id: company.id,
            peppol_participant_id: billing!.peppol_id ?? "",
          },
          tax_id_data: billing!.vat_number
            ? [{ type: "eu_vat", value: billing!.vat_number }]
            : undefined,
        });
        customerId = created.id;
      }
      // Persist meteen
      await admin
        .from("companies")
        .update({ stripe_customer_id: customerId, updated_at: new Date().toISOString() })
        .eq("id", company.id);
      log("customer_linked", { customerId });
    }

    const origin = req.headers.get("origin") || "https://apextracker.be";

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      // payment_method_types weggelaten → Stripe toont automatisch de methodes die in
      // het dashboard geactiveerd zijn. Bancontact in subscription-mode vereist dat
      // sepa_debit ook actief is; zonder die activatie weigert Stripe de sessie.
      payment_method_collection: "always",
      line_items: [{ price: priceId, quantity: body.vehicle_count }],
      subscription_data: {
        trial_period_days: 7,
        trial_settings: {
          end_behavior: { missing_payment_method: "cancel" },
        },
        metadata: {
          company_id: company.id,
          tier: body.tier,
          vehicle_count: String(body.vehicle_count),
          billing_cycle: body.billing_cycle,
        },
      },
      automatic_tax: { enabled: true },
      tax_id_collection: { enabled: true },
      billing_address_collection: "required",
      customer_update: { address: "auto", name: "auto" },
      // consent_collection.terms_of_service requires a ToS URL configured in Stripe Dashboard
      // → Settings → Public details. Re-enable once the URL is set.
      locale: "nl",
      success_url: `${origin}/manager?payment=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/manager?payment=canceled`,
      metadata: {
        company_id: company.id,
        tier: body.tier,
        vehicle_count: String(body.vehicle_count),
        billing_cycle: body.billing_cycle,
      },
    });

    log("checkout_created", { sessionId: session.id, companyId: company.id });

    return new Response(JSON.stringify({ url: session.url, session_id: session.id }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    log("ERROR", { msg });
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
