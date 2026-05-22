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
  ...overrides,
});

describe('mrr helpers (manual billing)', () => {
  describe('hasActiveSubscription', () => {
    it('is true when billing_mrr is set', () => {
      expect(hasActiveSubscription(make())).toBe(true);
    });
    it('is false when billing_mrr is null', () => {
      expect(hasActiveSubscription(make({ billing_mrr: null }))).toBe(false);
    });
  });

  describe('computeTotalMrr', () => {
    it('sums all companies with billing_mrr', () => {
      const companies: MrrCompany[] = [
        make({ billing_mrr: 70 }),
        make({ billing_mrr: 500 }),
        make({ billing_mrr: null }),
      ];
      expect(computeTotalMrr(companies)).toBe(570);
    });
    it('returns 0 for empty list', () => {
      expect(computeTotalMrr([])).toBe(0);
    });
  });


  describe('formatCompanyMrr', () => {
    it('formats when billing_mrr set', () => {
      expect(formatCompanyMrr({ billing_mrr: 69.95 }, fmt)).toBe('€ 69.95');
    });
    it('returns "—" when null', () => {
      expect(formatCompanyMrr({ billing_mrr: null }, fmt)).toBe('—');
    });
  });
});
