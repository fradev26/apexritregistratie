import { describe, it, expect } from 'vitest';
import {
  computeTotalMrr,
  formatCompanyMrr,
  hasActiveSubscription,
  type MrrCompany,
} from '@/lib/mrr';

const fmt = (v: number) => `€ ${v.toFixed(2)}`;

const make = (overrides: Partial<MrrCompany> = {}): MrrCompany => ({
  status: 'active',
  billing_mrr: 69.95,
  stripe_subscription_id: 'sub_123',
  ...overrides,
});

describe('mrr helpers', () => {
  describe('hasActiveSubscription', () => {
    it('is true only with active status + stripe_subscription_id + billing_mrr', () => {
      expect(hasActiveSubscription(make())).toBe(true);
    });

    it('is false when stripe_subscription_id is null (plan chosen but not paying)', () => {
      expect(hasActiveSubscription(make({ stripe_subscription_id: null }))).toBe(false);
    });

    it('is false when status is not active', () => {
      expect(hasActiveSubscription(make({ status: 'suspended' }))).toBe(false);
    });

    it('is false when billing_mrr is null', () => {
      expect(hasActiveSubscription(make({ billing_mrr: null }))).toBe(false);
    });
  });

  describe('computeTotalMrr', () => {
    it('sums only companies with a real Stripe subscription', () => {
      const companies: MrrCompany[] = [
        make({ billing_mrr: 70 }), // counts
        make({ billing_mrr: 500 }), // counts
        make({ billing_mrr: 100, stripe_subscription_id: null }), // excluded
        make({ billing_mrr: 999, status: 'suspended' }), // excluded
        make({ billing_mrr: null }), // excluded
      ];
      expect(computeTotalMrr(companies)).toBe(570);
    });

    it('returns 0 when no company has an active subscription', () => {
      const companies: MrrCompany[] = [
        make({ billing_mrr: 70, stripe_subscription_id: null }),
        make({ billing_mrr: 500, stripe_subscription_id: null }),
      ];
      expect(computeTotalMrr(companies)).toBe(0);
    });

    it('returns 0 for an empty list', () => {
      expect(computeTotalMrr([])).toBe(0);
    });
  });

  describe('formatCompanyMrr', () => {
    it('formats the amount when subscription is active', () => {
      expect(formatCompanyMrr({ billing_mrr: 69.95, stripe_subscription_id: 'sub_1' }, fmt))
        .toBe('€ 69.95');
    });

    it('returns "—" when stripe_subscription_id is missing (plan-only)', () => {
      expect(formatCompanyMrr({ billing_mrr: 69.95, stripe_subscription_id: null }, fmt))
        .toBe('—');
    });

    it('returns "—" when billing_mrr is null', () => {
      expect(formatCompanyMrr({ billing_mrr: null, stripe_subscription_id: 'sub_1' }, fmt))
        .toBe('—');
    });

    it('returns "—" when both are missing', () => {
      expect(formatCompanyMrr({ billing_mrr: null, stripe_subscription_id: null }, fmt))
        .toBe('—');
    });
  });
});
