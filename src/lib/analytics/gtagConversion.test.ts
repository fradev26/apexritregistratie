import { beforeEach, expect, it, vi } from 'vitest';
vi.mock('@/lib/native', () => ({ isNative: () => false }));
const consent = vi.hoisted(() => ({ value: true }));
vi.mock('./consent', () => ({ hasMarketingConsent: () => consent.value, readConsent: () => null }));
vi.mock('./attribution', () => ({ captureLandingAttribution: vi.fn(), clearAttribution: vi.fn(), persistAttribution: vi.fn() }));
import { trackConversion } from './gtag';
const events = () => (window.dataLayer ?? []).map(a => Array.from(a as ArrayLike<unknown>)).filter(a => a[1] === 'conversion');
beforeEach(() => { window.dataLayer = []; localStorage.clear(); consent.value = true; });

it('sends nothing without marketing consent', () => {
  consent.value = false;
  trackConversion('AW-1/x', { dedupeKey: 'paid_sub_1' });
  expect(events()).toHaveLength(0);
  expect(localStorage.getItem('apex_conv_paid_sub_1')).toBeNull();
});
it('dedupes by key and includes value + currency', () => {
  trackConversion('AW-1/x', { transactionId: 'sub_1', dedupeKey: 'paid_sub_1', value: 59.95, currency: 'EUR' });
  trackConversion('AW-1/x', { transactionId: 'sub_1', dedupeKey: 'paid_sub_1', value: 59.95, currency: 'EUR' });
  expect(events()).toHaveLength(1);
  expect(events()[0][2]).toEqual({ send_to: 'AW-1/x', transaction_id: 'sub_1', value: 59.95, currency: 'EUR' });
});
