import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useTranslation } from 'react-i18next';

/**
 * A banner that appears at the top of the screen when the user is offline.
 * Provides a clear visual indicator and accessible announcement.
 */
export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  const { t } = useTranslation();

  if (isOnline) return null;

  return (
    <div
      className="fixed top-0 left-0 right-0 bg-warning text-warning-foreground text-center py-2 text-sm font-medium z-50 flex items-center justify-center gap-2"
      role="alert"
      aria-live="assertive"
    >
      <WifiOff className="h-4 w-4" aria-hidden="true" />
      <span>
        {t('offline.message')} - {t('offline.description')}
      </span>
    </div>
  );
}

export default OfflineIndicator;
