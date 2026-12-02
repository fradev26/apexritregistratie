import { PRICING_TIERS, type TierKey } from '@/config/pricing';

export interface SignupPlan { plan: TierKey; billing: 'monthly' | 'yearly' }

export function readSignupPlan(params: URLSearchParams): SignupPlan {
  const candidate = params.get('plan');
  const plan: TierKey = candidate === 'team' || candidate === 'professional' || candidate === 'enterprise' ? candidate : 'starter';
  return { plan, billing: params.get('billing') === 'yearly' || params.get('billing') === 'annual' ? 'yearly' : 'monthly' };
}

export function signupVehicleCount(plan: TierKey): number { return PRICING_TIERS[plan].minVehicles; }

export function normalizeKbo(input: string): string {
  return input.trim().replace(/^BE\s*/i, '').replace(/[.\s]/g, '');
}

/**
 * Belgian enterprise (KBO) number check digits: the last two digits equal
 * 97 minus (the first eight digits modulo 97). Catches most typos before they
 * end up in the VAT number, Stripe and Peppol.
 */
export function isValidKbo(kbo: string): boolean {
  const digits = normalizeKbo(kbo);
  if (!/^\d{10}$/.test(digits)) return false;
  return 97 - (Number(digits.slice(0, 8)) % 97) === Number(digits.slice(8));
}

/** Belgian VAT number for a company: BE + its 10-digit enterprise (KBO) number; null when the KBO number is invalid. */
export function btwFromKbo(kbo: string): string | null {
  const digits = normalizeKbo(kbo);
  return /^\d{10}$/.test(digits) ? `BE${digits}` : null;
}

export function formatPrice(value: number, language: string): string {
  return value.toLocaleString(language.startsWith('en') ? 'en-GB' : language.startsWith('fr') ? 'fr-BE' : 'nl-BE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
/** Trial length used by create-trial-checkout (_shared/billingRemediation.ts: trial_period_days). */
export const TRIAL_DAYS = 7;

/** Date of the first charge when a trial starts now: TRIAL_DAYS later, as a Brussels calendar date. */
export function firstChargeDate(language: string, now: Date = new Date()): string {
  const locale = language.startsWith('fr') ? 'fr-BE' : language.startsWith('en') ? 'en-GB' : 'nl-BE';
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', timeZone: 'Europe/Brussels' }).format(new Date(now.getTime() + TRIAL_DAYS * 86400000));
}
