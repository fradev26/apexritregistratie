/** New subscriptions never get a trial (decision 10 Dec 2026); trials started earlier keep running in Stripe. */
export function checkoutOptions(_withoutTrial: boolean): Record<string, never> {
  return {};
}
export function liveCustomerId(id: string | null): string | null {
  return id?.startsWith('cus_test') ? null : id;
}
export function verifiedRemediation(sub: { id: string; livemode: boolean; status: string; metadata?: Record<string, string> | null }): boolean {
  return sub.livemode && sub.metadata?.billing_remediation === 'true' && !sub.id.startsWith('sub_test') && ['active', 'trialing', 'past_due'].includes(sub.status);
}