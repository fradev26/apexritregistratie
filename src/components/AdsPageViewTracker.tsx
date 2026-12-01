import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { trackPageView } from '@/lib/analytics/gtag';
import { isPublicMarketingLocation } from '@/lib/analytics/conversions';

/**
 * Reports client-side route changes on public pages as Google Ads page_views.
 * The initial page_view is already sent by the gtag config call, so the first render is skipped.
 */
export function AdsPageViewTracker() {
  const location = useLocation();
  const previous = useRef<string | null>(null);

  useEffect(() => {
    const current = location.pathname + location.search;
    if (previous.current === null) { previous.current = current; return; }
    if (previous.current === current) return;
    previous.current = current;
    if (isPublicMarketingLocation(window.location)) trackPageView(window.location);
  }, [location.pathname, location.search]);

  return null;
}

export default AdsPageViewTracker;
