import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@14.21.0";
import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const logStep = (step: string, details?: Record<string, unknown>) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[STRIPE-WEBHOOK] ${step}${detailsStr}`);
};

// Map Stripe product IDs to tier names
const PRODUCT_TO_TIER: Record<string, string> = {
  'prod_SLJoCHnPDSFYhT': 'Apex Starter',
  'prod_SLJoLnxQIvZb9w': 'Apex Team', 
  'prod_SLJpUaWmJwpb4Y': 'Apex Professional',
  'prod_SLJpYz8mFIXCvT': 'Apex Enterprise',
};

serve(async (req) => {
  const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
    apiVersion: "2023-10-16",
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
      case "customer.subscription.created":
      case "customer.subscription.updated": {
        const subscription = event.data.object as Stripe.Subscription;
        await handleSubscriptionChange(supabaseAdmin, stripe, subscription);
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
  subscription: Stripe.Subscription
) {
  logStep("Processing subscription change", { 
    subscriptionId: subscription.id,
    status: subscription.status 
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
    .select("id, name")
    .eq("contact_email", email)
    .single();

  if (companyError || !company) {
    logStep("Company not found for email", { email, error: companyError?.message });
    return;
  }

  // Get subscription details
  const productId = subscription.items.data[0]?.price?.product as string;
  const tierName = PRODUCT_TO_TIER[productId] || "Unknown";
  const vehicleCount = subscription.items.data[0]?.quantity || 1;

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
    .select("id, name")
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
    .select("id, name")
    .eq("contact_email", email)
    .single();

  if (company) {
    logStep("Payment failed for company", { 
      companyId: company.id,
      companyName: company.name,
      amount: invoice.amount_due 
    });

    // Send payment failed email notification
    try {
      const supabaseUrl = Deno.env.get("SUPABASE_URL");
      const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
      
      const emailResponse = await fetch(
        `${supabaseUrl}/functions/v1/send-payment-failed-email`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${supabaseKey}`,
          },
          body: JSON.stringify({
            companyName: company.name,
            email: email,
            amount: invoice.amount_due,
            currency: invoice.currency || "eur",
            invoiceUrl: invoice.hosted_invoice_url,
            attemptCount: invoice.attempt_count,
          }),
        }
      );

      if (emailResponse.ok) {
        logStep("Payment failed email sent successfully", { email });
      } else {
        const errorText = await emailResponse.text();
        logStep("ERROR: Failed to send payment failed email", { error: errorText });
      }
    } catch (emailError: unknown) {
      const message = emailError instanceof Error ? emailError.message : "Unknown error";
      logStep("ERROR: Exception sending payment failed email", { error: message });
    }
  }
}
