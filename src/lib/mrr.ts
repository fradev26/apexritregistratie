/**
 * MRR helpers — only count/show MRR when a real Stripe subscription is linked.
 * A `billing_mrr` value alone is not enough; without `stripe_subscription_id`
 * the row represents a *projected* plan choice, not actual recurring revenue.
 */

export interface MrrCompany {
  status: string;
  billing_mrr: number | null;
  stripe_subscription_id: string | null;
}

export const hasActiveSubscription = (c: MrrCompany): boolean =>
  c.status === 'active' && !!c.stripe_subscription_id && c.billing_mrr !== null;

export const computeTotalMrr = (companies: MrrCompany[]): number =>
  companies
    .filter(hasActiveSubscription)
    .reduce((sum, c) => sum + (c.billing_mrr ?? 0), 0);

export const formatCompanyMrr = (
  c: Pick<MrrCompany, 'billing_mrr' | 'stripe_subscription_id'>,
  formatter: (v: number) => string,
): string => {
  if (!c.stripe_subscription_id || c.billing_mrr === null) return '—';
  return formatter(c.billing_mrr);
};
