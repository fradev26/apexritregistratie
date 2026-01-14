import { useAuth } from '@/hooks/useAuth';
import { ManagerLoginScreen } from '@/components/manager/ManagerLoginScreen';
import { ManagerLayout } from '@/components/manager/ManagerLayout';

// Development mode - set to false for production
export const DEV_MODE = false;

// Mock company ID for development - use 'DEV_MODE' as marker
export const MOCK_COMPANY_ID = 'DEV_MODE';

const ManagerDashboard = () => {
  // In dev mode, skip auth entirely
  if (DEV_MODE) {
    return <ManagerLayout companyId={MOCK_COMPANY_ID} onLogout={() => console.log('Dev mode logout')} />;
  }

  const { user, role, companyId, isLoading, signOut } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-primary mb-2">APEX Manager</h1>
          <p className="text-muted-foreground">Laden...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <ManagerLoginScreen />;
  }

  if (role !== 'company_manager' && role !== 'platform_admin') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-destructive mb-2">Geen toegang</h1>
          <p className="text-muted-foreground mb-4">
            U heeft geen toegang tot het manager dashboard.
          </p>
          <button
            onClick={() => signOut()}
            className="text-primary underline"
          >
            Uitloggen
          </button>
        </div>
      </div>
    );
  }

  return <ManagerLayout companyId={companyId!} onLogout={() => signOut()} />;
};

export default ManagerDashboard;
