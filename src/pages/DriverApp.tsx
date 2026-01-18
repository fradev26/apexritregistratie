import { useState, useEffect } from 'react';
import { DriverLoginScreen } from '@/components/driver/DriverLoginScreen';
import { DriverDashboard } from '@/components/driver/DriverDashboard';
import { useAuthContext } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { DriverConfig } from '@/types/driver';
import { ProtectedRoute } from '@/components/ProtectedRoute';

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
};

const DriverContent = () => {
  const { driverId, companyId, signOut } = useAuthContext();
  const [driverConfig, setDriverConfig] = useState<DriverConfig | null>(null);
  const [configLoading, setConfigLoading] = useState(true);

  useEffect(() => {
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
          });
        }
      } catch (error) {
        console.error('Failed to fetch driver config:', error);
      } finally {
        setConfigLoading(false);
      }
    };

    fetchDriverConfig();
  }, [driverId, companyId]);

  const handleLogout = async () => {
    await signOut();
    setDriverConfig(null);
  };

  if (configLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-primary mb-2">APEX</h1>
          <p className="text-muted-foreground">Laden...</p>
        </div>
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

  return <DriverDashboard config={driverConfig} onLogout={handleLogout} />;
};

const DriverApp = () => {
  // In dev mode, skip auth entirely
  if (DEV_MODE) {
    return <DriverDashboard config={MOCK_DRIVER_CONFIG} onLogout={() => console.log('Dev mode logout')} />;
  }

  return (
    <ProtectedRoute
      requiredRoles={['driver']}
      loginComponent={<DriverLoginScreen />}
    >
      <DriverContent />
    </ProtectedRoute>
  );
};

export default DriverApp;
