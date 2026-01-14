import { useState } from 'react';
import { DriverLoginScreen } from '@/components/driver/DriverLoginScreen';
import { DriverDashboard } from '@/components/driver/DriverDashboard';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { DriverConfig } from '@/types/driver';
import { AccessDenied } from '@/components/AccessDenied';

// Development mode - set to false for production
const DEV_MODE = false;

const MOCK_DRIVER_CONFIG: DriverConfig = {
  chauffeurNaam: 'Test Chauffeur',
  bestuurderspasnummer: 'BP-12345',
  nummerplaat: '1-ABC-123',
  kboNummer: '0123456789',
  bedrijfsnaam: 'Demo Taxi Co',
};

const DriverApp = () => {
  // In dev mode, skip auth entirely
  if (DEV_MODE) {
    return <DriverDashboard config={MOCK_DRIVER_CONFIG} onLogout={() => console.log('Dev mode logout')} />;
  }

  const { user, role, driverId, companyId, isLoading, signOut } = useAuth();
  const [driverConfig, setDriverConfig] = useState<DriverConfig | null>(null);
  const [configLoading, setConfigLoading] = useState(false);

  // Fetch driver config when logged in
  const fetchDriverConfig = async () => {
    if (!driverId || !companyId) return;
    
    setConfigLoading(true);
    try {
      // Get driver info
      const { data: driver } = await supabase
        .from('drivers')
        .select('name, bestuurderspasnummer')
        .eq('id', driverId)
        .single();

      // Get active assignment
      const { data: assignment } = await supabase
        .from('assignments')
        .select('vehicle_id, vehicles(nummerplaat)')
        .eq('driver_id', driverId)
        .eq('is_active', true)
        .single();

      // Get company info
      const { data: company } = await supabase
        .from('companies')
        .select('name, kbo_number')
        .eq('id', companyId)
        .single();

      if (driver && assignment && company) {
        const vehicleData = assignment.vehicles as { nummerplaat: string } | null;
        setDriverConfig({
          chauffeurNaam: driver.name,
          bestuurderspasnummer: driver.bestuurderspasnummer || '',
          nummerplaat: vehicleData?.nummerplaat || '',
          kboNummer: company.kbo_number,
          bedrijfsnaam: company.name,
        });
      }
    } catch (error) {
      console.error('Failed to fetch driver config:', error);
    } finally {
      setConfigLoading(false);
    }
  };

  // Effect to fetch config when user is authenticated
  if (user && driverId && !driverConfig && !configLoading) {
    fetchDriverConfig();
  }

  if (isLoading || configLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-primary mb-2">APEX</h1>
          <p className="text-muted-foreground">Laden...</p>
        </div>
      </div>
    );
  }

  const handleLogout = async () => {
    await signOut();
    setDriverConfig(null);
  };

  if (!user) {
    return <DriverLoginScreen />;
  }

  // Check if user has the correct role
  if (role !== 'driver') {
    return (
      <AccessDenied
        currentRole={role}
        requiredRole="driver"
        onLogout={handleLogout}
      />
    );
  }

  if (!driverConfig) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-destructive mb-2">Fout</h1>
          <p className="text-muted-foreground mb-4">
            Geen actieve toewijzing gevonden. Neem contact op met uw manager.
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

export default DriverApp;
