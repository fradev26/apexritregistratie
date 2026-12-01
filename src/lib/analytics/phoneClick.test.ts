import { beforeEach, expect, it, vi } from 'vitest';
const native = vi.hoisted(() => ({ value: false }));
vi.mock('@/lib/native', () => ({ isNative: () => native.value }));
vi.mock('./gtag', () => ({ trackConversion: vi.fn() }));
import { trackConversion } from './gtag';
import { CONVERSIONS, installPhoneClickTracking, isPublicMarketingLocation, trackPhoneClick } from './conversions';

const loc = (pathname: string, hostname = 'apextracker.be', search = '') => ({ pathname, hostname, search });
const setPath = (path: string) => window.history.replaceState({}, '', path);
const click = (el: Element) => {
  const ev = new MouseEvent('click', { bubbles: true, cancelable: true });
  el.dispatchEvent(ev);
  return ev;
};

beforeEach(() => { vi.clearAllMocks(); native.value = false; document.body.innerHTML = ''; setPath('/'); });

it('uses the exact Google Ads label for phone clicks', () => {
  expect(CONVERSIONS.phoneClick).toBe('AW-18011519566/QYJ9COHmyMIdEM70x4xD');
});

it('treats marketing pages as public and app surfaces as private', () => {
  for (const p of ['/', '/contact', '/blog/chiron-uitleg', '/chiron-taxi-software', '/bookkeeping']) expect(isPublicMarketingLocation(loc(p))).toBe(true);
  for (const p of ['/manager', '/manager/rides', '/admin', '/driver', '/crm', '/crm/login', '/book/abc', '/reset-password', '/unsubscribe']) expect(isPublicMarketingLocation(loc(p))).toBe(false);
  expect(isPublicMarketingLocation(loc('/', 'manager.apextracker.be'))).toBe(false);
  expect(isPublicMarketingLocation(loc('/', 'apextracker.be', '?subdomain=driver'))).toBe(false);
});

it('fires once per day with EUR value on public pages only', () => {
  trackPhoneClick(loc('/manager'));
  expect(trackConversion).not.toHaveBeenCalled();
  trackPhoneClick(loc('/blog/x'));
  expect(trackConversion).toHaveBeenCalledTimes(1);
  const [label, opts] = vi.mocked(trackConversion).mock.calls[0];
  expect(label).toBe(CONVERSIONS.phoneClick);
  expect(opts).toMatchObject({ value: 1, currency: 'EUR' });
  expect(opts?.dedupeKey).toMatch(/^phone_\d{4}-\d{2}-\d{2}$/);
});

it('never fires in the native app', () => {
  native.value = true;
  trackPhoneClick(loc('/'));
  expect(trackConversion).not.toHaveBeenCalled();
});

it('delegated listener catches tel: links (also nested icons), ignores other links and never blocks the dialer', () => {
  installPhoneClickTracking();
  installPhoneClickTracking(); // idempotent
  document.body.innerHTML = '<a id="tel" href="tel:+32468350640"><span id="icon">x</span>Bel ons</a><a id="other" href="/contact">Contact</a>';
  const ev = click(document.getElementById('icon')!);
  expect(ev.defaultPrevented).toBe(false);
  expect(trackConversion).toHaveBeenCalledTimes(1);
  click(document.getElementById('other')!);
  expect(trackConversion).toHaveBeenCalledTimes(1);
  setPath('/manager');
  click(document.getElementById('tel')!);
  expect(trackConversion).toHaveBeenCalledTimes(1);
});
