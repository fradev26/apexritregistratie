import { isNative } from '@/lib/native';
import { trackConversion } from './gtag';

/** Google Ads conversion labels (send_to). Single source; never hardcode elsewhere. */
export const CONVERSIONS = {
  trialStarted: 'AW-18011519566/jYB5CIOgnqsdEM70x4xD',
  registrationCompleted: 'AW-18011519566/0QxwCI-anqsdEM70x4xD',
  demoRequested: 'AW-18011519566/do2UCICgnqsdEM70x4xD',
  contactSubmitted: 'AW-18011519566/fWVyCIagnqsdEM70x4xD',
  paidSubscriptionStarted: 'AW-18011519566/ZhELCMnZsYccEM70x4xD',
} as const;

/** Sessions that must never count as advertising conversions. */
export interface ConversionContext { isAdminPreview?: boolean; isPlatformAdmin?: boolean; isDemoCompany?: boolean }
const suppressed = (ctx?: ConversionContext) => isNative() || !!ctx?.isAdminPreview || !!ctx?.isPlatformAdmin || !!ctx?.isDemoCompany;

/** Fires only after the server confirmed the company registration. */
export function trackRegistrationCompleted(result: { success?: boolean; companyId?: string | null } | null, error: unknown, ctx?: ConversionContext): void {
  if (suppressed(ctx) || error || result?.success !== true || !result.companyId) return;
  trackConversion(CONVERSIONS.registrationCompleted, { transactionId: result.companyId, dedupeKey: 'reg_' + result.companyId });
}

/** Public contact form: exactly one of demo/contact per successful submission. */
export function trackPublicContactSubmitted(result: { success?: boolean; leadId?: string | null } | null, error: unknown, isDemoRequest: boolean, ctx?: ConversionContext): void {
  if (suppressed(ctx) || error || result?.success !== true) return;
  const label = isDemoRequest ? CONVERSIONS.demoRequested : CONVERSIONS.contactSubmitted;
  const prefix = isDemoRequest ? 'demo_' : 'contact_';
  trackConversion(label, result.leadId ? { transactionId: result.leadId, dedupeKey: prefix + result.leadId } : undefined);
}

export interface VerifiedCheckout { synced?: boolean; subscription_status?: string | null; subscription_id?: string | null }
export function trackVerifiedTrialCheckout(result: VerifiedCheckout | null, error: unknown, isAdminPreview = false): void {
  if (suppressed({ isAdminPreview })) return;
  if (error || result?.synced !== true || !['trialing','active'].includes(result.subscription_status ?? '') || !result.subscription_id) return;
  trackConversion(CONVERSIONS.trialStarted, { transactionId: result.subscription_id, dedupeKey: 'trial_' + result.subscription_id });
}

/** Server-synced company subscription as read from the database (Stripe webhook/reconcile). */
export interface ServerSubscription { subscription_status?: string | null; stripe_subscription_id?: string | null; billing_mrr?: number | null; is_demo?: boolean | null }
export function trackPaidSubscription(sub: ServerSubscription | null, error: unknown, ctx?: ConversionContext): void {
  if (suppressed({ ...ctx, isDemoCompany: ctx?.isDemoCompany || sub?.is_demo === true }) || error) return;
  const id = sub?.stripe_subscription_id;
  if (sub?.subscription_status !== 'active' || !id || id.startsWith('sub_test')) return;
  const mrr = Number(sub.billing_mrr);
  const value = Number.isFinite(mrr) && mrr > 0 ? Math.round(mrr * 100) / 100 : undefined;
  trackConversion(CONVERSIONS.paidSubscriptionStarted, { transactionId: id, dedupeKey: 'paid_' + id, ...(value !== undefined ? { value, currency: 'EUR' } : {}) });
}
