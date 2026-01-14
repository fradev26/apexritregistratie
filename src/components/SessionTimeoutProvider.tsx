import { ReactNode } from 'react';
import { useAuth } from '@/hooks/useAuth';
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
  const { user } = useAuth();
  
  // Only enable session timeout when user is logged in
  useSessionTimeout({
    timeoutMinutes,
    warningMinutes,
    enabled: !!user,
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
