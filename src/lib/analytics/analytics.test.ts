import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('@/lib/native', () => ({ isNative: vi.fn(() => false) }));
import { isNative } from '@/lib/native';
import { readConsent, saveConsent } from './consent';
const prefs = (marketing = true) => ({ version: 2 as const, essential: true as const, functional: true, analytics: true, marketing, timestamp: new Date().toISOString() });
beforeEach(() => { localStorage.clear(); document.head.innerHTML = ''; window.dataLayer = []; delete window.gtag; vi.mocked(isNative).mockReturnValue(false); vi.resetModules(); window.history.replaceState({}, '', '/'); });
describe('consent rules', () => {
  it('retains exactly the latest 20 consent choices', () => {
    for (let i = 0; i < 25; i++) saveConsent(prefs(i % 2 === 0), `choice-${i}`);
    const history = JSON.parse(localStorage.getItem('apex_cookie_consent_history') || '[]');
    expect(history).toHaveLength(20);
    expect(history[0].language).toBe('choice-5');
    expect(history[19].language).toBe('choice-24');
  });
  it('rejects legacy consent', () => { localStorage.setItem('apex_cookie_consent', JSON.stringify({ essential: true, functional: true })); expect(readConsent()).toBeNull(); });
  it('expires after six calendar months', () => { const p = prefs(); const d = new Date(); d.setMonth(d.getMonth()-6); d.setDate(d.getDate()-1); p.timestamp=d.toISOString(); saveConsent(p,'nl'); expect(readConsent()).toBeNull(); });
  it('preserves acceptance evidence after withdrawal', () => { saveConsent(prefs(),'nl'); saveConsent(prefs(false),'nl'); const history=JSON.parse(localStorage.getItem('apex_cookie_consent_history') || '[]'); expect(history.map((p: {marketing:boolean})=>p.marketing)).toEqual([true,false]); });
});
describe('advertising boundaries', () => {
  it('loads nothing without marketing consent', async () => { const {loadGoogleTag,trackConversion}=await import('./gtag'); loadGoogleTag(); trackConversion('AW-18011519566/fWVyCIagnqsdEM70x4xD'); expect(document.querySelector('script')).toBeNull(); expect(window.dataLayer).toEqual([]); });
  it('loads and configures once across repeated calls', async () => { saveConsent(prefs(),'nl'); const {loadGoogleTag}=await import('./gtag'); loadGoogleTag(); loadGoogleTag(); expect(document.querySelectorAll('script')).toHaveLength(1); expect(window.dataLayer?.filter((e)=>Array.from(e as unknown[])[0]==='config')).toHaveLength(1); });
  it('sends a signup only once with its transaction id using an arguments object', async () => { saveConsent(prefs(),'nl'); const {trackConversion}=await import('./gtag'); const to='AW-18011519566/0QxwCI-anqsdEM70x4xD'; trackConversion(to,{transactionId:'company-test',dedupeKey:'signup_company-test'}); trackConversion(to,{transactionId:'company-test',dedupeKey:'signup_company-test'}); expect(window.dataLayer).toHaveLength(1); expect(Object.prototype.toString.call(window.dataLayer?.[0])).toBe('[object Arguments]'); expect(Array.from(window.dataLayer?.[0] as IArguments)).toEqual(['event','conversion',{send_to:to,transaction_id:'company-test'}]); });
  it('does absolutely nothing on native', async () => { saveConsent(prefs(),'nl'); vi.mocked(isNative).mockReturnValue(true); const {initializeAds,loadGoogleTag,updateConsent,trackConversion}=await import('./gtag'); const {captureLandingAttribution,persistAttribution,getAttributionForSignup}=await import('./attribution'); initializeAds();loadGoogleTag();updateConsent(prefs());trackConversion('test');captureLandingAttribution();persistAttribution();expect(document.querySelector('script')).toBeNull();expect(window.dataLayer).toEqual([]);expect(getAttributionForSignup()).toBeNull();expect(localStorage.getItem('apex_attribution')).toBeNull(); });
  it('never sends after withdrawal and removes local attribution/cookies', async () => { saveConsent(prefs(),'nl'); localStorage.setItem('apex_attribution','{}'); document.cookie='_gcl_au=test; path=/'; const {updateConsent,trackConversion}=await import('./gtag'); saveConsent(prefs(false),'nl');updateConsent(prefs(false));trackConversion('test');expect(localStorage.getItem('apex_attribution')).toBeNull();expect(document.cookie).not.toContain('_gcl_au=');expect(window.dataLayer?.some(e=>Array.from(e as unknown[])[0]==='event')).toBe(false); });
});
describe('attribution', () => {
  it('keeps click data only in memory before permission', async () => { window.history.replaceState({},'','/?gclid=click&utm_source=google'); const {captureLandingAttribution,persistAttribution,getAttributionForSignup}=await import('./attribution'); captureLandingAttribution();persistAttribution();expect(localStorage.getItem('apex_attribution')).toBeNull();expect(getAttributionForSignup()).toBeNull();saveConsent(prefs(),'nl');persistAttribution();expect(getAttributionForSignup()?.gclid).toBe('click'); });
  it('replaces first-touch with a new gclid and limits values to 255', async () => { saveConsent(prefs(),'nl');localStorage.setItem('apex_attribution',JSON.stringify({gclid:'old',captured_at:new Date().toISOString()}));window.history.replaceState({},'','/?gclid='+ 'x'.repeat(300)); const {captureLandingAttribution,persistAttribution,getAttributionForSignup}=await import('./attribution');captureLandingAttribution();persistAttribution();expect(getAttributionForSignup()?.gclid).toBe('x'.repeat(255)); });
  it('deletes attribution older than 90 days', async () => { saveConsent(prefs(),'nl');localStorage.setItem('apex_attribution',JSON.stringify({gclid:'old',captured_at:new Date(Date.now()-90*86400000-1).toISOString()}));const {getAttributionForSignup}=await import('./attribution');expect(getAttributionForSignup()).toBeNull();expect(localStorage.getItem('apex_attribution')).toBeNull(); });
});
