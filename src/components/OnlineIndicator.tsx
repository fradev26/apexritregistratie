import { Wifi, WifiOff } from 'lucide-react';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';

export function OnlineIndicator() {
  const isOnline = useOnlineStatus();

  return (
    <div 
      className="flex items-center gap-2"
      role="status"
      aria-live="polite"
      aria-label={isOnline ? 'Online - verbonden met internet' : 'Offline - geen internetverbinding'}
    >
      {isOnline ? (
        <>
          <div className="h-2.5 w-2.5 rounded-full bg-[hsl(var(--online))]" aria-hidden="true" />
          <Wifi className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
        </>
      ) : (
        <>
          <div className="h-2.5 w-2.5 rounded-full bg-[hsl(var(--offline))] animate-pulse" aria-hidden="true" />
          <WifiOff className="h-4 w-4 text-[hsl(var(--offline))]" aria-hidden="true" />
        </>
      )}
    </div>
  );
}
