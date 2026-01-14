import { useState } from 'react';
import { DriverLoginScreen } from '@/components/driver/DriverLoginScreen';
import { DriverDashboard } from '@/components/driver/DriverDashboard';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { DriverConfig } from '@/types/driver';

const DriverApp = () => {
  const { user, driverId, companyId, isLoading, signOut } = useAuth();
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
