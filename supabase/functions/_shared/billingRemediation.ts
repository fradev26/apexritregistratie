export function checkoutOptions(withoutTrial: boolean) {
  return withoutTrial ? {} : { trial_period_days: 7, trial_settings: { end_behavior: { missing_payment_method: 'cancel' as const } } };
}
export function liveCustomerId(id: string | null): string | null {
  return id?.startsWith('cus_test') ? null : id;
}
export function verifiedRemediation(sub: { id: string; livemode: boolean; status: string; metadata?: Record<string, string> | null }): boolean {
  return sub.livemode && sub.metadata?.billing_remediation === 'true' && !sub.id.startsWith('sub_test') && ['active', 'trialing', 'past_due'].includes(sub.status);
}