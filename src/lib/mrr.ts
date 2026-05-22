/**
 * MRR helpers — manual billing: MRR is recognized when company is active and billing_mrr is set.
 */

export interface MrrCompany {
  status: string;
  billing_mrr: number | null;
}

export const hasActiveSubscription = (c: MrrCompany): boolean =>
  c.status === 'active' && c.billing_mrr !== null;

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
