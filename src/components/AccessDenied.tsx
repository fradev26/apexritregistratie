import { ShieldX, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import { AppRole, clearAuthCache } from '@/contexts/AuthContext';

interface AccessDeniedProps {
  currentRole: AppRole | null;
  requiredRole: string;
  onLogout: () => void;
}

const roleLabels: Record<AppRole, string> = {
  platform_admin: 'Platform Administrator',
  company_manager: 'Account Manager',
  driver: 'Chauffeur',
};

const roleDashboards: Record<AppRole, { name: string; route: string }> = {
  platform_admin: { name: 'Admin Dashboard', route: '/admin' },
  company_manager: { name: 'Manager Dashboard', route: '/manager' },
  driver: { name: 'Chauffeur App', route: '/driver' },
};

const requiredRoleLabels: Record<string, string> = {
  platform_admin: 'Platform Administrators',
  company_manager: 'Account Managers',
  driver: 'Chauffeurs',
};

export const AccessDenied = ({ currentRole, requiredRole, onLogout }: AccessDeniedProps) => {
  const navigate = useNavigate();

  const currentDashboard = currentRole ? roleDashboards[currentRole] : null;

  const handleRetry = () => {
    clearAuthCache();
    window.location.reload();
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-center max-w-md px-4">
        <div className="flex justify-center mb-6">
          <div className="w-20 h-20 rounded-full bg-destructive/10 flex items-center justify-center">
            <ShieldX className="w-10 h-10 text-destructive" />
          </div>
        </div>
        
        <h1 className="text-3xl font-bold text-foreground mb-2">Geen toegang</h1>
        
        <p className="text-muted-foreground mb-6">
          U heeft geen toegang tot deze pagina. Deze pagina is alleen toegankelijk voor{' '}
          <span className="font-medium text-foreground">
            {requiredRoleLabels[requiredRole] || requiredRole}
          </span>.
        </p>

        {currentRole && (
          <p className="text-sm text-muted-foreground mb-6">
            U bent ingelogd als: <span className="font-medium text-foreground">{roleLabels[currentRole]}</span>
          </p>
        )}

        <div className="space-y-3">
          <Button
            onClick={handleRetry}
            variant="secondary"
            className="w-full"
            size="lg"
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            Opnieuw proberen
          </Button>

          {currentDashboard && (
            <Button
              onClick={() => navigate(currentDashboard.route)}
              className="w-full"
              size="lg"
            >
              Ga naar {currentDashboard.name}
            </Button>
          )}
          
          <Button
            onClick={onLogout}
            variant="outline"
            className="w-full"
            size="lg"
          >
            Uitloggen
          </Button>
        </div>
      </div>
    </div>
  );
};