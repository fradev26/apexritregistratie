// Shared Stripe subscription sync logic.
// Used by stripe-webhook (event-driven) and verify-checkout-session (redirect fallback).
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { PRODUCT_TO_TIER } from "./pricing.ts";

export function getAdmin(): SupabaseClient {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } }
  );
}

export async function findCompanyByCustomer(
  admin: SupabaseClient,
  customerId: string,
): Promise<string | null> {
  const { data } = await admin
    .from("companies")
    .select("id")
    .eq("stripe_customer_id", customerId)
    .maybeSingle();
  return data?.id ?? null;
}

export async function syncSubscription(
  admin: SupabaseClient,
  sub: Stripe.Subscription,
): Promise<{ companyId: string | null }> {
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  const companyId = (sub.metadata?.company_id as string | undefined)
    ?? (await findCompanyByCustomer(admin, customerId));
  if (!companyId) {
    console.log(`[stripeSync] sub_no_company sub=${sub.id} cust=${customerId}`);
    return { companyId: null };
  }

  const item = sub.items.data[0];
  const productId = typeof item?.price.product === "string"
    ? item.price.product
    : item?.price.product?.id ?? null;
  const planName = productId ? PRODUCT_TO_TIER[productId] ?? null : null;

  const patch: Record<string, unknown> = {
    status: "active",
    subscription_status: sub.status,
    stripe_subscription_id: sub.id,
    stripe_customer_id: customerId,
    cancel_at_period_end: sub.cancel_at_period_end,
    current_period_end: sub.current_period_end
      ? new Date(sub.current_period_end * 1000).toISOString()
      : null,
    billing_plan_name: planName,
    billing_vehicle_count: item?.quantity ?? null,
    billing_price_per_unit: item?.price.unit_amount ? item.price.unit_amount / 100 : null,
    billing_cycle: item?.price.recurring?.interval === "year" ? "yearly" : "monthly",
    billing_mrr: item && item.price.unit_amount
      ? (item.quantity ?? 1) * (item.price.unit_amount / 100) *
        (item.price.recurring?.interval === "year" ? 1 / 12 : 1)
      : null,
    billing_activated_at: sub.start_date
      ? new Date(sub.start_date * 1000).toISOString()
      : null,
    last_stripe_sync_at: new Date().toISOString(),
  };

  await admin.rpc("apply_stripe_subscription", {
    _company_id: companyId,
    _patch: patch,
  });

  if (sub.trial_end) {
    await admin
      .from("companies")
      .update({
        trial_ends_at: new Date(sub.trial_end * 1000).toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", companyId);
  }

  console.log(`[stripeSync] subscription_synced sub=${sub.id} status=${sub.status} company=${companyId}`);
  return { companyId };
}

/**
 * Returns the customer id if it still exists in Stripe and isn't deleted; otherwise null.
 */
export async function resolveExistingCustomer(
  stripe: Stripe,
  customerId: string | null,
): Promise<string | null> {
  if (!customerId) return null;
  try {
    const c = await stripe.customers.retrieve(customerId);
    if ((c as Stripe.DeletedCustomer).deleted) return null;
    return c.id;
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === "resource_missing") return null;
    throw err;
  }
}

/**
 * Returns the subscription if it exists in Stripe with an active-ish status; null otherwise.
 */
export async function resolveActiveSubscription(
  stripe: Stripe,
  subId: string | null,
): Promise<Stripe.Subscription | null> {
  if (!subId) return null;
  try {
    const s = await stripe.subscriptions.retrieve(subId);
    if (["active", "trialing", "past_due"].includes(s.status)) return s;
    return null;
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === "resource_missing") return null;
    throw err;
  }
}
