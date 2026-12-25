import { useLayoutEffect, useMemo, type ReactNode } from 'react';
import { ThemeProvider } from 'next-themes';
import { useLocation } from 'react-router-dom';
import { FORCED_THEME, getAppSurface, getAppType } from '@/lib/appSurface';

/** Picks colours per surface (site, dashboards, driver app, booking page). Must live inside the router. */
export function AppThemeProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const appType = useMemo(() => getAppType(), []);
  const surface = getAppSurface(appType, pathname);

  useLayoutEffect(() => {
    // On <html>, so dialogs and menus rendered in portals follow too.
    document.documentElement.dataset.app = surface;
  }, [surface]);

  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="light"
      enableSystem={false}
      storageKey="apex-theme"
      forcedTheme={FORCED_THEME[surface]}
    >
      {children}
    </ThemeProvider>
  );
}
