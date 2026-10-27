import { isNative } from '@/lib/native';
import { trackConversion } from './gtag';
export interface VerifiedCheckout { synced?: boolean; subscription_status?: string | null; subscription_id?: string | null }
export function trackVerifiedTrialCheckout(result: VerifiedCheckout | null, error: unknown, isAdminPreview = false): void {
  if (isNative()) return;
  if (error || isAdminPreview || result?.synced !== true || !['trialing','active'].includes(result.subscription_status ?? '') || !result.subscription_id) return;
  trackConversion('AW-18011519566/jYB5CIOgnqsdEM70x4xD', { transactionId: result.subscription_id, dedupeKey: 'trial_' + result.subscription_id });
}
