import { useAuthContext } from '@/contexts/AuthContext';
import { ManagerLoginScreen } from '@/components/manager/ManagerLoginScreen';
import { ManagerLayout } from '@/components/manager/ManagerLayout';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { AdminPreviewBanner } from '@/components/admin/AdminPreviewBanner';

// Development mode - set to false for production
export const DEV_MODE = false;

// Mock company ID for development - use 'DEV_MODE' as marker
export const MOCK_COMPANY_ID = 'DEV_MODE';

const ManagerContent = () => {
  const { companyId, role, signOut } = useAuthContext();
  const isAdminPreview = role === 'platform_admin' && !companyId;
  
  // If admin is previewing without a company context, use a preview mode
  if (isAdminPreview) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4 p-4">
        <AdminPreviewBanner viewingAs="manager" />
        <div className="text-center max-w-md">
          <h1 className="text-2xl font-bold mb-2">Manager Preview</h1>
          <p className="text-muted-foreground mb-4">
            Als admin kun je hier geen specifiek bedrijf beheren. 
            Gebruik de "Bekijk Onboarding" functie in het Admin Dashboard 
            om de onboarding van een specifiek bedrijf te bekijken.
          </p>
        </div>
      </div>
    );
  }
  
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
