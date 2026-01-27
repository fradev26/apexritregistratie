import { ReactNode, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuthContext, AppRole, invalidateAuthCache } from '@/contexts/AuthContext';
import { AccessDenied } from '@/components/AccessDenied';
import { LoadingSpinner } from '@/components/ui/loading-spinner';

interface ProtectedRouteProps {
  children: ReactNode;
  requiredRoles: AppRole[];
  loginComponent: ReactNode;
}

export function ProtectedRoute({ children, requiredRoles, loginComponent }: ProtectedRouteProps) {
  const location = useLocation();
  
  // Invalidate auth cache when navigating to role-specific routes
  // This ensures fresh auth info is fetched for each protected route
  useEffect(() => {
    const roleRoutes = ['/manager', '/driver', '/admin'];
    if (roleRoutes.some(route => location.pathname.startsWith(route))) {
      console.log('[ProtectedRoute] Invalidating auth cache for route:', location.pathname);
      invalidateAuthCache();
    }
  }, [location.pathname]);
  const { user, role, isLoading, signOut } = useAuthContext();

  // Show loading state
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <LoadingSpinner size="lg" text="Laden..." />
      </div>
    );
  }

  // Not logged in - show login component
  if (!user) {
    return <>{loginComponent}</>;
  }

  // Platform admins have super-access to all routes
  const hasAccess = role === 'platform_admin' || (role && requiredRoles.includes(role));

  // Wrong role - show access denied
  if (!hasAccess) {
    return (
      <AccessDenied
        currentRole={role}
        requiredRole={requiredRoles[0]}
        onLogout={signOut}
      />
    );
  }

  // Authorized - render children
  return <>{children}</>;
}

// Re-export useAuthContext for convenience in protected pages
export { useAuthContext } from '@/contexts/AuthContext';
export type { AppRole } from '@/contexts/AuthContext';
