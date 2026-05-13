/**
 * Stripe ↔ companies sync helpers (Deno / edge functions).
 * Pure mapping logic mirrors src/lib/stripeSync.ts — keep both in sync.
 */
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import type Stripe from "https://esm.sh/stripe@18.5.0";
import { PRODUCT_TO_TIER } from "./pricing.ts";

export type CompanyStatus = 'draft' | 'active' | 'suspended';

export function mapCompanyStatus(s: string | null | undefined): CompanyStatus | null {
  switch (s) {
    case 'active':
    case 'trialing':
      return 'active';
    case 'past_due':
    case 'unpaid':
    case 'canceled':
    case 'incomplete_expired':
      return 'suspended';
    default:
      return null;
  }
}

export function isBillableStatus(s: string | null | undefined): boolean {
  return s === 'active' || s === 'trialing';
}

export function isTerminalStatus(s: string | null | undefined): boolean {
  return s === 'canceled' || s === 'incomplete_expired';
}

export interface ComputedBilling {
  vehicleCount: number;
  pricePerUnitMonthly: number;
  mrr: number;
  arr: number;
  billingCycle: 'monthly' | 'yearly';
  productId: string | null;
}

export function computeBilling(sub: Stripe.Subscription): ComputedBilling {
  const item = sub.items.data[0];
  const vehicleCount = item?.quantity ?? 1;
  const unitAmountCents = item?.price?.unit_amount ?? 0;
  const interval = item?.price?.recurring?.interval ?? 'month';
  const billingCycle: 'monthly' | 'yearly' = interval === 'year' ? 'yearly' : 'monthly';
  const pricePerUnitMonthly = billingCycle === 'yearly'
    ? (unitAmountCents / 12) / 100
    : unitAmountCents / 100;
  const mrr = Math.round(pricePerUnitMonthly * vehicleCount * 100) / 100;
  const arr = Math.round(mrr * 12 * 100) / 100;
  const productId = (item?.price?.product as string | null) ?? null;
  return { vehicleCount, pricePerUnitMonthly, mrr, arr, billingCycle, productId };
}

export interface CompanyResolution {
  companyId: string | null;
  companyName: string | null;
  contactEmail: string | null;
  source: 'metadata' | 'companies.stripe_customer_id' | 'company_billing_details' | 'email_fallback' | 'none';
  customerEmail: string | null;
}

/**
 * Resolve a company from a Stripe event using a robust 4-step lookup.
 * Also persists stripe_customer_id back to companies if not yet set.
 */
export async function resolveCompanyForEvent(
  supabase: SupabaseClient,
  stripe: Stripe,
  args: {
    metadataCompanyId?: string | null;
    customerId?: string | null;
  }
): Promise<CompanyResolution> {
  const { metadataCompanyId, customerId } = args;

  // 1) metadata.company_id (most reliable: set by create-checkout)
  if (metadataCompanyId) {
    const { data } = await supabase
      .from('companies')
      .select('id, name, contact_email, stripe_customer_id')
      .eq('id', metadataCompanyId)
      .maybeSingle();
    if (data) {
      // backfill stripe_customer_id if missing
      if (customerId && !data.stripe_customer_id) {
        await supabase.from('companies').update({ stripe_customer_id: customerId }).eq('id', data.id);
      }
      return {
        companyId: data.id as string,
        companyName: data.name as string,
        contactEmail: data.contact_email as string | null,
        source: 'metadata',
        customerEmail: null,
      };
    }
  }

  // 2) companies.stripe_customer_id == event.customer
  if (customerId) {
    const { data } = await supabase
      .from('companies')
      .select('id, name, contact_email')
      .eq('stripe_customer_id', customerId)
      .maybeSingle();
    if (data) {
      return {
        companyId: data.id as string,
        companyName: data.name as string,
        contactEmail: data.contact_email as string | null,
        source: 'companies.stripe_customer_id',
        customerEmail: null,
      };
    }
  }

  // 3) company_billing_details.stripe_customer_id == event.customer
  if (customerId) {
    const { data } = await supabase
      .from('company_billing_details')
      .select('company_id')
      .eq('stripe_customer_id', customerId)
      .maybeSingle();
    if (data?.company_id) {
      const { data: c } = await supabase
        .from('companies')
        .select('id, name, contact_email')
        .eq('id', data.company_id)
        .maybeSingle();
      if (c) {
        await supabase.from('companies').update({ stripe_customer_id: customerId }).eq('id', c.id);
        return {
          companyId: c.id as string,
          companyName: c.name as string,
          contactEmail: c.contact_email as string | null,
          source: 'company_billing_details',
          customerEmail: null,
        };
      }
    }
  }

  // 4) email fallback via Stripe customer object → companies.contact_email
  if (customerId) {
    let customerEmail: string | null = null;
    try {
      const cus = await stripe.customers.retrieve(customerId);
      if (!('deleted' in cus) || !cus.deleted) {
        customerEmail = (cus as Stripe.Customer).email ?? null;
      }
    } catch {
      // ignore
    }
    if (customerEmail) {
      const lower = customerEmail.toLowerCase();
      const { data } = await supabase
        .from('companies')
        .select('id, name, contact_email')
        .ilike('contact_email', lower)
        .maybeSingle();
      if (data) {
        await supabase.from('companies').update({ stripe_customer_id: customerId }).eq('id', data.id);
        return {
          companyId: data.id as string,
          companyName: data.name as string,
          contactEmail: data.contact_email as string | null,
          source: 'email_fallback',
          customerEmail,
        };
      }
      return { companyId: null, companyName: null, contactEmail: null, source: 'none', customerEmail };
    }
  }

  return { companyId: null, companyName: null, contactEmail: null, source: 'none', customerEmail: null };
}

