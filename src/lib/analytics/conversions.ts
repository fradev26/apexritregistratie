import { isNative } from '@/lib/native';
import { trackConversion } from './gtag';

/** Google Ads conversion labels (send_to). Single source; never hardcode elsewhere. */
export const CONVERSIONS = {
  trialStarted: 'AW-18011519566/jYB5CIOgnqsdEM70x4xD',
  registrationCompleted: 'AW-18011519566/0QxwCI-anqsdEM70x4xD',
  demoRequested: 'AW-18011519566/do2UCICgnqsdEM70x4xD',
  contactSubmitted: 'AW-18011519566/fWVyCIagnqsdEM70x4xD',
  paidSubscriptionStarted: 'AW-18011519566/ZhELCMnZsYccEM70x4xD',
  /** Google Ads action "Klik op WhatsApp" (created as "Klik op telefoonnummer"; WhatsApp is the only contact channel). */
  contactClick: 'AW-18011519566/QYJ9COHmyMIdEM70x4xD',
  /** Google Ads action "Aanvraag opstartbegeleiding" (category Offerte aanvragen, secondary). */
  startupRequest: 'AW-18011519566/odnLCK_Fx8MdEM70x4xD',
} as const;

/** Sessions that must never count as advertising conversions. */
export interface ConversionContext { isAdminPreview?: boolean; isPlatformAdmin?: boolean; isDemoCompany?: boolean }
const suppressed = (ctx?: ConversionContext) => isNative() || !!ctx?.isAdminPreview || !!ctx?.isPlatformAdmin || !!ctx?.isDemoCompany;

/** App surfaces (see SubdomainRouter) contain customer/driver phone numbers and are never advertising context. */
const APP_SUBDOMAINS = ['driver', 'manager', 'admin'];
const APP_PATH_PREFIXES = ['/manager', '/admin', '/driver', '/crm', '/book', '/forgot-password', '/reset-password', '/unsubscribe'];
export function isPublicMarketingLocation(loc: Pick<Location, 'hostname' | 'pathname' | 'search'> = window.location): boolean {
  if (APP_SUBDOMAINS.some((s) => loc.hostname.toLowerCase().startsWith(s + '.'))) return false;
  const forced = new URLSearchParams(loc.search).get('subdomain');
  if (forced && APP_SUBDOMAINS.includes(forced)) return false;
  const path = loc.pathname.toLowerCase();
  return !APP_PATH_PREFIXES.some((p) => path === p || path.startsWith(p + '/'));
}

const brusselsDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(new Date());

/** Click on a public WhatsApp (or tel:) contact link — at most once per day (Europe/Brussels) via the shared gtag dedupe. */
export function trackContactClick(loc: Pick<Location, 'hostname' | 'pathname' | 'search'> = window.location): void {
  if (suppressed() || !isPublicMarketingLocation(loc)) return;
  trackConversion(CONVERSIONS.contactClick, { dedupeKey: 'contact_' + brusselsDay(), value: 1, currency: 'EUR' });
}

/** WhatsApp request for startup assistance (licence dossier) — its own action, at most once per day; never also counted as contactClick. */
export function trackStartupRequest(loc: Pick<Location, 'hostname' | 'pathname' | 'search'> = window.location): void {
  if (suppressed() || !isPublicMarketingLocation(loc)) return;
  trackConversion(CONVERSIONS.startupRequest, { dedupeKey: 'startup_' + brusselsDay(), value: 1, currency: 'EUR' });
}

/** The startup-assistance landing page: every WhatsApp click there is a startup request. */
const STARTUP_PATHS = ['/taxibedrijf-starten'];
export function isStartupRequestLink(link: Element, loc: Pick<Location, 'pathname'> = window.location): boolean {
  if (/^tel:/i.test(link.getAttribute('href') ?? '')) return false;
  if (link.getAttribute('data-whatsapp-topic') === 'startup') return true;
  const path = loc.pathname.toLowerCase().replace(/\/+$/, '');
  return STARTUP_PATHS.includes(path);
}

const CONTACT_LINK_SELECTOR = 'a[href^="tel:" i], a[href^="https://wa.me/" i], a[href^="https://api.whatsapp.com/" i]';
let contactListenerInstalled = false;
/** One delegated, passive, capture-phase listener: never blocks or delays the dialer. */
export function installContactClickTracking(): void {
  if (isNative() || contactListenerInstalled || typeof document === 'undefined') return;
  contactListenerInstalled = true;
  document.addEventListener('click', (event) => {
    const link = event.target instanceof Element ? event.target.closest(CONTACT_LINK_SELECTOR) : null;
    if (!link) return;
    if (isStartupRequestLink(link)) trackStartupRequest();
    else trackContactClick();
  }, { capture: true, passive: true });
}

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
