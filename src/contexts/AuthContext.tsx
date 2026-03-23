import { createContext, useContext, ReactNode, useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { User, Session } from '@supabase/supabase-js';
import { setErrorLoggerUserContext } from '@/lib/errorLogger';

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
authInfoCache = null;

// Export function to clear auth cache - used by AccessDenied retry button and for manual invalidation
export function clearAuthCache() {
  authInfoCache = null;
  currentFetchPromise = null;
  cacheVersion++;
}

// Export function to invalidate cache without clearing (forces refetch on next access)
export function invalidateAuthCache() {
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
      return authInfoCache.info;
    }

    // If already fetching, wait for that result
    if (currentFetchPromise) {
      return currentFetchPromise;
    }

    // Start new fetch
    const fetchPromise = (async (): Promise<AuthInfo> => {
      try {
        const { data: authInfo, error } = await supabase.rpc('get_current_user_auth_info');

        if (error) {
          console.error('[AuthContext] Error fetching auth info:', error);
          return { role: null, companyId: null, driverId: null };
        }

        const firstResult = authInfo?.[0];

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

    const updateAuthState = async (session: Session | null, _source: string) => {
      if (!isMounted) return;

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
          // Update error logger context
          setErrorLoggerUserContext(session.user.id, authInfo.companyId || undefined, authInfo.role || undefined);
        }
      } else {
        if (isMounted) {
          authInfoCache = null;
          setAuthState({
            user: null,
            session: null,
            role: null,
            companyId: null,
            driverId: null,
            isLoading: false,
          });
          setErrorLoggerUserContext(undefined, undefined, undefined);
        }
      }
    };

    // Set up auth state listener FIRST - this is the primary source of truth
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      // Skip TOKEN_REFRESHED as it doesn't change auth info
      if (event === 'TOKEN_REFRESHED') return;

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
        initialSessionHandled = true;
      }

      // Synchronous state update for user/session
      if (session?.user && isMounted) {
        setAuthState(prev => ({
          ...prev,
          user: session.user,
          session: session,
        }));

        // Defer Supabase RPC call with setTimeout(0) to prevent deadlock
        setTimeout(() => {
          if (isMounted) {
            fetchAuthInfo(session.user).then(authInfo => {
              if (isMounted) {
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
    const fallbackTimeout = setTimeout(async () => {
      if (!initialSessionHandled && isMounted) {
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
    authInfoCache = null;
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    return { data, error };
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: window.location.origin },
    });
    return { data, error };
  }, []);

  const signOut = useCallback(async () => {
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

export type { AuthContextValue };
