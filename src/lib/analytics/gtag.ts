import { isNative } from '@/lib/native';
import { hasMarketingConsent, readConsent, type ConsentPreferences } from './consent';
import { captureLandingAttribution, clearAttribution, persistAttribution } from './attribution';
export const GOOGLE_TAG_ID = 'AW-18011519566';
const SRC = `https://www.googletagmanager.com/gtag/js?id=${GOOGLE_TAG_ID}`;
declare global { interface Window { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void } }
let loaded = false; let initialized = false;
const sentThisSession = new Set<string>();
function queue(...args: unknown[]): void {
  if (isNative()) return;
  window.dataLayer = window.dataLayer || [];
  // eslint-disable-next-line prefer-rest-params
  window.gtag = window.gtag || function () { window.dataLayer?.push(arguments); };
  window.gtag(...args);
}
/** Consent Mode v2 (advanced): the tag always loads on web, exactly once; consent state decides what Google may store/send. */
export function loadGoogleTag(): void {
  if (isNative() || loaded) return;
  loaded = true;
  if (!document.querySelector(`script[src="${SRC}"]`)) {
    const script = document.createElement('script'); script.async = true; script.src = SRC; document.head.appendChild(script);
  }
  queue('js', new Date());
  queue('config', GOOGLE_TAG_ID, { allow_ad_personalization_signals: false });
}
export function removeGoogleCookies(): void {
  if (isNative()) return;
  for (const name of ['_gcl_au','_gcl_aw','_gcl_gb','_gcl_dc']) {
    for (const domain of ['', `; domain=${window.location.hostname}`, '; domain=.apextracker.be']) {
      document.cookie = `${name}=; Max-Age=0; path=/${domain}; SameSite=Lax`;
    }
  }
}
export function updateConsent(prefs: ConsentPreferences | null): void {
  if (isNative()) return;
  const marketing = prefs?.marketing === true && hasMarketingConsent();
  const analytics = prefs?.analytics === true && readConsent()?.analytics === true;
  queue('consent','update', { ad_storage: marketing ? 'granted':'denied', ad_user_data: marketing ? 'granted':'denied', ad_personalization: marketing ? 'granted':'denied', analytics_storage: analytics ? 'granted':'denied', functionality_storage: 'granted', security_storage: 'granted' });
  if (marketing) persistAttribution(); else { removeGoogleCookies(); clearAttribution(); }
}
export function trackConversion(sendTo: string, opts?: { transactionId?: string; dedupeKey?: string; value?: number; currency?: string }): void {
  if (isNative()) return;
  if (opts?.dedupeKey) {
    const key = `apex_conv_${opts.dedupeKey}`;
    if (sentThisSession.has(key)) return;
    sentThisSession.add(key);
    // Persistent dedupe storage only with marketing consent; otherwise the in-memory set covers this session.
    if (hasMarketingConsent()) {
      try { if (localStorage.getItem(key)) return; localStorage.setItem(key, '1'); } catch { /* memory fallback */ }
    }
  }
  const hasValue = typeof opts?.value === 'number' && Number.isFinite(opts.value) && !!opts.currency;
  queue('event','conversion', { send_to: sendTo, ...(opts?.transactionId ? { transaction_id: opts.transactionId } : {}), ...(hasValue ? { value: opts!.value, currency: opts!.currency } : {}) });
}
/** SPA navigation: the config call only sends the initial page_view, so client-side route changes report their own. */
export function trackPageView(loc: Pick<Location, 'pathname' | 'search' | 'href'> = window.location): void {
  if (isNative()) return;
  queue('event', 'page_view', { page_location: loc.href, page_path: loc.pathname + loc.search, page_title: document.title, send_to: GOOGLE_TAG_ID });
}
export function initializeAds(): void {
  if (isNative()) return;
  if (initialized) return; initialized = true;
  captureLandingAttribution();
  const apply = () => updateConsent(readConsent());
  // Order: index.html defaults -> stored consent update (if any) -> js -> config.
  // Do not discard pending landing attribution before the initial visitor has chosen.
  const prefs = readConsent();
  if (prefs) updateConsent(prefs);
  loadGoogleTag();
  window.addEventListener('storage', event => { if (event.key === 'apex_cookie_consent' || event.key === null) apply(); });
  window.addEventListener('focus', () => { if (!readConsent()) { removeGoogleCookies(); try { localStorage.removeItem('apex_attribution'); } catch { /* unavailable */ } } });
  // A regular expiry check avoids the browser's 32-bit timeout limit for six-month waits.
  setInterval(() => { if (!readConsent()) { removeGoogleCookies(); try { localStorage.removeItem('apex_attribution'); } catch { /* unavailable */ } } }, 60000);
}
