import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';

/**
 * A banner that appears at the top of the screen when the user is offline.
 * Provides a clear visual indicator and accessible announcement.
 */
export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      className="fixed top-0 left-0 right-0 bg-amber-500 text-amber-950 text-center py-2 text-sm font-medium z-50 flex items-center justify-center gap-2"
      role="alert"
      aria-live="assertive"
    >
      <WifiOff className="h-4 w-4" aria-hidden="true" />
      <span>
        Je bent offline. Wijzigingen worden opgeslagen en gesynchroniseerd wanneer je weer online bent.
      </span>
    </div>
  );
}

export default OfflineIndicator;
