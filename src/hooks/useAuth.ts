import { useState, useEffect, useRef } from 'react';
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

interface AuthInfo {
  role: AppRole | null;
  companyId: string | null;
  driverId: string | null;
}

// Cache auth info to prevent repeated calls
let authInfoCache: { userId: string; info: AuthInfo; timestamp: number } | null = null;
const CACHE_TTL = 60000; // 1 minute cache

export function useAuth() {
  const [authState, setAuthState] = useState<AuthState>({
    user: null,
    session: null,
    role: null,
    companyId: null,
    driverId: null,
    isLoading: true,
  });

  // Track if we're already fetching to prevent duplicate calls
  const fetchingRef = useRef<Promise<AuthInfo> | null>(null);

  useEffect(() => {
    let isMounted = true;
    
    const fetchAuthInfo = async (user: User): Promise<AuthInfo> => {
      // Check cache first
      if (authInfoCache && 
          authInfoCache.userId === user.id && 
          Date.now() - authInfoCache.timestamp < CACHE_TTL) {
        console.log('[useAuth] Using cached auth info for:', user.email);
        return authInfoCache.info;
      }

      // If already fetching, wait for that result
      if (fetchingRef.current) {
        console.log('[useAuth] Already fetching, waiting for result...');
        return fetchingRef.current;
      }

      // Start new fetch
      const fetchPromise = (async (): Promise<AuthInfo> => {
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
          
          const info: AuthInfo = {
            role: (firstResult?.user_role as AppRole) || null,
            companyId: firstResult?.user_company_id || null,
            driverId: firstResult?.user_driver_id || null,
          };

          // Cache the result
          authInfoCache = { userId: user.id, info, timestamp: Date.now() };
          
          return info;
        } catch (err) {
          console.error('[useAuth] Unexpected error in fetchAuthInfo:', err);
          return { role: null, companyId: null, driverId: null };
        } finally {
          fetchingRef.current = null;
        }
      })();

      fetchingRef.current = fetchPromise;
      return fetchPromise;
    };

    const updateAuthState = async (session: Session | null, source: string) => {
      if (!isMounted) {
        console.log('[useAuth] Component unmounted, skipping update from:', source);
        return;
      }
      
      if (session?.user) {
        const authInfo = await fetchAuthInfo(session.user);
        if (isMounted) {
          console.log('[useAuth] Setting auth state from', source, ':', { email: session.user.email, role: authInfo.role });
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
          console.log('[useAuth] No session from', source, ', clearing auth state');
          // Clear cache on logout
          authInfoCache = null;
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
    };

    // Check for existing session FIRST (synchronously start this)
    console.log('[useAuth] Checking for existing session...');
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      console.log('[useAuth] getSession result:', session?.user?.email || 'no session');
      await updateAuthState(session, 'getSession');
    }).catch(err => {
      console.error('[useAuth] getSession error:', err);
      if (isMounted) {
        setAuthState(prev => ({ ...prev, isLoading: false }));
      }
    });

    // Set up auth state listener for future changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        console.log('[useAuth] onAuthStateChange:', event, session?.user?.email);
        
        // Skip INITIAL_SESSION as getSession handles it
        // Skip TOKEN_REFRESHED as it doesn't change auth info
        if (event === 'INITIAL_SESSION' || event === 'TOKEN_REFRESHED') {
          return;
        }
        
        // For SIGNED_OUT, clear cache
        if (event === 'SIGNED_OUT') {
          authInfoCache = null;
        }
        
        await updateAuthState(session, `onAuthStateChange:${event}`);
      }
    );

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signIn = async (email: string, password: string) => {
    // Clear cache before signing in
    authInfoCache = null;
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
    // Clear cache on sign out
    authInfoCache = null;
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
