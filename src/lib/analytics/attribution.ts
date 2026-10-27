import { isNative } from '@/lib/native';
import { hasMarketingConsent } from './consent';
export interface Attribution { gclid?: string; source?: string; medium?: string; campaign?: string; captured_at: string }
let landing: Attribution | null = null;
let captured = false;
export function captureLandingAttribution(): void {
  if (isNative()) return;
  if (captured) return; captured = true;
  const params = new URLSearchParams(window.location.search);
  landing = { gclid: params.get('gclid')?.slice(0,255) || undefined, source: params.get('utm_source')?.slice(0,255) || undefined, medium: params.get('utm_medium')?.slice(0,255) || undefined, campaign: params.get('utm_campaign')?.slice(0,255) || undefined, captured_at: new Date().toISOString() };
}
export function clearAttribution(): void {
  if (isNative()) return;
  landing = null; // Never replay data collected before withdrawal.
  try { localStorage.removeItem('apex_attribution'); } catch { /* unavailable */ }
}
export function getAttributionForSignup(): Attribution | null {
  if (isNative()) return null;
  if (!hasMarketingConsent()) {
    try { localStorage.removeItem('apex_attribution'); } catch { /* unavailable */ }
    return null;
  }
  try {
    const value = JSON.parse(localStorage.getItem('apex_attribution') || 'null');
    if (!value) return null;
    const time = Date.parse(value.captured_at);
    if (!Number.isFinite(time) || time > Date.now() || Date.now() - time >= 90 * 86400000) { localStorage.removeItem('apex_attribution'); return null; }
    return value;
  } catch { return null; }
}
export function persistAttribution(): void {
  if (isNative()) return;
  if (!hasMarketingConsent()) return;
  const previous = getAttributionForSignup();
  if (!landing || (!landing.gclid && !landing.source && !landing.medium && !landing.campaign)) return;
  if (!previous || (landing.gclid && landing.gclid !== previous.gclid)) {
    try { localStorage.setItem('apex_attribution', JSON.stringify(landing)); } catch { /* unavailable */ }
  }
}
