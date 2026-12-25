import { isNative } from '@/lib/native';

export type AppType = 'driver' | 'manager' | 'admin' | 'main';

/** Which app this hostname (or native shell) serves. */
export const getAppType = (): AppType => {
  // 0. Native iOS app (bundled, hostname = localhost): always the driver app
  if (isNative()) return 'driver';

  const hostname = window.location.hostname;
  const urlParams = new URLSearchParams(window.location.search);

  // 1. Development/preview: ?subdomain= parameter gebruiken
  if (hostname === 'localhost' || hostname.includes('lovable.app')) {
    const forceSubdomain = urlParams.get('subdomain');
    if (forceSubdomain === 'driver') return 'driver';
    if (forceSubdomain === 'manager') return 'manager';
    if (forceSubdomain === 'admin') return 'admin';
    return 'main';
  }

  // 2. Productie subdomain detectie
  if (hostname.startsWith('driver.')) return 'driver';
  if (hostname.startsWith('manager.')) return 'manager';
  if (hostname.startsWith('admin.')) return 'admin';
  return 'main';
};

/**
 * Which look a page gets:
 * - driver: always dark, own colours (night driving)
 * - booking: tenant branding, always light base
 * - app: manager/admin dashboards, APEX brand with a light/dark choice
 * - site: public website, APEX brand, always light
 */
export type AppSurface = 'driver' | 'booking' | 'app' | 'site';

const under = (pathname: string, base: string) => pathname === base || pathname.startsWith(`${base}/`);

export const getAppSurface = (appType: AppType, pathname: string): AppSurface => {
  if (under(pathname, '/book')) return 'booking';
  if (appType === 'driver') return 'driver';
  if (appType !== 'main') return 'app';
  if (under(pathname, '/driver')) return 'driver';
  if (['/manager', '/admin', '/crm', '/forgot-password', '/reset-password'].some((p) => under(pathname, p))) return 'app';
  return 'site';
};

export const FORCED_THEME: Record<AppSurface, 'light' | 'dark' | undefined> = {
  driver: 'dark',
  booking: 'light',
  app: undefined,
  site: 'light',
};
