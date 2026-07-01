import { ReactNode, useState, useEffect } from 'react';
import { useAuthContext } from '@/contexts/AuthContext';
import { useSessionTimeout } from '@/hooks/useSessionTimeout';
import { supabase } from '@/integrations/supabase/client';

interface SessionTimeoutProviderProps {
  children: ReactNode;
  timeoutMinutes?: number;
  warningMinutes?: number;
}

const LOCAL_TRIP_KEY = 'apex_active_trip';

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
        // Find drivers rows for this user, then check for active rides.
        const { data: driverRows } = await supabase
          .from('drivers')
          .select('id')
          .eq('user_id', user.id);
        const driverIds = (driverRows ?? []).map((d) => d.id);
        if (driverIds.length === 0) {
          // Not a driver — fall back to localStorage hint only
          const local = (() => {
            try { return !!localStorage.getItem(LOCAL_TRIP_KEY); } catch { return false; }
          })();
          if (!cancelled) setHasActiveTrip(local);
          return;
        }
        const { data: activeRides } = await supabase
          .from('rides')
          .select('id')
          .in('driver_id', driverIds)
          .in('ride_status', ['started', 'arrived'])
          .limit(1);
        if (!cancelled) setHasActiveTrip((activeRides ?? []).length > 0);
      } catch {
        // On error, err on the safe side: keep session alive if localStorage says so
        try {
          if (!cancelled) setHasActiveTrip(!!localStorage.getItem(LOCAL_TRIP_KEY));
        } catch {
          if (!cancelled) setHasActiveTrip(false);
        }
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
