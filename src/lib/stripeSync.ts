/**
 * Pure helpers for Stripe subscription → companies mapping.
 * Mirrored 1:1 in supabase/functions/_shared/stripe-sync.ts (Deno).
 * Update both files together.
 */

export type StripeSubscriptionStatus =
  | 'active'
  | 'trialing'
  | 'past_due'
  | 'unpaid'
  | 'canceled'
  | 'incomplete'
  | 'incomplete_expired'
  | 'paused';

export type CompanyStatus = 'draft' | 'active' | 'suspended';

/** Map Stripe subscription status → companies.status. Returns null if status should NOT be mutated. */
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
    case 'incomplete':
    case 'paused':
      return null;
    default:
      return null;
  }
}

/** True iff this Stripe status counts as a billable, MRR-bearing subscription. */
export function isBillableStatus(s: string | null | undefined): boolean {
  return s === 'active' || s === 'trialing';
}

/** Status that should clear ALL billing fields (subscription is over). */
export function isTerminalStatus(s: string | null | undefined): boolean {
  return s === 'canceled' || s === 'incomplete_expired';
}

export interface SubscriptionItemLike {
  quantity?: number | null;
  price: {
    unit_amount?: number | null;
    product?: string | { id: string } | null;
    recurring?: { interval?: string | null } | null;
  };
}

export interface SubscriptionLike {
  id: string;
  status: string;
  cancel_at_period_end?: boolean | null;
  current_period_end?: number | null;
  trial_end?: number | null;
  customer: string | { id: string };
  metadata?: Record<string, string> | null;
  items: { data: SubscriptionItemLike[] };
}

export interface ComputedBilling {
  vehicleCount: number;
  pricePerUnitMonthly: number;
  mrr: number;
  arr: number;
  billingCycle: 'monthly' | 'yearly';
  productId: string | null;
  unitAmountCents: number;
}

/** Pure: compute MRR/ARR from a Stripe subscription item. */
export function computeBilling(sub: SubscriptionLike): ComputedBilling {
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
  const rawProduct = item?.price?.product;
  const productId = typeof rawProduct === 'string' ? rawProduct : rawProduct?.id ?? null;
  return { vehicleCount, pricePerUnitMonthly, mrr, arr, billingCycle, productId, unitAmountCents };
}

export interface CompanyUpdatePatch {
  status?: CompanyStatus;
  subscription_status: string;
  stripe_subscription_id: string | null;
  cancel_at_period_end: boolean;
  current_period_end: string | null;
  billing_plan_name: string | null;
  billing_vehicle_count: number | null;
  billing_price_per_unit: number | null;
  billing_mrr: number | null;
  billing_cycle: string | null;
  billing_activated_at?: string;
  last_stripe_sync_at: string;
  updated_at: string;
}

export interface BuildPatchInput {
  subscription: SubscriptionLike;
  tierName: string | null;
  /** ISO timestamp, defaults to new Date().toISOString() */
  now?: string;
  /** previous billing_activated_at on the company; new welcome email gated on null */
  previousActivatedAt?: string | null;
}

/**
 * Pure: build the patch to apply to companies for a given Stripe subscription.
 * Terminal statuses clear billing fields.
 */
export function buildCompanyPatch(input: BuildPatchInput): CompanyUpdatePatch & { wasFirstActivation: boolean } {
  const { subscription, tierName } = input;
  const now = input.now ?? new Date().toISOString();
  const status = subscription.status;
  const billing = computeBilling(subscription);
  const mappedStatus = mapCompanyStatus(status);

  const cancel_at_period_end = !!subscription.cancel_at_period_end;
  const current_period_end = subscription.current_period_end
    ? new Date(subscription.current_period_end * 1000).toISOString()
    : null;

  if (isTerminalStatus(status)) {
    return {
      status: mappedStatus ?? 'suspended',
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
      wasFirstActivation: false,
    };
  }

  const billable = isBillableStatus(status);
  const wasFirstActivation = billable && !input.previousActivatedAt;

  const patch: CompanyUpdatePatch & { wasFirstActivation: boolean } = {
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
    wasFirstActivation,
  };

  if (mappedStatus) {
    patch.status = mappedStatus;
  }
  if (wasFirstActivation) {
    patch.billing_activated_at = now;
  }

  return patch;
}
