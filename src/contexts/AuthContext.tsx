import { createContext, useContext, ReactNode, useState, useEffect, useCallback, useMemo } from 'react';
import { markPasswordLogin, disarm } from '@/lib/biometric';
import { unregisterPushToken } from '@/lib/push';
import { supabase } from '@/integrations/supabase/client';
import { User, Session } from '@supabase/supabase-js';
import { setErrorLoggerUserContext } from '@/lib/errorLogger';

export type AppRole = 'platform_admin' | 'company_manager' | 'driver';

interface RoleEntry {
  role: AppRole;
  companyId: string | null;
  driverId: string | null;
}

interface AuthState {
  user: User | null;
  session: Session | null;
  roles: RoleEntry[];
  isLoading: boolean;
}

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  /** All roles the user holds. */
  roles: RoleEntry[];
  /** The currently-active role, derived from URL prefix (/manager, /driver, /admin) or fallback. */
  role: AppRole | null;
  /** companyId tied to the active role. */
  companyId: string | null;
  /** driverId tied to the active role (only set when active role is driver). */
  driverId: string | null;
  /** True if user holds more than one role — used to render RoleSwitcher / role chooser. */
  hasMultipleRoles: boolean;
  signIn: (email: string, password: string) => Promise<{ data: any; error: any }>;
  signUp: (email: string, password: string) => Promise<{ data: any; error: any }>;
  signOut: () => Promise<{ error: any }>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// Module-level cache
interface CacheEntry {
  userId: string;
  roles: RoleEntry[];
  timestamp: number;
  version: number;
}

let authInfoCache: CacheEntry | null = null;
let currentFetchPromise: Promise<RoleEntry[]> | null = null;
let cacheVersion = 0;
const CACHE_TTL = 60000;

authInfoCache = null;

export function clearAuthCache() {
  authInfoCache = null;
  currentFetchPromise = null;
  cacheVersion++;
}

export function invalidateAuthCache() {
  cacheVersion++;
}

export function isAuthCacheValid(): boolean {
  if (!authInfoCache) return false;
  const isExpired = Date.now() - authInfoCache.timestamp >= CACHE_TTL;
  const isOutdated = authInfoCache.version !== cacheVersion;
  return !isExpired && !isOutdated;
}

const ROLE_PRIORITY: AppRole[] = ['platform_admin', 'company_manager', 'driver'];

