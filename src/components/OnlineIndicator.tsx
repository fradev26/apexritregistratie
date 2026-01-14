import { Wifi, WifiOff } from 'lucide-react';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';

export function OnlineIndicator() {
  const isOnline = useOnlineStatus();

  return (
    <div className="flex items-center gap-2">
      {isOnline ? (
        <>
          <div className="h-2.5 w-2.5 rounded-full bg-[hsl(var(--online))]" />
          <Wifi className="h-4 w-4 text-muted-foreground" />
        </>
      ) : (
        <>
          <div className="h-2.5 w-2.5 rounded-full bg-[hsl(var(--offline))] animate-pulse" />
          <WifiOff className="h-4 w-4 text-[hsl(var(--offline))]" />
        </>
      )}
    </div>
  );
}
