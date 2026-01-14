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
    let isProcessing = false;
    
    const fetchAuthInfo = async (user: User): Promise<{ role: AppRole | null; companyId: string | null; driverId: string | null }> => {
      try {
        console.log('[useAuth] Fetching auth info for user:', user.email);
        
        // Create a timeout promise
        const timeoutPromise = new Promise<never>((_, reject) => {
          setTimeout(() => reject(new Error('RPC timeout after 5 seconds')), 5000);
        });
        
        // Race between the RPC call and timeout
        const rpcPromise = supabase.rpc('get_current_user_auth_info');
        
        const { data: authInfo, error } = await Promise.race([
          rpcPromise,
          timeoutPromise
        ]) as Awaited<typeof rpcPromise>;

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

    const updateAuthState = async (session: Session | null) => {
      if (!isMounted || isProcessing) {
        console.log('[useAuth] Skipping update - isMounted:', isMounted, 'isProcessing:', isProcessing);
        return;
      }
      
      isProcessing = true;
      
      try {
        if (session?.user) {
          const authInfo = await fetchAuthInfo(session.user);
          if (isMounted) {
            console.log('[useAuth] Setting auth state:', { email: session.user.email, role: authInfo.role });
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
            console.log('[useAuth] No session, clearing auth state');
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
      } finally {
        isProcessing = false;
      }
    };

    // Set up auth state listener FIRST
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        console.log('[useAuth] onAuthStateChange:', event, session?.user?.email);
        
        // Only handle sign in/out events after initial load
        if (event === 'INITIAL_SESSION') {
          // Let getSession handle initial state
          return;
        }
        
        try {
          await updateAuthState(session);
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
      
      try {
        await updateAuthState(session);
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