function deriveActiveRole(roles: RoleEntry[], pathname: string): RoleEntry | null {
  if (roles.length === 0) return null;
  if (roles.length === 1) return roles[0];

  // 1) URL-prefix wins
  if (pathname.startsWith('/admin')) {
    const m = roles.find(r => r.role === 'platform_admin');
    if (m) return m;
  }
  if (pathname.startsWith('/manager')) {
    const m = roles.find(r => r.role === 'company_manager');
    if (m) return m;
  }
  if (pathname.startsWith('/driver')) {
    const m = roles.find(r => r.role === 'driver');
    if (m) return m;
  }

  // 2) localStorage last-used
  try {
    const last = localStorage.getItem('apex.activeRole') as AppRole | null;
    if (last) {
      const m = roles.find(r => r.role === last);
      if (m) return m;
    }
  } catch { /* ignore */ }

  // 3) priority fallback
  for (const p of ROLE_PRIORITY) {
    const m = roles.find(r => r.role === p);
    if (m) return m;
  }
  return roles[0];
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authState, setAuthState] = useState<AuthState>({
    user: null,
    session: null,
    roles: [],
    isLoading: true,
  });

  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );

  // Track pathname changes (works with react-router pushState/replaceState)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const update = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', update);
    // Patch pushState/replaceState to emit a custom event
    const origPush = window.history.pushState;
    const origReplace = window.history.replaceState;
    window.history.pushState = function (...args) {
      origPush.apply(this, args as any);
      update();
    };
    window.history.replaceState = function (...args) {
      origReplace.apply(this, args as any);
      update();
    };
    return () => {
      window.removeEventListener('popstate', update);
      window.history.pushState = origPush;
      window.history.replaceState = origReplace;
    };
  }, []);

  const fetchAuthInfo = async (user: User): Promise<RoleEntry[]> => {
    if (
      authInfoCache &&
      authInfoCache.userId === user.id &&
      authInfoCache.version === cacheVersion &&
      Date.now() - authInfoCache.timestamp < CACHE_TTL
    ) {
      return authInfoCache.roles;
    }
    if (currentFetchPromise) return currentFetchPromise;

    const fetchPromise = (async (): Promise<RoleEntry[]> => {
      try {
        const { data, error } = await supabase.rpc('get_current_user_auth_info');
        if (error) {
          console.error('[AuthContext] Error fetching auth info:', error);
          return [];
        }
        const roles: RoleEntry[] = (data ?? []).map((row: any) => ({
          role: row.user_role as AppRole,
          companyId: row.user_company_id ?? null,
          driverId: row.user_driver_id ?? null,
        })).filter((r: RoleEntry) => !!r.role);

        authInfoCache = { userId: user.id, roles, timestamp: Date.now(), version: cacheVersion };
        return roles;
      } catch (err) {
        console.error('[AuthContext] Unexpected error:', err);
        return [];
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

    const clearInvalidSession = async () => {
      authInfoCache = null;
      if (isMounted) {
        setAuthState({ user: null, session: null, roles: [], isLoading: false });
        setErrorLoggerUserContext(undefined, undefined, undefined);
      }

      try {
        await supabase.auth.signOut({ scope: 'local' });
      } catch {
        // Local cleanup is best-effort; the server session may already be gone.
      }
    };

    const updateAuthState = async (session: Session | null) => {
      if (!isMounted) return;
      if (session?.user) {
        const { data: userData, error: userError } = await supabase.auth.getUser();
        if (userError || !userData.user) {
          await clearInvalidSession();
          return;
        }

        const roles = await fetchAuthInfo(userData.user);
        if (isMounted) {
          setAuthState({ user: userData.user, session, roles, isLoading: false });
          const active = deriveActiveRole(roles, window.location.pathname);
          setErrorLoggerUserContext(userData.user.id, active?.companyId || undefined, active?.role || undefined);
        }
      } else {
        if (isMounted) {
          authInfoCache = null;
          setAuthState({ user: null, session: null, roles: [], isLoading: false });
          setErrorLoggerUserContext(undefined, undefined, undefined);
        }
      }
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'TOKEN_REFRESHED') return;

      if (event === 'SIGNED_OUT') {
        authInfoCache = null;
        if (isMounted) setAuthState({ user: null, session: null, roles: [], isLoading: false });
        setErrorLoggerUserContext(undefined, undefined, undefined);
        return;
      }

      if (event === 'INITIAL_SESSION') initialSessionHandled = true;

      if (session?.user && isMounted) {
        setAuthState(prev => ({ ...prev, user: session.user, session, isLoading: true }));
        setTimeout(() => {
          if (!isMounted) return;
          void updateAuthState(session);
        }, 0);
      } else if (!session && isMounted) {
        authInfoCache = null;
        setAuthState({ user: null, session: null, roles: [], isLoading: false });
        setErrorLoggerUserContext(undefined, undefined, undefined);
      }
    });

    const fallbackTimeout = setTimeout(async () => {
      if (!initialSessionHandled && isMounted) {
        const { data: { session } } = await supabase.auth.getSession();
        if (!initialSessionHandled && isMounted) await updateAuthState(session);
      }
    }, 3000);

    return () => {
      isMounted = false;
      clearTimeout(fallbackTimeout);
      subscription.unsubscribe();
    };
  }, []);

  const active = useMemo(
    () => deriveActiveRole(authState.roles, pathname),
    [authState.roles, pathname]
  );

  // Persist last-used role
  useEffect(() => {
    if (active?.role) {
      try { localStorage.setItem('apex.activeRole', active.role); } catch { /* ignore */ }
    }
  }, [active?.role]);

  const signIn = useCallback(async (email: string, password: string) => {
    authInfoCache = null;
    const res = await supabase.auth.signInWithPassword({ email, password });
    // Native only: arm the Face ID lock / one-time question after a password login
    if (!res.error && res.data.user) await markPasswordLogin(res.data.user.id);
    return res;
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    return await supabase.auth.signUp({
      email, password,
      options: { emailRedirectTo: window.location.origin },
    });
  }, []);

  const signOut = useCallback(async () => {
    authInfoCache = null;
    // Native only: keep the Face ID preference but disarm the lock until next password login
    const { data } = await supabase.auth.getSession();
    if (data.session?.user) await disarm(data.session.user.id);
    await unregisterPushToken();
    return await supabase.auth.signOut();
  }, []);

  const value: AuthContextValue = {
    user: authState.user,
    session: authState.session,
    isLoading: authState.isLoading,
    roles: authState.roles,
    role: active?.role ?? null,
    companyId: active?.companyId ?? null,
    driverId: active?.driverId ?? null,
    hasMultipleRoles: authState.roles.length > 1,
    signIn,
    signUp,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuthContext() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuthContext must be used within an AuthProvider');
  return ctx;
}

export type { AuthContextValue };
