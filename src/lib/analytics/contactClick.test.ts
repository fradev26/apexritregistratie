import { beforeEach, expect, it, vi } from 'vitest';
const native = vi.hoisted(() => ({ value: false }));
vi.mock('@/lib/native', () => ({ isNative: () => native.value }));
vi.mock('./gtag', () => ({ trackConversion: vi.fn() }));
import { trackConversion } from './gtag';
import { CONVERSIONS, installContactClickTracking, isPublicMarketingLocation, isStartupRequestLink, trackContactClick, trackStartupRequest } from './conversions';

const loc = (pathname: string, hostname = 'apextracker.be', search = '') => ({ pathname, hostname, search });
const setPath = (path: string) => window.history.replaceState({}, '', path);
const click = (el: Element) => {
  const ev = new MouseEvent('click', { bubbles: true, cancelable: true });
  el.dispatchEvent(ev);
  return ev;
};

beforeEach(() => { vi.clearAllMocks(); native.value = false; document.body.innerHTML = ''; setPath('/'); });

it('uses the exact Google Ads label for phone clicks', () => {
  expect(CONVERSIONS.contactClick).toBe('AW-18011519566/QYJ9COHmyMIdEM70x4xD');
});

it('treats marketing pages as public and app surfaces as private', () => {
  for (const p of ['/', '/contact', '/blog/chiron-uitleg', '/chiron-taxi-software', '/bookkeeping']) expect(isPublicMarketingLocation(loc(p))).toBe(true);
  for (const p of ['/manager', '/manager/rides', '/admin', '/driver', '/crm', '/crm/login', '/book/abc', '/reset-password', '/unsubscribe']) expect(isPublicMarketingLocation(loc(p))).toBe(false);
  expect(isPublicMarketingLocation(loc('/', 'manager.apextracker.be'))).toBe(false);
  expect(isPublicMarketingLocation(loc('/', 'apextracker.be', '?subdomain=driver'))).toBe(false);
});

it('fires once per day with EUR value on public pages only', () => {
  trackContactClick(loc('/manager'));
  expect(trackConversion).not.toHaveBeenCalled();
  trackContactClick(loc('/blog/x'));
  expect(trackConversion).toHaveBeenCalledTimes(1);
  const [label, opts] = vi.mocked(trackConversion).mock.calls[0];
  expect(label).toBe(CONVERSIONS.contactClick);
  expect(opts).toMatchObject({ value: 1, currency: 'EUR' });
  expect(opts?.dedupeKey).toMatch(/^contact_\d{4}-\d{2}-\d{2}$/);
});

it('never fires in the native app', () => {
  native.value = true;
  trackContactClick(loc('/'));
  expect(trackConversion).not.toHaveBeenCalled();
});

it('delegated listener catches WhatsApp and tel: links (also nested icons), ignores other links and never blocks the dialer', () => {
  installContactClickTracking();
  installContactClickTracking(); // idempotent
  document.body.innerHTML = '<a id="wa" href="https://wa.me/32495816007?text=Hallo"><span id="icon">x</span>WhatsApp ons</a><a id="tel" href="tel:+32495816007">Bel</a><a id="other" href="/contact">Contact</a>';
  const ev = click(document.getElementById('icon')!);
  expect(ev.defaultPrevented).toBe(false);
  expect(trackConversion).toHaveBeenCalledTimes(1);
  click(document.getElementById('other')!);
  expect(trackConversion).toHaveBeenCalledTimes(1);
  click(document.getElementById('tel')!);
  expect(trackConversion).toHaveBeenCalledTimes(2);
  setPath('/manager');
  click(document.getElementById('wa')!);
  expect(trackConversion).toHaveBeenCalledTimes(2);
});

it('uses the exact Google Ads label for startup-assistance requests', () => {
  expect(CONVERSIONS.startupRequest).toBe('AW-18011519566/odnLCK_Fx8MdEM70x4xD');
});

it('startup request fires once per day with its own dedupe key, never on app surfaces or native', () => {
  trackStartupRequest(loc('/manager'));
  expect(trackConversion).not.toHaveBeenCalled();
  trackStartupRequest(loc('/taxibedrijf-starten'));
  const [label, opts] = vi.mocked(trackConversion).mock.calls[0];
  expect(label).toBe(CONVERSIONS.startupRequest);
  expect(opts).toMatchObject({ value: 1, currency: 'EUR' });
  expect(opts?.dedupeKey).toMatch(/^startup_\d{4}-\d{2}-\d{2}$/);
  native.value = true;
  trackStartupRequest(loc('/taxibedrijf-starten'));
  expect(trackConversion).toHaveBeenCalledTimes(1);
});

it('classifies startup links by topic attribute or the startup page, never tel: links', () => {
  document.body.innerHTML = '<a id="s" data-whatsapp-topic="startup" href="https://wa.me/1"></a><a id="q" data-whatsapp-topic="question" href="https://wa.me/1"></a><a id="t" href="tel:+32495816007"></a>';
  const s = document.getElementById('s')!, q = document.getElementById('q')!, t = document.getElementById('t')!;
  expect(isStartupRequestLink(s, { pathname: '/contact' })).toBe(true);
  expect(isStartupRequestLink(q, { pathname: '/contact' })).toBe(false);
  expect(isStartupRequestLink(q, { pathname: '/taxibedrijf-starten/' })).toBe(true);
  expect(isStartupRequestLink(t, { pathname: '/taxibedrijf-starten' })).toBe(false);
});

it('delegated listener sends a startup click only to the startup action, other clicks only to contact', () => {
  installContactClickTracking();
  document.body.innerHTML = '<a id="startup" data-whatsapp-topic="startup" href="https://wa.me/32495816007?text=x">Vraag aan</a><a id="default" data-whatsapp-topic="default" href="https://wa.me/32495816007">WhatsApp</a>';
  setPath('/contact');
  click(document.getElementById('startup')!);
  click(document.getElementById('default')!);
  expect(vi.mocked(trackConversion).mock.calls.map(c => c[0])).toEqual([CONVERSIONS.startupRequest, CONVERSIONS.contactClick]);
  vi.clearAllMocks();
  setPath('/taxibedrijf-starten');
  click(document.getElementById('default')!);
  expect(vi.mocked(trackConversion).mock.calls.map(c => c[0])).toEqual([CONVERSIONS.startupRequest]);
});
