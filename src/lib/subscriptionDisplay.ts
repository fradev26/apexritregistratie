// Pure helpers that decide which subscription state the manager sees.
// Kept free of React so they can be unit-tested and reused.

export type SubscriptionCardState = 'trial' | 'trialStopped' | 'active' | 'activeCancelling' | 'manual';

/**
 * One clear state for the subscription card:
 * - a running trial never reads as "active, you pay automatically";
 * - a stopped trial or a cancelled subscription never mentions automatic payment.
 */
export function subscriptionCardState(input: {
  status: string | null | undefined;
  cancelAtPeriodEnd: boolean;
  isStripeBilled: boolean;
}): SubscriptionCardState {
  if (input.status === 'trialing') return input.cancelAtPeriodEnd ? 'trialStopped' : 'trial';
  if (input.cancelAtPeriodEnd) return 'activeCancelling';
  return input.isStripeBilled ? 'active' : 'manual';
}

export type CheckoutReturnMessage =
  | { key: 'manager.subscription.paymentMethodRegistered'; date: string }
  | { key: 'manager.subscription.paymentMethodRegisteredNoDate' }
  | { key: 'manager.subscription.paymentSuccess' };

/** Toast after returning from Stripe Checkout: during a trial nothing has been paid yet. */
export function checkoutReturnMessage(
  status: string | null | undefined,
  trialEndsAt: string | null | undefined,
  formatDate: (iso: string) => string,
): CheckoutReturnMessage {
  if (status !== 'trialing') return { key: 'manager.subscription.paymentSuccess' };
  if (trialEndsAt && !Number.isNaN(new Date(trialEndsAt).getTime())) {
    return { key: 'manager.subscription.paymentMethodRegistered', date: formatDate(trialEndsAt) };
  }
  return { key: 'manager.subscription.paymentMethodRegisteredNoDate' };
}

/** Long Belgian date in the UI language, Brussels time. */
export function formatBelgianDate(iso: string, language: string | undefined): string {
  const locale = language?.startsWith('fr') ? 'fr-BE' : language?.startsWith('en') ? 'en-GB' : 'nl-BE';
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Brussels',
  }).format(new Date(iso));
}
