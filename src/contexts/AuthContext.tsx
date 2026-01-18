import { createContext, useContext, ReactNode, useState, useEffect, useCallback } from 'react';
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

interface AuthContextValue extends AuthState {
  signIn: (email: string, password: string) => Promise<{ data: any; error: any }>;
  signUp: (email: string, password: string) => Promise<{ data: any; error: any }>;
  signOut: () => Promise<{ error: any }>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// Module-level cache (shared across provider instances)
interface CacheEntry {
  userId: string;
  info: AuthInfo;
  timestamp: number;
  version: number;
}

let authInfoCache: CacheEntry | null = null;
let currentFetchPromise: Promise<AuthInfo> | null = null;
let cacheVersion = 0;
const CACHE_TTL = 60000; // 1 minute cache

// Clear stale cache on page load to prevent role mismatch issues
// This ensures fresh auth info is fetched after browser refresh
authInfoCache = null;

// Export function to clear auth cache - used by AccessDenied retry button and for manual invalidation
export function clearAuthCache() {
  console.log('[AuthContext] Clearing auth cache manually');
  authInfoCache = null;
  currentFetchPromise = null;
  cacheVersion++;
}

// Export function to invalidate cache without clearing (forces refetch on next access)
export function invalidateAuthCache() {
  console.log('[AuthContext] Invalidating auth cache');
  cacheVersion++;
}

// Export function to check if cache is valid
export function isAuthCacheValid(): boolean {
  if (!authInfoCache) return false;
  const isExpired = Date.now() - authInfoCache.timestamp >= CACHE_TTL;
  const isOutdated = authInfoCache.version !== cacheVersion;
  return !isExpired && !isOutdated;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authState, setAuthState] = useState<AuthState>({
    user: null,
    session: null,
    role: null,
    companyId: null,
    driverId: null,
    isLoading: true,
  });

  const fetchAuthInfo = async (user: User): Promise<AuthInfo> => {
    // Check cache first - now with version checking
    if (
      authInfoCache &&
      authInfoCache.userId === user.id &&
      authInfoCache.version === cacheVersion &&
      Date.now() - authInfoCache.timestamp < CACHE_TTL
    ) {
      console.log('[AuthContext] Using cached auth info for:', user.email);
      return authInfoCache.info;
    }

    // If already fetching, wait for that result
    if (currentFetchPromise) {
      console.log('[AuthContext] Already fetching, waiting for result...');
      return currentFetchPromise;
    }

    // Start new fetch
    const fetchPromise = (async (): Promise<AuthInfo> => {
      try {
        console.log('[AuthContext] Fetching auth info for user:', user.email);

        const { data: authInfo, error } = await supabase.rpc('get_current_user_auth_info');

        console.log('[AuthContext] RPC response:', { authInfo, error });

        if (error) {
          console.error('[AuthContext] Error fetching auth info:', error);
          return { role: null, companyId: null, driverId: null };
        }

        const firstResult = authInfo?.[0];
        console.log('[AuthContext] First result:', firstResult);

        const info: AuthInfo = {
          role: (firstResult?.user_role as AppRole) || null,
          companyId: firstResult?.user_company_id || null,
          driverId: firstResult?.user_driver_id || null,
        };

        // Cache the result with current version
        authInfoCache = { userId: user.id, info, timestamp: Date.now(), version: cacheVersion };

        return info;
      } catch (err) {
        console.error('[AuthContext] Unexpected error in fetchAuthInfo:', err);
        return { role: null, companyId: null, driverId: null };
      } finally {
        currentFetchPromise = null;
      }
    })();

    currentFetchPromise = fetchPromise;
    return fetchPromise;
  };

  useEffect(() => {
    let isMounted = true;
    let initialSessionHandled = false;

    const updateAuthState = async (session: Session | null, source: string) => {
      if (!isMounted) {
        console.log('[AuthContext] Component unmounted, skipping update from:', source);
        return;
      }

      if (session?.user) {
        const authInfo = await fetchAuthInfo(session.user);
        if (isMounted) {
          console.log('[AuthContext] Setting auth state from', source, ':', {
            email: session.user.email,
            role: authInfo.role,
          });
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
          console.log('[AuthContext] No session from', source, ', clearing auth state');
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

    // Set up auth state listener FIRST - this is the primary source of truth
    // CRITICAL: Do NOT use async callback - it causes race conditions and deadlocks
    // Use setTimeout(0) to defer Supabase RPC calls
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      console.log('[AuthContext] onAuthStateChange:', event, session?.user?.email);

      // Skip TOKEN_REFRESHED as it doesn't change auth info
      if (event === 'TOKEN_REFRESHED') {
        console.log('[AuthContext] Skipping TOKEN_REFRESHED event');
        return;
      }

      // For SIGNED_OUT, clear cache and state immediately (synchronous)
      if (event === 'SIGNED_OUT') {
        authInfoCache = null;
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
        return;
      }

      // Handle INITIAL_SESSION flag
      if (event === 'INITIAL_SESSION') {
        console.log('[AuthContext] Processing INITIAL_SESSION');
        initialSessionHandled = true;
      }

      // Synchronous state update for user/session
      if (session?.user && isMounted) {
        setAuthState(prev => ({
          ...prev,
          user: session.user,
          session: session,
          // Keep loading true until we fetch auth info
        }));

        // Defer Supabase RPC call with setTimeout(0) to prevent deadlock
        setTimeout(() => {
          if (isMounted) {
            fetchAuthInfo(session.user).then(authInfo => {
              if (isMounted) {
                console.log('[AuthContext] Setting auth state from', event, ':', {
                  email: session.user.email,
                  role: authInfo.role,
                });
                setAuthState({
                  user: session.user,
                  session: session,
                  role: authInfo.role,
                  companyId: authInfo.companyId,
                  driverId: authInfo.driverId,
                  isLoading: false,
                });
              }
            });
          }
        }, 0);
      } else if (!session && isMounted) {
        // No session - clear state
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
    });

    // Fallback: If INITIAL_SESSION doesn't fire within 3 seconds, use getSession
    // This handles edge cases where the event might not trigger
    const fallbackTimeout = setTimeout(async () => {
      if (!initialSessionHandled && isMounted) {
        console.log('[AuthContext] Fallback: INITIAL_SESSION not received, using getSession');
        const { data: { session } } = await supabase.auth.getSession();
        if (!initialSessionHandled && isMounted) {
          await updateAuthState(session, 'getSession:fallback');
        }
      }
    }, 3000);

    return () => {
      isMounted = false;
      clearTimeout(fallbackTimeout);
      subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    // Clear cache before signing in
    authInfoCache = null;
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    return { data, error };
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin,
      },
    });
    return { data, error };
  }, []);

  const signOut = useCallback(async () => {
    // Clear cache on sign out
    authInfoCache = null;
    const { error } = await supabase.auth.signOut();
    return { error };
  }, []);

  const value: AuthContextValue = {
    ...authState,
    signIn,
    signUp,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuthContext() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuthContext must be used within an AuthProvider');
  }
  return context;
}

// Re-export type for convenience
export type { AuthContextValue };
