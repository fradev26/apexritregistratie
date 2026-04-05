import { ReactNode, useState, useEffect } from 'react';
import { useAuthContext } from '@/contexts/AuthContext';
import { useSessionTimeout } from '@/hooks/useSessionTimeout';

interface SessionTimeoutProviderProps {
  children: ReactNode;
  timeoutMinutes?: number;
  warningMinutes?: number;
}

function SessionTimeoutHandler({ 
  timeoutMinutes, 
  warningMinutes 
}: { 
  timeoutMinutes: number; 
  warningMinutes: number;
}) {
  const { user } = useAuthContext();
  const [hasActiveTrip, setHasActiveTrip] = useState(() => {
    try {
      return !!localStorage.getItem('apex_active_trip');
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const checkTrip = () => {
      try {
        setHasActiveTrip(!!localStorage.getItem('apex_active_trip'));
      } catch {
        setHasActiveTrip(false);
      }
    };

    // Listen for storage changes from other tabs
    window.addEventListener('storage', checkTrip);

    // Poll periodically for same-tab changes (storage event doesn't fire for same tab)
    const interval = setInterval(checkTrip, 5000);

    return () => {
      window.removeEventListener('storage', checkTrip);
      clearInterval(interval);
    };
  }, []);

  // Disable session timeout when user has an active trip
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
  warningMinutes = 5 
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
