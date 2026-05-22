/**
 * MRR helpers — manual billing.
 * billing_mrr is computed from the active subscription join (subscriptions × pricing_plans).
 * A non-null billing_mrr means there is an active subscription contributing to MRR.
 */

export interface MrrCompany {
  status: string;
  billing_mrr: number | null;
}

export const hasActiveSubscription = (c: MrrCompany): boolean =>
  c.billing_mrr !== null;

export const computeTotalMrr = (companies: MrrCompany[]): number =>
  companies
    .filter(hasActiveSubscription)
    .reduce((sum, c) => sum + (c.billing_mrr ?? 0), 0);

export const formatCompanyMrr = (
  c: Pick<MrrCompany, 'billing_mrr'>,
  formatter: (v: number) => string,
): string => {
  if (c.billing_mrr === null) return '—';
  return formatter(c.billing_mrr);
};
