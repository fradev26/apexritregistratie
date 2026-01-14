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
    // Set up auth state listener FIRST
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (session?.user) {
          // Fetch role and company info
          const { data: roleData } = await supabase
            .from('user_roles')
            .select('role, company_id')
            .eq('user_id', session.user.id)
            .single();

          // Check if user is a driver
          const { data: driverData } = await supabase
            .from('drivers')
            .select('id, company_id')
            .eq('user_id', session.user.id)
            .single();

          setAuthState({
            user: session.user,
            session,
            role: (roleData?.role as AppRole) || (driverData ? 'driver' : null),
            companyId: roleData?.company_id || driverData?.company_id || null,
            driverId: driverData?.id || null,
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
      }
    );

    // THEN check for existing session
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session?.user) {
        const { data: roleData } = await supabase
          .from('user_roles')
          .select('role, company_id')
          .eq('user_id', session.user.id)
          .single();

        const { data: driverData } = await supabase
          .from('drivers')
          .select('id, company_id')
          .eq('user_id', session.user.id)
          .single();

        setAuthState({
          user: session.user,
          session,
          role: (roleData?.role as AppRole) || (driverData ? 'driver' : null),
          companyId: roleData?.company_id || driverData?.company_id || null,
          driverId: driverData?.id || null,
          isLoading: false,
        });
      } else {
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
