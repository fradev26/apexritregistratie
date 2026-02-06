import { useState, useEffect } from 'react';
import { DriverLoginScreen } from '@/components/driver/DriverLoginScreen';
import { DriverDashboard } from '@/components/driver/DriverDashboard';
import { NoApiConnectionScreen } from '@/components/driver/NoApiConnectionScreen';
import { useAuthContext } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { DriverConfig } from '@/types/driver';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { AdminPreviewBanner } from '@/components/admin/AdminPreviewBanner';

// Development mode - set to false for production
const DEV_MODE = false;

const MOCK_DRIVER_CONFIG: DriverConfig = {
  chauffeurNaam: 'Test Chauffeur',
  bestuurderspasnummer: 'BP-12345',
  nummerplaat: '1-ABC-123',
  kboNummer: '0123456789',
  bedrijfsnaam: 'Demo Taxi Co',
  driverId: 'mock-driver-id',
  vehicleId: 'mock-vehicle-id',
  companyId: 'mock-company-id',
  hasVehicleAssignment: true,
  hasApiConnection: true,
};

// Preview config for admins
const ADMIN_PREVIEW_CONFIG: DriverConfig = {
  chauffeurNaam: 'Admin Preview',
  bestuurderspasnummer: 'BP-ADMIN-001',
  nummerplaat: '1-ADMIN-000',
  kboNummer: '0000000000',
  bedrijfsnaam: 'Preview Mode',
  driverId: 'admin-preview-id',
  vehicleId: 'admin-preview-vehicle',
  companyId: 'admin-preview-company',
  hasVehicleAssignment: true,
  hasApiConnection: true,
};

const DriverContent = () => {
  const { driverId, companyId, role, signOut } = useAuthContext();
  const [driverConfig, setDriverConfig] = useState<DriverConfig | null>(null);
  const [configLoading, setConfigLoading] = useState(true);
  
  // Check if admin is previewing (no driver ID means they're not actually a driver)
  const isAdminPreview = role === 'platform_admin' && !driverId;

  useEffect(() => {
    // If admin is previewing, use mock data
    if (isAdminPreview) {
      setDriverConfig(ADMIN_PREVIEW_CONFIG);
      setConfigLoading(false);
      return;
    }
    
    const fetchDriverConfig = async () => {
      if (!driverId || !companyId) {
        setConfigLoading(false);
        return;
      }
      
      try {
        // Get driver info
        const { data: driver } = await supabase
          .from('drivers')
          .select('name, bestuurderspasnummer, email')
          .eq('id', driverId)
          .single();

        // Get active assignment (optional - driver can still view app without one)
        const { data: assignment } = await supabase
          .from('assignments')
          .select('vehicle_id, vehicles(nummerplaat)')
          .eq('driver_id', driverId)
          .eq('is_active', true)
          .maybeSingle();

        // Get company info
        const { data: company } = await supabase
          .from('companies')
          .select('name, kbo_number')
          .eq('id', companyId)
          .single();

        // Check if company has active API credentials (robust query for multiple records)
        console.log('[DriverApp] Checking API credentials for company:', companyId);
        const { data: apiCredentials, error: apiError } = await supabase
          .from('company_api_credentials')
          .select('id, is_active, environment, test_phase_completed_at')
          .eq('company_id', companyId)
          .eq('provider', 'chiron')
          .eq('is_active', true)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (apiError) {
          console.error('[DriverApp] API credentials query error:', apiError);
        } else {
          console.log('[DriverApp] API credentials result:', apiCredentials);
        }

        // Valid API connection: production credentials OR test credentials with completed test phase
        const hasApiConnection = !!apiCredentials && (
          apiCredentials.environment === 'production' || 
          apiCredentials.test_phase_completed_at !== null
        );
        console.log('[DriverApp] Has API connection:', hasApiConnection);

        if (driver && company) {
          const vehicleData = assignment?.vehicles as { nummerplaat: string } | null;
          
          // Use test data for test account without assignment
          const isTestAccount = driver.email === 'chauffeur@demo.taxi';
          const hasAssignment = !!vehicleData?.nummerplaat;
          
          setDriverConfig({
            chauffeurNaam: driver.name,
            bestuurderspasnummer: driver.bestuurderspasnummer || (isTestAccount ? 'BP-TEST-001' : ''),
            nummerplaat: hasAssignment ? vehicleData.nummerplaat : (isTestAccount ? '1-TEST-123' : 'Geen voertuig'),
            kboNummer: company.kbo_number,
            bedrijfsnaam: company.name,
            driverId: driverId,
            vehicleId: assignment?.vehicle_id || '',
            companyId: companyId,
            hasVehicleAssignment: hasAssignment || isTestAccount,
            // For test accounts, allow API even if not configured
            hasApiConnection: hasApiConnection || isTestAccount,
          });
        }
      } catch (error) {
        console.error('Failed to fetch driver config:', error);
      } finally {
        setConfigLoading(false);
      }
    };

    fetchDriverConfig();
  }, [driverId, companyId, isAdminPreview]);

  const handleLogout = async () => {
    await signOut();
    setDriverConfig(null);
  };

  if (configLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <LoadingSpinner size="lg" text="Laden..." />
      </div>
    );
  }

  if (!driverConfig) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-destructive mb-2">Fout</h1>
          <p className="text-muted-foreground mb-4">
            Kon chauffeurgegevens niet laden. Neem contact op met uw manager.
          </p>
          <button
            onClick={handleLogout}
            className="text-primary underline"
          >
            Uitloggen
          </button>
        </div>
      </div>
    );
  }

  // Show admin preview banner when admin is viewing
  if (isAdminPreview) {
    return (
      <div className="min-h-screen flex flex-col">
        <AdminPreviewBanner viewingAs="driver" />
        <DriverDashboard config={driverConfig} onLogout={handleLogout} />
      </div>
    );
  }

  return <DriverDashboard config={driverConfig} onLogout={handleLogout} />;
};

const DriverApp = () => {
  // In dev mode, skip auth entirely
  if (DEV_MODE) {
    return <DriverDashboard config={MOCK_DRIVER_CONFIG} onLogout={() => console.log('Dev mode logout')} />;
  }

  return (
    <ProtectedRoute
      requiredRoles={['driver', 'platform_admin']}
      loginComponent={<DriverLoginScreen />}
    >
      <DriverContent />
    </ProtectedRoute>
  );
};

export default DriverApp;
