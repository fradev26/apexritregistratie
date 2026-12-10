import { ReactNode, useState, useEffect } from 'react';
import { useAuthContext } from '@/contexts/AuthContext';
import { useSessionTimeout } from '@/hooks/useSessionTimeout';
import { hasActiveTripSafe } from '@/lib/activeTrip';
import { shouldEnableSessionTimeout } from '@/lib/sessionTimeoutPolicy';

interface SessionTimeoutProviderProps {
  children: ReactNode;
  timeoutMinutes?: number;
  warningMinutes?: number;
}

function SessionTimeoutHandler({
  timeoutMinutes,
  warningMinutes,
}: {
  timeoutMinutes: number;
  warningMinutes: number;
}) {
  const { user, role } = useAuthContext();
  const isDriver = role === 'driver';
  // Start veilig: tot de eerste controle terug is, geen uitlog-timer.
  const [hasActiveTrip, setHasActiveTrip] = useState(true);

  useEffect(() => {
    if (!user || isDriver) {
      setHasActiveTrip(false);
      return;
    }

    let cancelled = false;
    const check = async () => {
      // hasActiveTripSafe: bij een fout (bv. verlopen token na vergrendeld scherm) → true.
      const res = await hasActiveTripSafe(user.id);
      if (!cancelled) setHasActiveTrip(res);
    };

    void check();
    const interval = setInterval(check, 30_000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [user, isDriver]);

  useSessionTimeout({
    timeoutMinutes,
    warningMinutes,
    enabled: shouldEnableSessionTimeout({ hasUser: !!user, role, hasActiveTrip }),
  });

  return null;
}

export function SessionTimeoutProvider({
  children,
  timeoutMinutes = 30,
  warningMinutes = 5,
}: SessionTimeoutProviderProps) {
  return (
    <>
      <SessionTimeoutHandler
        timeoutMinutes={timeoutMinutes}
        warningMinutes={warningMinutes}
      />
      {children}
    </>
  );
}
