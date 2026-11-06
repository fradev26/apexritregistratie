import { isNative } from '@/lib/native';
export const COOKIE_CONSENT_KEY = 'apex_cookie_consent';
export const COOKIE_CONSENT_SHOW_EVENT = 'apex_show_cookie_consent';
export interface ConsentPreferences { version: 2; essential: true; functional: boolean; analytics: boolean; marketing: boolean; timestamp: string }
export function readConsent(): ConsentPreferences | null {
  if (isNative()) return null;
  try {
    const p = JSON.parse(localStorage.getItem(COOKIE_CONSENT_KEY) || 'null');
    if (!p || p.version !== 2 || p.essential !== true || ['functional','analytics','marketing'].some(k => typeof p[k] !== 'boolean')) return null;
    const date = new Date(p.timestamp); const expiry = new Date(date); expiry.setMonth(expiry.getMonth() + 6);
    if (!Number.isFinite(date.getTime()) || date.getTime() > Date.now() || expiry.getTime() <= Date.now()) return null;
    return p;
  } catch { return null; }
}
export function saveConsent(prefs: ConsentPreferences, language: string): boolean {
  if (isNative()) return false;
  try {
    // Preserve acceptance evidence even after withdrawal. Version identifies the notice and recipient/purpose shown.
    const storedHistory = JSON.parse(localStorage.getItem('apex_cookie_consent_history') || '[]');
    const history = Array.isArray(storedHistory) ? storedHistory : [];
    localStorage.setItem('apex_cookie_consent_history', JSON.stringify([...history, { ...prefs, notice: 'google-ads-advanced-v3-2026-11-06', language, region: 'consent-required-global' }].slice(-20)));
    localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify(prefs)); return true;
  } catch { return false; }
}
export function hasMarketingConsent(): boolean {
  if (isNative()) return false;
  return readConsent()?.marketing === true;
}
