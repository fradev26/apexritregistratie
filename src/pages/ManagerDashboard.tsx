import { useAuthContext } from '@/contexts/AuthContext';
import { ManagerLoginScreen } from '@/components/manager/ManagerLoginScreen';
import { ManagerLayout } from '@/components/manager/ManagerLayout';
import { ProtectedRoute } from '@/components/ProtectedRoute';

// Development mode - set to false for production
export const DEV_MODE = false;

// Mock company ID for development - use 'DEV_MODE' as marker
export const MOCK_COMPANY_ID = 'DEV_MODE';

const ManagerContent = () => {
  const { companyId, signOut } = useAuthContext();
  return <ManagerLayout companyId={companyId!} onLogout={() => signOut()} />;
};

const ManagerDashboard = () => {
  // In dev mode, skip auth entirely
  if (DEV_MODE) {
    return <ManagerLayout companyId={MOCK_COMPANY_ID} onLogout={() => console.log('Dev mode logout')} />;
  }

  return (
    <ProtectedRoute
      requiredRoles={['company_manager', 'platform_admin']}
      loginComponent={<ManagerLoginScreen />}
    >
      <ManagerContent />
    </ProtectedRoute>
  );
};

export default ManagerDashboard;
