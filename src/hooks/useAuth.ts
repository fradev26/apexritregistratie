import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { User, Session } from '@supabase/supabase-js';

export type AppRole = 'platform_admin' | 'company_manager' | 'driver';

interface AuthState {
  user: User | null;
  session: Session | null;
  role: AppRole | null;
  companyId: string | null;
  driverId: string | null;
  isLoading: boolean;
}

export function useAuth() {
  const [authState, setAuthState] = useState<AuthState>({
    user: null,
    session: null,
    role: null,
    companyId: null,
    driverId: null,
    isLoading: true,
  });

  useEffect(() => {
    let isMounted = true;
    
    const fetchAuthInfo = async (user: User) => {
      try {
        console.log('[useAuth] Fetching auth info for user:', user.email);
        const { data: authInfo, error } = await supabase
          .rpc('get_current_user_auth_info');

        console.log('[useAuth] RPC response:', { authInfo, error });

        if (error) {
          console.error('[useAuth] Error fetching auth info:', error);
          return { role: null, companyId: null, driverId: null };
        }

        const firstResult = authInfo?.[0];
        console.log('[useAuth] First result:', firstResult);
        
        return {
          role: (firstResult?.user_role as AppRole) || null,
          companyId: firstResult?.user_company_id || null,
          driverId: firstResult?.user_driver_id || null,
        };
      } catch (err) {
        console.error('[useAuth] Unexpected error in fetchAuthInfo:', err);
        return { role: null, companyId: null, driverId: null };
      }
    };

    // Set up auth state listener FIRST
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        console.log('[useAuth] onAuthStateChange:', event, session?.user?.email);
        
        if (!isMounted) return;
        
        try {
          if (session?.user) {
            const authInfo = await fetchAuthInfo(session.user);
            if (isMounted) {
              setAuthState({
                user: session.user,
                session,
                role: authInfo.role,
                companyId: authInfo.companyId,
                driverId: authInfo.driverId,
                isLoading: false,
              });
            }
          } else {
            if (isMounted) {
              setAuthState({
                user: null,
                session: null,
                role: null,
                companyId: null,
                driverId: null,
                isLoading: false,
              });
            }
          }
        } catch (err) {
          console.error('[useAuth] Auth state change error:', err);
          if (isMounted) {
            setAuthState(prev => ({ ...prev, isLoading: false }));
          }
        }
      }
    );

    // THEN check for existing session
    console.log('[useAuth] Checking for existing session...');
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      console.log('[useAuth] getSession result:', session?.user?.email || 'no session');
      
      if (!isMounted) return;
      
      try {
        if (session?.user) {
          const authInfo = await fetchAuthInfo(session.user);
          if (isMounted) {
            setAuthState({
              user: session.user,
              session,
              role: authInfo.role,
              companyId: authInfo.companyId,
              driverId: authInfo.driverId,
              isLoading: false,
            });
          }
        } else {
          if (isMounted) {
            console.log('[useAuth] No session, setting isLoading to false');
            setAuthState(prev => ({ ...prev, isLoading: false }));
          }
        }
      } catch (err) {
        console.error('[useAuth] getSession error:', err);
        if (isMounted) {
          setAuthState(prev => ({ ...prev, isLoading: false }));
        }
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signIn = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    return { data, error };
  };

  const signUp = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin,
      },
    });
    return { data, error };
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    return { error };
  };

  return {
    ...authState,
    signIn,
    signUp,
    signOut,
  };
}
