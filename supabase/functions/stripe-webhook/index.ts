import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { Resend } from "https://esm.sh/resend@2.0.0";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const logStep = (step: string, details?: Record<string, unknown>) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[STRIPE-WEBHOOK] ${step}${detailsStr}`);
};

// Map Stripe product IDs to tier names (Production)
const PRODUCT_TO_TIER: Record<string, string> = {
  // Monthly plans
  'prod_Tso8ivbCXZTimr': 'APEX Starter',
  'prod_Tso8mbwkMJr1Qv': 'APEX Team', 
  'prod_Tso8lHZKC8JlUG': 'APEX Professional',
  'prod_Tso8dsZo9jLtRA': 'APEX Enterprise',
  // Yearly plans
  'prod_Tso91z4fgyDHzX': 'APEX Starter Yearly',
  'prod_Tso997uA1vwaJi': 'APEX Team Yearly',
  'prod_Tso9auBrFeJDh2': 'APEX Professional Yearly',
  'prod_Tso9YR5Wm86C6p': 'APEX Enterprise Yearly',
};

serve(async (req) => {
  const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
    apiVersion: "2025-08-27.basil",
  });

  const supabaseAdmin = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } }
  );

  try {
    const signature = req.headers.get("stripe-signature");
    if (!signature) {
      logStep("ERROR: No signature header");
      return new Response("No signature", { status: 400 });
    }

    const body = await req.text();
    const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
    
    if (!webhookSecret) {
      logStep("ERROR: Webhook secret not configured");
      return new Response("Webhook secret not configured", { status: 500 });
    }

    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Unknown error";
      logStep("ERROR: Signature verification failed", { error: message });
      return new Response(`Webhook signature verification failed: ${message}`, { status: 400 });
    }

    logStep("Event received", { type: event.type, id: event.id });

    switch (event.type) {
      case "customer.subscription.created": {
        const subscription = event.data.object as Stripe.Subscription;
        await handleSubscriptionChange(supabaseAdmin, stripe, subscription, true);
        break;
      }
      
      case "customer.subscription.updated": {
        const subscription = event.data.object as Stripe.Subscription;
        await handleSubscriptionChange(supabaseAdmin, stripe, subscription, false);
        break;
      }

      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;
        await handleSubscriptionDeleted(supabaseAdmin, stripe, subscription);
        break;
      }

      case "invoice.payment_succeeded": {
        const invoice = event.data.object as Stripe.Invoice;
        if (invoice.subscription) {
          logStep("Payment succeeded for subscription", { 
            subscriptionId: invoice.subscription,
            amount: invoice.amount_paid 
          });
        }
        break;
      }

      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        if (invoice.subscription) {
          await handlePaymentFailed(supabaseAdmin, stripe, invoice);
        }
        break;
      }

      case "invoice.upcoming": {
        const invoice = event.data.object as Stripe.Invoice;
        await handleUpcomingInvoice(supabaseAdmin, stripe, invoice);
        break;
      }

      default:
        logStep("Unhandled event type", { type: event.type });
    }

    return new Response(JSON.stringify({ received: true }), {
      headers: { "Content-Type": "application/json" },
      status: 200,
    });

  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    logStep("ERROR: Unhandled exception", { message });
    return new Response(JSON.stringify({ error: message }), {
      headers: { "Content-Type": "application/json" },
      status: 500,
    });
  }
});

async function handleSubscriptionChange(
  supabase: SupabaseClient,
  stripe: Stripe,
  subscription: Stripe.Subscription,
  isNewSubscription: boolean
) {
  logStep("Processing subscription change", { 
    subscriptionId: subscription.id,
    status: subscription.status,
    isNew: isNewSubscription
  });

  // Get customer email
  const customer = await stripe.customers.retrieve(subscription.customer as string);
  if (customer.deleted) {
    logStep("Customer was deleted");
    return;
  }

  const email = customer.email;
  if (!email) {
    logStep("No email found for customer");
    return;
  }

  // Find company by manager email
  const { data: company, error: companyError } = await supabase
    .from("companies")
    .select("id, name, contact_email, kbo_number")
    .eq("contact_email", email)
    .single();

  if (companyError || !company) {
    logStep("Company not found for email", { email, error: companyError?.message });
    return;
  }

  // Get subscription details
  const item = subscription.items.data[0];
  const productId = item?.price?.product as string;
  const tierName = PRODUCT_TO_TIER[productId] || "Unknown";
  const vehicleCount = item?.quantity || 1;
  const priceAmount = item?.price?.unit_amount || 0;
  const interval = item?.price?.recurring?.interval || "month";
  const billingCycle: "monthly" | "yearly" = interval === "year" ? "yearly" : "monthly";

  // Price per unit per MONTH (yearly stored as annual amount → divide by 12)
  const pricePerUnitMonthly = billingCycle === "yearly"
    ? (priceAmount / 12) / 100
    : priceAmount / 100;
  const mrr = Math.round(pricePerUnitMonthly * vehicleCount * 100) / 100;
  const arr = Math.round(mrr * 12 * 100) / 100;
  const monthlyTotal = mrr; // backwards-compat for welcome email

  // Find or get pricing plan
  const { data: pricingPlan } = await supabase
    .from("pricing_plans")
    .select("id")
    .eq("name", tierName)
    .single();

  // Update company with subscription info
  const updateData: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (subscription.status === "active" || subscription.status === "trialing") {
    updateData.status = "active";
    if (pricingPlan) {
      updateData.selected_plan_id = pricingPlan.id;
    }
    updateData.estimated_vehicles = vehicleCount;
    updateData.billing_plan_name = tierName;
    updateData.billing_vehicle_count = vehicleCount;
    updateData.billing_price_per_unit = pricePerUnitMonthly;
    updateData.billing_mrr = mrr;
    updateData.billing_cycle = billingCycle;
    updateData.billing_activated_at = new Date().toISOString();
    updateData.stripe_subscription_id = subscription.id;
  } else if (subscription.status === "past_due") {
    updateData.status = "suspended";
  }

  const { error: updateError } = await supabase
    .from("companies")
    .update(updateData)
    .eq("id", company.id as string);

  if (updateError) {
    logStep("ERROR: Failed to update company", { error: updateError.message });
    return;
  }

  logStep("Company updated successfully", { 
    companyId: company.id,
    companyName: company.name,
    tier: tierName,
    vehicles: vehicleCount,
    status: subscription.status
  });

  // Send welcome email for new active subscriptions
  if (isNewSubscription && (subscription.status === "active" || subscription.status === "trialing")) {
    try {
      const startDate = new Date().toLocaleDateString('nl-BE', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });

      const monthlyFormatted = new Intl.NumberFormat('nl-BE', {
        style: 'currency',
        currency: 'EUR'
      }).format(monthlyTotal);

      await resend.emails.send({
        from: "APEX Tracker <noreply@apextracker.be>",
        to: [company.contact_email],
        subject: `🎉 Welkom bij APEX Tracker - Uw ${tierName} abonnement is actief!`,
        html: `
          <!DOCTYPE html>
          <html>
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
          </head>
          <body style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; margin: 0; padding: 0; background-color: #f4f4f5;">
            <div style="max-width: 600px; margin: 0 auto; padding: 40px 20px;">
              <div style="background-color: white; border-radius: 12px; padding: 40px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
                <div style="text-align: center; margin-bottom: 30px;">
                  <h1 style="color: #18181b; margin: 0; font-size: 28px;">🚗 APEX Tracker</h1>
                </div>
                
                <div style="background-color: #dcfce7; border-left: 4px solid #16a34a; border-radius: 8px; padding: 20px; margin-bottom: 25px;">
                  <h2 style="color: #166534; margin: 0 0 10px 0; font-size: 20px;">🎉 Abonnement Geactiveerd!</h2>
                  <p style="color: #15803d; margin: 0; font-size: 14px;">
                    Uw ${tierName} abonnement is succesvol geactiveerd.
                  </p>
                </div>
                
                <p style="color: #3f3f46; line-height: 1.6; font-size: 16px;">
                  Beste beheerder van <strong>${company.name}</strong>,
                </p>
                
                <p style="color: #3f3f46; line-height: 1.6; font-size: 16px;">
                  Bedankt voor uw vertrouwen in APEX Tracker! Uw abonnement is nu actief en u kunt direct aan de slag met het registreren van ritten.
                </p>
                
                <div style="background-color: #f4f4f5; border-radius: 8px; padding: 20px; margin: 25px 0;">
                  <h3 style="color: #18181b; margin: 0 0 15px 0; font-size: 16px;">📋 Uw Abonnement Details</h3>
                  <table style="width: 100%; border-collapse: collapse;">
                    <tr>
                      <td style="color: #71717a; padding: 8px 0; border-bottom: 1px solid #e4e4e7;">Plan</td>
                      <td style="color: #18181b; padding: 8px 0; border-bottom: 1px solid #e4e4e7; text-align: right; font-weight: 600;">${tierName}</td>
                    </tr>
                    <tr>
                      <td style="color: #71717a; padding: 8px 0; border-bottom: 1px solid #e4e4e7;">Aantal voertuigen</td>
                      <td style="color: #18181b; padding: 8px 0; border-bottom: 1px solid #e4e4e7; text-align: right; font-weight: 600;">${vehicleCount}</td>
                    </tr>
                    <tr>
                      <td style="color: #71717a; padding: 8px 0; border-bottom: 1px solid #e4e4e7;">Maandelijks bedrag</td>
                      <td style="color: #18181b; padding: 8px 0; border-bottom: 1px solid #e4e4e7; text-align: right; font-weight: 600;">${monthlyFormatted} excl. BTW</td>
                    </tr>
                    <tr>
                      <td style="color: #71717a; padding: 8px 0;">Startdatum</td>
                      <td style="color: #18181b; padding: 8px 0; text-align: right; font-weight: 600;">${startDate}</td>
                    </tr>
                  </table>
                </div>
                
                <div style="background-color: #eff6ff; border-radius: 8px; padding: 20px; margin: 25px 0;">
                  <h3 style="color: #1e40af; margin: 0 0 15px 0; font-size: 16px;">🚀 Volgende Stappen</h3>
                  <ol style="color: #3f3f46; margin: 0; padding-left: 20px; line-height: 1.8;">
                    <li>Voeg uw voertuigen toe in het dashboard</li>
                    <li>Registreer uw chauffeurs</li>
                    <li>Configureer uw API-koppeling (optioneel)</li>
                    <li>Start met het registreren van ritten!</li>
                  </ol>
                </div>
                
                <div style="text-align: center; margin: 30px 0;">
                  <a href="https://apextracker.be/manager" 
                     style="display: inline-block; background-color: #16a34a; color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 16px;">
                    Naar Uw Dashboard →
                  </a>
                </div>
                
                <p style="color: #71717a; line-height: 1.6; font-size: 14px;">
                  Heeft u vragen of hulp nodig bij het instellen? Ons team staat klaar om u te helpen.
                </p>
                
                <div style="border-top: 1px solid #e4e4e7; margin-top: 30px; padding-top: 20px;">
                  <p style="color: #71717a; font-size: 14px; margin: 0;">
                    Met vriendelijke groet,<br>
                    <strong>Het APEX Tracker Team</strong>
                  </p>
                </div>
              </div>
              
              <div style="text-align: center; margin-top: 20px;">
                <p style="color: #a1a1aa; font-size: 12px;">
                  © ${new Date().getFullYear()} APEX Tracker. Alle rechten voorbehouden.
                </p>
              </div>
            </div>
          </body>
          </html>
        `,
      });

      logStep("Subscription activation email sent", { email: company.contact_email, tier: tierName });
    } catch (emailError: unknown) {
      const message = emailError instanceof Error ? emailError.message : "Unknown error";
      logStep("ERROR: Failed to send subscription activation email", { error: message });
    }

    // === Admin notification email (taxi@frades.be) ===
    try {
      const activatedAt = new Date().toLocaleString('nl-BE', {
        timeZone: 'Europe/Brussels',
        dateStyle: 'full',
        timeStyle: 'short',
      });
      const fmtEur = (v: number) => new Intl.NumberFormat('nl-BE', { style: 'currency', currency: 'EUR' }).format(v);
      const adminEmail = "taxi@frades.be";
      const cycleLabel = billingCycle === 'yearly' ? '/jaar' : '/maand';

      const adminHtml = `
        <!DOCTYPE html>
        <html><body style="font-family: 'Segoe UI', Tahoma, sans-serif; background:#f4f4f5; margin:0; padding:24px;">
          <div style="max-width:600px; margin:0 auto; background:white; border-radius:12px; padding:32px; box-shadow:0 4px 6px rgba(0,0,0,0.1);">
            <h1 style="color:#16a34a; margin:0 0 8px 0; font-size:22px;">💰 Nieuwe Subscription</h1>
            <p style="color:#71717a; margin:0 0 24px 0; font-size:14px;">${activatedAt}</p>

            <div style="background:#f0fdf4; border-left:4px solid #16a34a; padding:16px; border-radius:8px; margin-bottom:20px;">
              <p style="margin:0; font-size:14px; color:#166534;">MRR (maandelijkse waarde)</p>
              <p style="margin:4px 0 0 0; font-size:32px; font-weight:700; color:#15803d;">${fmtEur(mrr)}</p>
              <p style="margin:4px 0 0 0; font-size:13px; color:#15803d;">ARR: ${fmtEur(arr)} · ${billingCycle === 'yearly' ? 'Jaarlijkse facturatie' : 'Maandelijkse facturatie'}</p>
            </div>

            <table style="width:100%; border-collapse:collapse; font-size:14px;">
              <tr><td style="color:#71717a; padding:8px 0; border-bottom:1px solid #e4e4e7;">Bedrijf</td><td style="text-align:right; padding:8px 0; border-bottom:1px solid #e4e4e7; font-weight:600;">${company.name}</td></tr>
              <tr><td style="color:#71717a; padding:8px 0; border-bottom:1px solid #e4e4e7;">Bedrijf ID</td><td style="text-align:right; padding:8px 0; border-bottom:1px solid #e4e4e7; font-family:monospace; font-size:12px;">${company.id}</td></tr>
              <tr><td style="color:#71717a; padding:8px 0; border-bottom:1px solid #e4e4e7;">KBO</td><td style="text-align:right; padding:8px 0; border-bottom:1px solid #e4e4e7; font-family:monospace;">${company.kbo_number || '-'}</td></tr>
              <tr><td style="color:#71717a; padding:8px 0; border-bottom:1px solid #e4e4e7;">Contact email</td><td style="text-align:right; padding:8px 0; border-bottom:1px solid #e4e4e7;">${company.contact_email}</td></tr>
              <tr><td style="color:#71717a; padding:8px 0; border-bottom:1px solid #e4e4e7;">Pakket</td><td style="text-align:right; padding:8px 0; border-bottom:1px solid #e4e4e7; font-weight:600;">${tierName} <span style="color:#71717a; font-weight:400;">${cycleLabel}</span></td></tr>
              <tr><td style="color:#71717a; padding:8px 0; border-bottom:1px solid #e4e4e7;">Voertuigen</td><td style="text-align:right; padding:8px 0; border-bottom:1px solid #e4e4e7; font-weight:600;">${vehicleCount}</td></tr>
              <tr><td style="color:#71717a; padding:8px 0;">Prijs / voertuig</td><td style="text-align:right; padding:8px 0; font-weight:600;">${fmtEur(pricePerUnitMonthly)}/m</td></tr>
            </table>

            <div style="margin-top:24px; text-align:center;">
              <a href="https://apextracker.be/admin" style="display:inline-block; background:#18181b; color:white; padding:12px 24px; text-decoration:none; border-radius:8px; font-weight:600;">Bekijk in admin dashboard →</a>
            </div>
          </div>
        </body></html>
      `;

      await resend.emails.send({
        from: "APEX Tracker <noreply@apextracker.be>",
        to: [adminEmail],
        subject: `Nieuwe subscription — ${company.name} — ${tierName}`,
        html: adminHtml,
      });

      // Log for audit
      await supabase.from('email_send_log').insert({
        template_name: 'admin_subscription_created',
        recipient_email: adminEmail,
        status: 'sent',
        metadata: {
          company_id: company.id,
          company_name: company.name,
          tier: tierName,
          mrr,
          arr,
          billing_cycle: billingCycle,
          vehicle_count: vehicleCount,
        },
      });

      logStep("Admin subscription notification sent", { adminEmail, mrr, tier: tierName });
    } catch (adminEmailError: unknown) {
      const message = adminEmailError instanceof Error ? adminEmailError.message : "Unknown error";
      logStep("ERROR: Failed to send admin notification", { error: message });
      try {
        await supabase.from('email_send_log').insert({
          template_name: 'admin_subscription_created',
          recipient_email: 'taxi@frades.be',
          status: 'failed',
          error_message: message,
          metadata: { company_id: company.id, mrr },
        });
      } catch { /* swallow */ }
    }
  }
}

async function handleSubscriptionDeleted(
  supabase: SupabaseClient,
  stripe: Stripe,
  subscription: Stripe.Subscription
) {
  logStep("Processing subscription deletion", { subscriptionId: subscription.id });

  const customer = await stripe.customers.retrieve(subscription.customer as string);
  if (customer.deleted) return;

  const email = customer.email;
  if (!email) return;

  const { data: company, error: companyError } = await supabase
    .from("companies")
    .select("id, name, contact_email")
    .eq("contact_email", email)
    .single();

  if (companyError || !company) {
    logStep("Company not found for deletion", { email });
    return;
  }

  const { error: updateError } = await supabase
    .from("companies")
    .update({
      status: "suspended",
      selected_plan_id: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", company.id as string);

  if (updateError) {
    logStep("ERROR: Failed to suspend company", { error: updateError.message });
    return;
  }

  logStep("Company suspended after subscription deletion", { 
    companyId: company.id,
    companyName: company.name 
  });

  // Send subscription cancelled notification email
  try {
    const cancelledDate = new Date().toLocaleDateString('nl-BE', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });

    await resend.emails.send({
      from: "APEX Tracker <noreply@apextracker.be>",
      to: [company.contact_email],
      subject: `Bevestiging: Uw APEX Tracker abonnement is beëindigd`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; margin: 0; padding: 0; background-color: #f4f4f5;">
          <div style="max-width: 600px; margin: 0 auto; padding: 40px 20px;">
            <div style="background-color: white; border-radius: 12px; padding: 40px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
              <div style="text-align: center; margin-bottom: 30px;">
                <h1 style="color: #18181b; margin: 0; font-size: 28px;">🚗 APEX Tracker</h1>
              </div>
              
              <div style="background-color: #fef9c3; border-left: 4px solid #ca8a04; border-radius: 8px; padding: 20px; margin-bottom: 25px;">
                <h2 style="color: #854d0e; margin: 0 0 10px 0; font-size: 20px;">Abonnement Beëindigd</h2>
                <p style="color: #713f12; margin: 0; font-size: 14px;">
                  Uw APEX Tracker abonnement is per ${cancelledDate} beëindigd.
                </p>
              </div>
              
              <p style="color: #3f3f46; line-height: 1.6; font-size: 16px;">
                Beste beheerder van <strong>${company.name}</strong>,
              </p>
              
              <p style="color: #3f3f46; line-height: 1.6; font-size: 16px;">
                We bevestigen hierbij dat uw APEX Tracker abonnement is beëindigd. Uw account is nu gedeactiveerd en u heeft geen toegang meer tot de ritregistratie functies.
              </p>
              
              <div style="background-color: #f4f4f5; border-radius: 8px; padding: 20px; margin: 25px 0;">
                <h3 style="color: #18181b; margin: 0 0 15px 0; font-size: 16px;">Wat betekent dit?</h3>
                <ul style="color: #3f3f46; margin: 0; padding-left: 20px; line-height: 1.8;">
                  <li>Uw chauffeurs kunnen geen nieuwe ritten meer registreren</li>
                  <li>Bestaande ritgegevens blijven 30 dagen bewaard</li>
                  <li>U kunt op elk moment een nieuw abonnement afsluiten</li>
                </ul>
              </div>
              
              <p style="color: #3f3f46; line-height: 1.6; font-size: 16px;">
                Wilt u toch doorgaan met APEX Tracker? U kunt eenvoudig opnieuw een abonnement afsluiten via uw dashboard.
              </p>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="https://apextracker.be/manager" 
                   style="display: inline-block; background-color: #18181b; color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 16px;">
                  Opnieuw Abonneren →
                </a>
              </div>
              
              <p style="color: #71717a; line-height: 1.6; font-size: 14px;">
                Heeft u feedback over waarom u heeft opgezegd? We horen het graag zodat we onze service kunnen verbeteren.
              </p>
              
              <div style="border-top: 1px solid #e4e4e7; margin-top: 30px; padding-top: 20px;">
                <p style="color: #71717a; font-size: 14px; margin: 0;">
                  Met vriendelijke groet,<br>
                  <strong>Het APEX Tracker Team</strong>
                </p>
              </div>
            </div>
            
            <div style="text-align: center; margin-top: 20px;">
              <p style="color: #a1a1aa; font-size: 12px;">
                © ${new Date().getFullYear()} APEX Tracker. Alle rechten voorbehouden.
              </p>
            </div>
          </div>
        </body>
        </html>
      `,
    });

    logStep("Subscription cancelled notification email sent", { email: company.contact_email });
  } catch (emailError: unknown) {
    const message = emailError instanceof Error ? emailError.message : "Unknown error";
    logStep("ERROR: Failed to send subscription cancelled email", { error: message });
  }
}

