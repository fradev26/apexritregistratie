import { PRICING_TIERS, type TierKey } from '@/config/pricing';

export interface SignupPlan { plan: TierKey; billing: 'monthly' | 'yearly' }

export function readSignupPlan(params: URLSearchParams): SignupPlan {
  const candidate = params.get('plan');
  const plan: TierKey = candidate === 'starter' || candidate === 'professional' || candidate === 'enterprise' ? candidate : 'team';
  return { plan, billing: params.get('billing') === 'yearly' || params.get('billing') === 'annual' ? 'yearly' : 'monthly' };
}

export function signupVehicleCount(plan: TierKey): number { return PRICING_TIERS[plan].minVehicles; }

export function normalizeKbo(input: string): string {
  return input.trim().replace(/^BE\s*/i, '').replace(/[.\s]/g, '');
}

export function formatPrice(value: number, language: string): string {
  return value.toLocaleString(language.startsWith('en') ? 'en-GB' : language.startsWith('fr') ? 'fr-BE' : 'nl-BE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}