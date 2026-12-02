import { describe, expect, it } from 'vitest';
import { cancellationEnd, decideCancellation } from '../../../supabase/functions/_shared/cancellation';

const sub = (status: string, extra: Record<string, unknown> = {}) => ({
  status,
  cancel_at_period_end: false,
  items: { data: [{ current_period_end: 1_800_000_000 }] },
  ...extra,
});

describe('customer cancellation decision (Stripe)', () => {
  it('schedules an active subscription at the end of the paid period', () => {
    expect(decideCancellation(sub('active'))).toEqual({ action: 'schedule', endsAt: 1_800_000_000 });
  });
  it('stops a trial at the trial end, before the first charge', () => {
    expect(decideCancellation(sub('trialing', { trial_end: 1_799_000_000 }))).toEqual({ action: 'schedule', endsAt: 1_799_000_000 });
  });
  it('is idempotent when already scheduled', () => {
    expect(decideCancellation(sub('active', { cancel_at_period_end: true }))).toEqual({ action: 'already_scheduled', endsAt: 1_800_000_000 });
  });
  it('refuses with an unpaid invoice, after cancellation and for odd states', () => {
    expect(decideCancellation(sub('past_due'))).toEqual({ action: 'refuse', reason: 'unpaid_invoice' });
    expect(decideCancellation(sub('unpaid'))).toEqual({ action: 'refuse', reason: 'unpaid_invoice' });
    expect(decideCancellation(sub('canceled'))).toEqual({ action: 'refuse', reason: 'already_cancelled' });
    expect(decideCancellation(sub('incomplete'))).toEqual({ action: 'refuse', reason: 'not_cancellable' });
  });
  it('falls back to the top-level period end', () => {
    expect(cancellationEnd({ status: 'active', cancel_at_period_end: false, current_period_end: 42, items: { data: [] } })).toBe(42);
  });
});