export interface ApplyResult {
  ok: boolean;
  wasFirstActivation: boolean;
  patch: Record<string, unknown>;
  error?: string;
}

/**
 * Apply a Stripe subscription to a company (UPDATE on companies).
 * Handles billable, non-billable, and terminal states.
 * `wasFirstActivation` is true only if previously billing_activated_at was NULL and status is now billable.
 */
export async function applySubscriptionToCompany(
  supabase: SupabaseClient,
  companyId: string,
  subscription: Stripe.Subscription
): Promise<ApplyResult> {
  const { data: prev } = await supabase
    .from('companies')
    .select('billing_activated_at, stripe_customer_id')
    .eq('id', companyId)
    .maybeSingle();

  const status = subscription.status;
  const billing = computeBilling(subscription);
  const tierName = billing.productId ? (PRODUCT_TO_TIER[billing.productId] ?? 'Unknown') : null;
  const mappedStatus = mapCompanyStatus(status);
  const now = new Date().toISOString();
  const cancel_at_period_end = !!subscription.cancel_at_period_end;
  const current_period_end = subscription.current_period_end
    ? new Date(subscription.current_period_end * 1000).toISOString()
    : null;

  let patch: Record<string, unknown>;
  let wasFirstActivation = false;

  if (isTerminalStatus(status)) {
    patch = {
      status: 'suspended',
      subscription_status: status,
      stripe_subscription_id: null,
      cancel_at_period_end: false,
      current_period_end: null,
      billing_plan_name: null,
      billing_vehicle_count: null,
      billing_price_per_unit: null,
      billing_mrr: null,
      billing_cycle: null,
      last_stripe_sync_at: now,
      updated_at: now,
    };
  } else {
    const billable = isBillableStatus(status);
    wasFirstActivation = billable && !prev?.billing_activated_at;
    patch = {
      subscription_status: status,
      stripe_subscription_id: subscription.id,
      cancel_at_period_end,
      current_period_end,
      billing_plan_name: billable ? (tierName ?? 'Unknown') : null,
      billing_vehicle_count: billable ? billing.vehicleCount : null,
      billing_price_per_unit: billable ? billing.pricePerUnitMonthly : null,
      billing_mrr: billable ? billing.mrr : null,
      billing_cycle: billable ? billing.billingCycle : null,
      last_stripe_sync_at: now,
      updated_at: now,
    };
    if (mappedStatus) patch.status = mappedStatus;
    if (wasFirstActivation) patch.billing_activated_at = now;
  }

  // backfill stripe_customer_id on companies if needed
  const customerId = typeof subscription.customer === 'string'
    ? subscription.customer
    : subscription.customer?.id;
  if (customerId && !prev?.stripe_customer_id) {
    patch.stripe_customer_id = customerId;
  }

  const { error } = await supabase.from('companies').update(patch).eq('id', companyId);
  if (error) return { ok: false, wasFirstActivation, patch, error: error.message };

  // Write snapshot so drift detection knows Stripe was just verified
  await supabase.from('company_stripe_snapshot').upsert({
    company_id: companyId,
    last_seen_subscription_id: isTerminalStatus(status) ? null : subscription.id,
    last_seen_status: status,
    last_seen_customer_id: customerId ?? null,
    snapshot_at: now,
    sync_ok: true,
  }, { onConflict: 'company_id' });

  return { ok: true, wasFirstActivation, patch };
}
