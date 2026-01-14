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
    const fetchAuthInfo = async (user: User) => {
      try {
        // Use security definer function to bypass RLS recursion
        // Don't use .single() since function returns TABLE (array)
        const { data: authInfo, error } = await supabase
          .rpc('get_current_user_auth_info');

        if (error) {
          console.error('Error fetching auth info:', error);
          return { role: null, companyId: null, driverId: null };
        }

        // authInfo is an array, get first element
        const firstResult = authInfo?.[0];
        
        return {
          role: (firstResult?.user_role as AppRole) || null,
          companyId: firstResult?.user_company_id || null,
          driverId: firstResult?.user_driver_id || null,
        };
      } catch (err) {
        console.error('Unexpected error in fetchAuthInfo:', err);
        return { role: null, companyId: null, driverId: null };
      }
    };

    // Set up auth state listener FIRST
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        try {
          if (session?.user) {
            const authInfo = await fetchAuthInfo(session.user);
            setAuthState({
              user: session.user,
              session,
              role: authInfo.role,
              companyId: authInfo.companyId,
              driverId: authInfo.driverId,
              isLoading: false,
            });
          } else {
            setAuthState({
              user: null,
              session: null,
              role: null,
              companyId: null,
              driverId: null,
              isLoading: false,
            });
          }
        } catch (err) {
          console.error('Auth state change error:', err);
          setAuthState(prev => ({ ...prev, isLoading: false }));
        }
      }
    );

    // THEN check for existing session
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      try {
        if (session?.user) {
          const authInfo = await fetchAuthInfo(session.user);
          setAuthState({
            user: session.user,
            session,
            role: authInfo.role,
            companyId: authInfo.companyId,
            driverId: authInfo.driverId,
            isLoading: false,
          });
        } else {
          setAuthState(prev => ({ ...prev, isLoading: false }));
        }
      } catch (err) {
        console.error('getSession error:', err);
        setAuthState(prev => ({ ...prev, isLoading: false }));
      }
    });

    return () => {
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
