import { describe, it, expect } from 'vitest';
import {
  mapCompanyStatus,
  isBillableStatus,
  isTerminalStatus,
  computeBilling,
  buildCompanyPatch,
  type SubscriptionLike,
} from '../stripeSync';

function makeSub(overrides: Partial<SubscriptionLike> = {}, itemOverrides: Partial<SubscriptionLike['items']['data'][0]['price']> = {}, qty = 3): SubscriptionLike {
  return {
    id: 'sub_test',
    status: 'active',
    customer: 'cus_test',
    cancel_at_period_end: false,
    current_period_end: 1900000000,
    items: {
      data: [{
        quantity: qty,
        price: { unit_amount: 5995, product: 'prod_X', recurring: { interval: 'month' }, ...itemOverrides },
      }],
    },
    ...overrides,
  };
}

describe('mapCompanyStatus', () => {
  it('maps active/trialing → active', () => {
    expect(mapCompanyStatus('active')).toBe('active');
    expect(mapCompanyStatus('trialing')).toBe('active');
  });
  it('maps past_due/unpaid/canceled/incomplete_expired → suspended', () => {
    expect(mapCompanyStatus('past_due')).toBe('suspended');
    expect(mapCompanyStatus('unpaid')).toBe('suspended');
    expect(mapCompanyStatus('canceled')).toBe('suspended');
    expect(mapCompanyStatus('incomplete_expired')).toBe('suspended');
  });
  it('returns null for incomplete/paused/unknown', () => {
    expect(mapCompanyStatus('incomplete')).toBeNull();
    expect(mapCompanyStatus('paused')).toBeNull();
    expect(mapCompanyStatus('weird')).toBeNull();
  });
});

describe('isBillableStatus / isTerminalStatus', () => {
  it('only active/trialing are billable', () => {
    expect(isBillableStatus('active')).toBe(true);
    expect(isBillableStatus('trialing')).toBe(true);
    expect(isBillableStatus('past_due')).toBe(false);
    expect(isBillableStatus('canceled')).toBe(false);
  });
  it('canceled and incomplete_expired are terminal', () => {
    expect(isTerminalStatus('canceled')).toBe(true);
    expect(isTerminalStatus('incomplete_expired')).toBe(true);
    expect(isTerminalStatus('past_due')).toBe(false);
    expect(isTerminalStatus('active')).toBe(false);
  });
});

describe('computeBilling', () => {
  it('monthly: MRR = unit * qty / 100', () => {
    const sub = makeSub({}, { unit_amount: 5995 }, 4);
    const b = computeBilling(sub);
    expect(b.billingCycle).toBe('monthly');
    expect(b.pricePerUnitMonthly).toBeCloseTo(59.95);
    expect(b.mrr).toBeCloseTo(239.8);
    expect(b.arr).toBeCloseTo(2877.6);
    expect(b.vehicleCount).toBe(4);
  });
  it('yearly: divides unit_amount by 12 for monthly equivalent', () => {
    const sub = makeSub({}, { unit_amount: 71940, recurring: { interval: 'year' } }, 1);
    const b = computeBilling(sub);
    expect(b.billingCycle).toBe('yearly');
    expect(b.pricePerUnitMonthly).toBeCloseTo(59.95);
    expect(b.mrr).toBeCloseTo(59.95);
  });
});

describe('buildCompanyPatch', () => {
  const NOW = '2026-05-13T12:00:00.000Z';

  it('first activation sets billing_activated_at', () => {
    const patch = buildCompanyPatch({
      subscription: makeSub({ status: 'active' }),
      tierName: 'APEX Team',
      now: NOW,
      previousActivatedAt: null,
    });
    expect(patch.wasFirstActivation).toBe(true);
    expect(patch.billing_activated_at).toBe(NOW);
    expect(patch.status).toBe('active');
    expect(patch.subscription_status).toBe('active');
    expect(patch.stripe_subscription_id).toBe('sub_test');
    expect(patch.billing_mrr).toBeGreaterThan(0);
  });

  it('subsequent active update does NOT overwrite billing_activated_at', () => {
    const patch = buildCompanyPatch({
      subscription: makeSub({ status: 'active' }),
      tierName: 'APEX Team',
      now: NOW,
      previousActivatedAt: '2026-01-01T00:00:00.000Z',
    });
    expect(patch.wasFirstActivation).toBe(false);
    expect(patch.billing_activated_at).toBeUndefined();
  });

  it('past_due keeps stripe_subscription_id and billing fields, suspends status', () => {
    const patch = buildCompanyPatch({
      subscription: makeSub({ status: 'past_due' }),
      tierName: 'APEX Team',
      now: NOW,
      previousActivatedAt: NOW,
    });
    expect(patch.status).toBe('suspended');
    expect(patch.subscription_status).toBe('past_due');
    expect(patch.stripe_subscription_id).toBe('sub_test');
    expect(patch.billing_mrr).toBeNull(); // not billable
    expect(patch.billing_plan_name).toBeNull();
  });

  it('canceled clears all billing fields and stripe_subscription_id', () => {
    const patch = buildCompanyPatch({
      subscription: makeSub({ status: 'canceled' }),
      tierName: 'APEX Team',
      now: NOW,
      previousActivatedAt: NOW,
    });
    expect(patch.status).toBe('suspended');
    expect(patch.stripe_subscription_id).toBeNull();
    expect(patch.billing_mrr).toBeNull();
    expect(patch.billing_plan_name).toBeNull();
    expect(patch.cancel_at_period_end).toBe(false);
    expect(patch.current_period_end).toBeNull();
  });

  it('incomplete_expired is terminal: clears billing', () => {
    const patch = buildCompanyPatch({
      subscription: makeSub({ status: 'incomplete_expired' }),
      tierName: 'APEX Team',
      now: NOW,
      previousActivatedAt: NOW,
    });
    expect(patch.stripe_subscription_id).toBeNull();
    expect(patch.billing_mrr).toBeNull();
  });

  it('cancel_at_period_end propagates while still active', () => {
    const patch = buildCompanyPatch({
      subscription: makeSub({ status: 'active', cancel_at_period_end: true }),
      tierName: 'APEX Team',
      now: NOW,
      previousActivatedAt: NOW,
    });
    expect(patch.cancel_at_period_end).toBe(true);
    expect(patch.billing_mrr).toBeGreaterThan(0); // MRR still counted until period ends
  });

  it('trialing is billable and counts toward MRR', () => {
    const patch = buildCompanyPatch({
      subscription: makeSub({ status: 'trialing' }),
      tierName: 'APEX Team',
      now: NOW,
      previousActivatedAt: null,
    });
    expect(patch.status).toBe('active');
    expect(patch.subscription_status).toBe('trialing');
    expect(patch.billing_mrr).toBeGreaterThan(0);
    expect(patch.wasFirstActivation).toBe(true);
  });

  it('incomplete keeps status untouched (returns no status field)', () => {
    const patch = buildCompanyPatch({
      subscription: makeSub({ status: 'incomplete' }),
      tierName: 'APEX Team',
      now: NOW,
      previousActivatedAt: null,
    });
    expect(patch.status).toBeUndefined();
    expect(patch.subscription_status).toBe('incomplete');
    expect(patch.billing_mrr).toBeNull();
  });
});