async function handlePaymentFailed(
  supabase: SupabaseClient,
  stripe: Stripe,
  invoice: Stripe.Invoice
) {
  logStep("Processing payment failure", { invoiceId: invoice.id });

  const customer = await stripe.customers.retrieve(invoice.customer as string);
  if (customer.deleted) return;

  const email = customer.email;
  if (!email) return;

  const { data: company } = await supabase
    .from("companies")
    .select("id, name, contact_email")
    .eq("contact_email", email)
    .single();

  if (company) {
    logStep("Payment failed for company", { 
      companyId: company.id,
      companyName: company.name,
      amount: invoice.amount_due 
    });

    // Send payment failed notification email
    try {
      const amountFormatted = new Intl.NumberFormat('nl-BE', {
        style: 'currency',
        currency: invoice.currency?.toUpperCase() || 'EUR'
      }).format((invoice.amount_due || 0) / 100);

      const nextAttemptDate = invoice.next_payment_attempt 
        ? new Date(invoice.next_payment_attempt * 1000).toLocaleDateString('nl-BE', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
          })
        : null;

      await resend.emails.send({
        from: "APEX Tracker <noreply@apextracker.be>",
        to: [company.contact_email],
        subject: `⚠️ Betalingsprobleem - Actie vereist voor ${company.name}`,
        html: `
          <!DOCTYPE html>
          <html>
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
          </head>
          <body style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; margin: 0; padding: 0; background-color: #f4f4f5;">
            <div style="max-width: 600px; margin: 0 auto; padding: 40px 20px;">
              <div style="background-color: white; border-radius: 12px; padding: 40px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
                <div style="text-align: center; margin-bottom: 30px;">
                  <h1 style="color: #18181b; margin: 0; font-size: 28px;">🚗 APEX Tracker</h1>
                </div>
                
                <div style="background-color: #fef2f2; border-left: 4px solid #dc2626; border-radius: 8px; padding: 20px; margin-bottom: 25px;">
                  <h2 style="color: #dc2626; margin: 0 0 10px 0; font-size: 20px;">⚠️ Betalingsprobleem</h2>
                  <p style="color: #7f1d1d; margin: 0; font-size: 14px;">
                    We konden uw laatste betaling niet verwerken.
                  </p>
                </div>
                
                <p style="color: #3f3f46; line-height: 1.6; font-size: 16px;">
                  Beste beheerder van <strong>${company.name}</strong>,
                </p>
                
                <p style="color: #3f3f46; line-height: 1.6; font-size: 16px;">
                  We hebben geprobeerd uw abonnement te verlengen, maar de betaling van <strong>${amountFormatted}</strong> is mislukt. 
                  Om ervoor te zorgen dat uw diensten ononderbroken blijven werken, vragen we u om uw betalingsgegevens bij te werken.
                </p>
                
                <div style="background-color: #f4f4f5; border-radius: 8px; padding: 20px; margin: 25px 0;">
                  <h3 style="color: #18181b; margin: 0 0 15px 0; font-size: 16px;">Wat kunt u doen?</h3>
                  <ol style="color: #3f3f46; margin: 0; padding-left: 20px; line-height: 1.8;">
                    <li>Log in op uw APEX Tracker dashboard</li>
                    <li>Ga naar "Abonnement" in het menu</li>
                    <li>Klik op "Abonnement Beheren" om uw betalingsgegevens bij te werken</li>
                  </ol>
                </div>

                ${nextAttemptDate ? `
                <p style="color: #3f3f46; line-height: 1.6; font-size: 16px;">
                  <strong>Volgende poging:</strong> We zullen op <strong>${nextAttemptDate}</strong> opnieuw proberen het bedrag te incasseren.
                </p>
                ` : ''}
                
                <div style="text-align: center; margin: 30px 0;">
                  <a href="https://apextracker.be/manager" 
                     style="display: inline-block; background-color: #18181b; color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 16px;">
                    Naar Dashboard →
                  </a>
                </div>
                
                <p style="color: #71717a; line-height: 1.6; font-size: 14px;">
                  Als u vragen heeft of hulp nodig heeft, neem dan gerust contact met ons op.
                </p>
                
                <div style="border-top: 1px solid #e4e4e7; margin-top: 30px; padding-top: 20px;">
                  <p style="color: #71717a; font-size: 14px; margin: 0;">
                    Met vriendelijke groet,<br>
                    <strong>Het APEX Tracker Team</strong>
                  </p>
                </div>
              </div>
              
              <div style="text-align: center; margin-top: 20px;">
                <p style="color: #a1a1aa; font-size: 12px;">
                  © ${new Date().getFullYear()} APEX Tracker. Alle rechten voorbehouden.
                </p>
              </div>
            </div>
          </body>
          </html>
        `,
      });

      logStep("Payment failed notification email sent", { email: company.contact_email });
    } catch (emailError: unknown) {
      const message = emailError instanceof Error ? emailError.message : "Unknown error";
      logStep("ERROR: Failed to send payment failed email", { error: message });
    }
  }
}

