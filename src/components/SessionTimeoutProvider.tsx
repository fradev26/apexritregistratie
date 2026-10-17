import { ReactNode, useState, useEffect } from 'react';
import { useAuthContext } from '@/contexts/AuthContext';
import { useSessionTimeout } from '@/hooks/useSessionTimeout';
import { fetchHasActiveTrip, localActiveTripHint, LOCAL_TRIP_KEY } from '@/lib/activeTrip';

interface SessionTimeoutProviderProps {
  children: ReactNode;
  timeoutMinutes?: number;
  warningMinutes?: number;
}


/**
 * Determine whether the current authenticated user has an ACTIVE trip.
 * The database is the single source of truth: any ride with ride_status
 * in ('started','arrived') for a driver that belongs to this user counts.
 * localStorage is used only as an instant hint until the DB reply arrives.
 */
function SessionTimeoutHandler({
  timeoutMinutes,
  warningMinutes,
}: {
  timeoutMinutes: number;
  warningMinutes: number;
}) {
  const { user } = useAuthContext();
  const [hasActiveTrip, setHasActiveTrip] = useState(() => {
    try {
      return !!localStorage.getItem(LOCAL_TRIP_KEY);
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!user) {
      setHasActiveTrip(false);
      return;
    }

    let cancelled = false;

    const checkDb = async () => {
      try {
        const res = await fetchHasActiveTrip(user.id);
        // Not a driver — fall back to localStorage hint only
        if (!cancelled) setHasActiveTrip(res ?? localActiveTripHint());
      } catch {
        // On error, err on the safe side: keep session alive if localStorage says so
        if (!cancelled) setHasActiveTrip(localActiveTripHint());
      }
    };

    void checkDb();
    const interval = setInterval(checkDb, 30_000);
    const onStorage = () => void checkDb();
    window.addEventListener('storage', onStorage);

    return () => {
      cancelled = true;
      clearInterval(interval);
      window.removeEventListener('storage', onStorage);
    };
  }, [user]);

  useSessionTimeout({
    timeoutMinutes,
    warningMinutes,
    enabled: !!user && !hasActiveTrip,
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
