/**
 * Source of truth (edge function mirror) — keep in sync with src/config/pricing.ts
 * Stripe price IDs are mapped here per tier and cycle.
 */

export type TierKey = 'starter' | 'team' | 'professional' | 'enterprise';

export interface PricingTier {
  key: TierKey;
  name: string;
  monthly: number;
  minVehicles: number;
  maxVehicles: number | null;
  stripeMonthlyPriceId: string;
  stripeYearlyPriceId: string;
  stripeProductId: string;
}

export const PRICING_TIERS: Record<TierKey, PricingTier> = {
  starter: {
    key: 'starter', name: 'APEX Starter', monthly: 69.95,
    minVehicles: 1, maxVehicles: 1,
    stripeMonthlyPriceId: 'price_1Sv2W7JTaFwog6N1TkSzFoW8',
    stripeYearlyPriceId:  'price_1TORVOJTaFwog6N1N2OoKZuW',
    stripeProductId:      'prod_Tso8ivbCXZTimr',
  },
  team: {
    key: 'team', name: 'APEX Team', monthly: 59.95,
    minVehicles: 2, maxVehicles: 5,
    stripeMonthlyPriceId: 'price_1Sv2WaJTaFwog6N1LWeInKwB',
    stripeYearlyPriceId:  'price_1TORWrJTaFwog6N1lFloCqa0',
    stripeProductId:      'prod_Tso8mbwkMJr1Qv',
  },
  professional: {
    key: 'professional', name: 'APEX Professional', monthly: 49.95,
    minVehicles: 6, maxVehicles: 10,
    stripeMonthlyPriceId: 'price_1Sv2WgJTaFwog6N1qxX7uA9Z',
    stripeYearlyPriceId:  'price_1TORXCJTaFwog6N1F3WRV9Xg',
    stripeProductId:      'prod_Tso8lHZKC8JlUG',
  },
  enterprise: {
    key: 'enterprise', name: 'APEX Enterprise', monthly: 39.95,
    minVehicles: 11, maxVehicles: null,
    stripeMonthlyPriceId: 'price_1Sv2WhJTaFwog6N1PxqR2Dht',
    stripeYearlyPriceId:  'price_1TORZFJTaFwog6N1hTiirfYd',
    stripeProductId:      'prod_Tso8dsZo9jLtRA',
  },
};

export const YEARLY_DISCOUNT = 0.10;

export const TIER_LIST: PricingTier[] = [
  PRICING_TIERS.starter,
  PRICING_TIERS.team,
  PRICING_TIERS.professional,
  PRICING_TIERS.enterprise,
];

// Map Stripe product ID -> tier name (used by stripe-webhook)
export const PRODUCT_TO_TIER: Record<string, string> = Object.fromEntries(
  TIER_LIST.map(t => [t.stripeProductId, t.name])
);

export function getTierByVehicleCount(count: number): PricingTier {
  if (count <= 1) return PRICING_TIERS.starter;
  if (count <= 5) return PRICING_TIERS.team;
  if (count <= 10) return PRICING_TIERS.professional;
  return PRICING_TIERS.enterprise;
}