async function handleUpcomingInvoice(
  supabase: SupabaseClient,
  stripe: Stripe,
  invoice: Stripe.Invoice
) {
  logStep("Processing upcoming invoice reminder", { invoiceId: invoice.id });

  const customerId = invoice.customer as string;
  if (!customerId) return;

  const customer = await stripe.customers.retrieve(customerId);
  if (customer.deleted) return;

  const email = customer.email;
  if (!email) return;

  const { data: company } = await supabase
    .from("companies")
    .select("id, name, contact_email")
    .eq("contact_email", email)
    .single();

  if (!company) {
    logStep("Company not found for upcoming invoice", { email });
    return;
  }

  // Get invoice details
  const amountFormatted = new Intl.NumberFormat('nl-BE', {
    style: 'currency',
    currency: invoice.currency?.toUpperCase() || 'EUR'
  }).format((invoice.amount_due || 0) / 100);

  // Calculate due date (Stripe sends this ~3 days before)
  const dueDate = invoice.due_date 
    ? new Date(invoice.due_date * 1000)
    : invoice.period_end 
      ? new Date(invoice.period_end * 1000)
      : new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);

  const dueDateFormatted = dueDate.toLocaleDateString('nl-BE', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  // Get subscription details for the email
  let tierName = "APEX Tracker";
  let vehicleCount = 1;
  
  if (invoice.subscription) {
    try {
      const subscription = await stripe.subscriptions.retrieve(invoice.subscription as string);
      const productId = subscription.items.data[0]?.price?.product as string;
      tierName = PRODUCT_TO_TIER[productId] || "APEX Tracker";
      vehicleCount = subscription.items.data[0]?.quantity || 1;
    } catch {
      logStep("Could not retrieve subscription details");
    }
  }

  try {
    await resend.emails.send({
      from: "APEX Tracker <noreply@apextracker.be>",
      to: [company.contact_email],
      subject: `📅 Herinnering: Uw APEX Tracker factuur van ${amountFormatted} nadert`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; margin: 0; padding: 0; background-color: #f4f4f5;">
          <div style="max-width: 600px; margin: 0 auto; padding: 40px 20px;">
            <div style="background-color: white; border-radius: 12px; padding: 40px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
              <div style="text-align: center; margin-bottom: 30px;">
                <h1 style="color: #18181b; margin: 0; font-size: 28px;">🚗 APEX Tracker</h1>
              </div>
              
              <div style="background-color: #eff6ff; border-left: 4px solid #3b82f6; border-radius: 8px; padding: 20px; margin-bottom: 25px;">
                <h2 style="color: #1e40af; margin: 0 0 10px 0; font-size: 20px;">📅 Factuur Herinnering</h2>
                <p style="color: #1e3a8a; margin: 0; font-size: 14px;">
                  Uw volgende factuur wordt binnenkort afgeschreven.
                </p>
              </div>
              
              <p style="color: #3f3f46; line-height: 1.6; font-size: 16px;">
                Beste beheerder van <strong>${company.name}</strong>,
              </p>
              
              <p style="color: #3f3f46; line-height: 1.6; font-size: 16px;">
                Dit is een vriendelijke herinnering dat uw volgende APEX Tracker factuur binnenkort wordt afgeschreven. 
                Zorg ervoor dat uw betalingsgegevens up-to-date zijn om onderbrekingen te voorkomen.
              </p>
              
              <div style="background-color: #f4f4f5; border-radius: 8px; padding: 20px; margin: 25px 0;">
                <h3 style="color: #18181b; margin: 0 0 15px 0; font-size: 16px;">📋 Factuur Details</h3>
                <table style="width: 100%; border-collapse: collapse;">
                  <tr>
                    <td style="color: #71717a; padding: 8px 0; border-bottom: 1px solid #e4e4e7;">Abonnement</td>
                    <td style="color: #18181b; padding: 8px 0; border-bottom: 1px solid #e4e4e7; text-align: right; font-weight: 600;">${tierName}</td>
                  </tr>
                  <tr>
                    <td style="color: #71717a; padding: 8px 0; border-bottom: 1px solid #e4e4e7;">Aantal voertuigen</td>
                    <td style="color: #18181b; padding: 8px 0; border-bottom: 1px solid #e4e4e7; text-align: right; font-weight: 600;">${vehicleCount}</td>
                  </tr>
                  <tr>
                    <td style="color: #71717a; padding: 8px 0; border-bottom: 1px solid #e4e4e7;">Bedrag</td>
                    <td style="color: #18181b; padding: 8px 0; border-bottom: 1px solid #e4e4e7; text-align: right; font-weight: 600;">${amountFormatted}</td>
                  </tr>
                  <tr>
                    <td style="color: #71717a; padding: 8px 0;">Afschrijfdatum</td>
                    <td style="color: #18181b; padding: 8px 0; text-align: right; font-weight: 600;">${dueDateFormatted}</td>
                  </tr>
                </table>
              </div>
              
              <p style="color: #3f3f46; line-height: 1.6; font-size: 16px;">
                Wilt u uw betalingsgegevens bijwerken of uw abonnement beheren? Dat kan eenvoudig via uw dashboard.
              </p>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="https://apextracker.be/manager" 
                   style="display: inline-block; background-color: #3b82f6; color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 16px;">
                  Abonnement Beheren →
                </a>
              </div>
              
              <p style="color: #71717a; line-height: 1.6; font-size: 14px;">
                U ontvangt deze herinnering omdat u een actief APEX Tracker abonnement heeft. 
                Als u vragen heeft, neem dan gerust contact met ons op.
              </p>
              
              <div style="border-top: 1px solid #e4e4e7; margin-top: 30px; padding-top: 20px;">
                <p style="color: #71717a; font-size: 14px; margin: 0;">
                  Met vriendelijke groet,<br>
                  <strong>Het APEX Tracker Team</strong>
                </p>
              </div>
            </div>
            
            <div style="text-align: center; margin-top: 20px;">
              <p style="color: #a1a1aa; font-size: 12px;">
                © ${new Date().getFullYear()} APEX Tracker. Alle rechten voorbehouden.
              </p>
            </div>
          </div>
        </body>
        </html>
      `,
    });

    logStep("Upcoming invoice reminder email sent", { 
      email: company.contact_email, 
      amount: amountFormatted,
      dueDate: dueDateFormatted 
    });
  } catch (emailError: unknown) {
    const message = emailError instanceof Error ? emailError.message : "Unknown error";
    logStep("ERROR: Failed to send upcoming invoice email", { error: message });
  }
}
