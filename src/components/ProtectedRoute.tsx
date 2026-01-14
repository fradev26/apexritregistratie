import { ReactNode } from 'react';
import { useAuthContext, AppRole } from '@/contexts/AuthContext';
import { AccessDenied } from '@/components/AccessDenied';
import { LoadingSpinner } from '@/components/ui/loading-spinner';

interface ProtectedRouteProps {
  children: ReactNode;
  requiredRoles: AppRole[];
  loginComponent: ReactNode;
}

export function ProtectedRoute({ children, requiredRoles, loginComponent }: ProtectedRouteProps) {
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

  // Wrong role - show access denied
  if (!role || !requiredRoles.includes(role)) {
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
