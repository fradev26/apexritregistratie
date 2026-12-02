// Pure decision logic for a customer's own cancellation (no Deno/Stripe imports, so vitest can test it).
// A Stripe subscription is never cancelled immediately: it is set to cancel_at_period_end, so the
// customer keeps access until the end of the paid period (or of the trial) and is never charged again.
import { periodEnd } from './stripeReconciliation.ts';

export interface CancellableSubscription {
  status: string;
  cancel_at_period_end: boolean;
  trial_end?: number | null;
  current_period_end?: number;
  items: { data: { current_period_end?: number }[] };
}

export type CancelDecision =
  | { action: 'schedule'; endsAt: number | null }
  | { action: 'already_scheduled'; endsAt: number | null }
  | { action: 'refuse'; reason: 'already_cancelled' | 'unpaid_invoice' | 'not_cancellable' };

/** Moment the subscription stops: trial end while trialing, otherwise the end of the paid period. */
export function cancellationEnd(sub: CancellableSubscription): number | null {
  if (sub.status === 'trialing' && sub.trial_end) return sub.trial_end;
  return periodEnd(sub);
}

export function decideCancellation(sub: CancellableSubscription): CancelDecision {
  if (sub.status === 'canceled' || sub.status === 'incomplete_expired') {
    return { action: 'refuse', reason: 'already_cancelled' };
  }
  // Same rule as cancel_my_subscription: an open invoice is paid first.
  if (sub.status === 'past_due' || sub.status === 'unpaid') {
    return { action: 'refuse', reason: 'unpaid_invoice' };
  }
  if (sub.status !== 'active' && sub.status !== 'trialing') {
    return { action: 'refuse', reason: 'not_cancellable' };
  }
  if (sub.cancel_at_period_end) return { action: 'already_scheduled', endsAt: cancellationEnd(sub) };
  return { action: 'schedule', endsAt: cancellationEnd(sub) };
}
