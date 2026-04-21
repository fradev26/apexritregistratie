/**
 * Single source of truth for APEX Tracker pricing.
 *
 * ⚠️ Wijzig hier én in:
 *   - supabase/functions/_shared/pricing.ts (spiegel voor edge functions)
 *   - DB tabel pricing_plans (price_per_vehicle)
 *   - Stripe (via verify-pricing-sync edge function)
 */

export type TierKey = 'starter' | 'team' | 'professional' | 'enterprise';

export interface PricingTier {
  key: TierKey;
  monthly: number;          // EUR per voertuig per maand, excl. BTW
  minVehicles: number;
  maxVehicles: number | null;
}

export const PRICING_TIERS: Record<TierKey, PricingTier> = {
  starter:      { key: 'starter',      monthly: 69.95, minVehicles: 1,  maxVehicles: 1   },
  team:         { key: 'team',         monthly: 59.95, minVehicles: 2,  maxVehicles: 5   },
  professional: { key: 'professional', monthly: 49.95, minVehicles: 6,  maxVehicles: 10  },
  enterprise:   { key: 'enterprise',   monthly: 39.95, minVehicles: 11, maxVehicles: null },
};

export const YEARLY_DISCOUNT = 0.10;

export const TIER_LIST: PricingTier[] = [
  PRICING_TIERS.starter,
  PRICING_TIERS.team,
  PRICING_TIERS.professional,
  PRICING_TIERS.enterprise,
];

export function getYearlyMonthlyEquivalent(monthly: number): number {
  return Math.round(monthly * (1 - YEARLY_DISCOUNT) * 100) / 100;
}

export function getTierByVehicleCount(count: number): PricingTier {
  if (count <= 1) return PRICING_TIERS.starter;
  if (count <= 5) return PRICING_TIERS.team;
  if (count <= 10) return PRICING_TIERS.professional;
  return PRICING_TIERS.enterprise;
}
