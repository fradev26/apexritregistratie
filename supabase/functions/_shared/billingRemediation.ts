export function checkoutOptions(withoutTrial: boolean) {
  return withoutTrial ? {} : { trial_period_days: 7, trial_settings: { end_behavior: { missing_payment_method: 'cancel' as const } } };
}
export function liveCustomerId(id: string | null): string | null {
  return id?.startsWith('cus_test') ? null : id;
}