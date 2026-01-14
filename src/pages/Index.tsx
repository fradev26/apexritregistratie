import { LoginScreen } from '@/components/LoginScreen';
import { Dashboard } from '@/components/Dashboard';
import { useDriverConfig } from '@/hooks/useDriverConfig';
import { DriverConfig } from '@/types/driver';

const Index = () => {
  const { config, isLoading, saveConfig, clearConfig } = useDriverConfig();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-primary mb-2">APEX</h1>
          <p className="text-muted-foreground">Laden...</p>
        </div>
      </div>
    );
  }

  const handleLogin = (driverConfig: DriverConfig) => {
    saveConfig(driverConfig);
  };

  const handleLogout = () => {
    clearConfig();
  };

  if (!config) {
    return <LoginScreen onLogin={handleLogin} />;
  }

  return <Dashboard config={config} onLogout={handleLogout} />;
};

export default Index;
