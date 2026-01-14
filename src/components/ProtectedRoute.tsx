import { ReactNode } from 'react';
import { useAuthContext, AppRole } from '@/contexts/AuthContext';
import { AccessDenied } from '@/components/AccessDenied';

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
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Laden...</p>
        </div>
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
