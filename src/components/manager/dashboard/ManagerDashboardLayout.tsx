import { useState, useEffect } from 'react';
import { SidebarProvider, SidebarTrigger, SidebarInset } from '@/components/ui/sidebar';
import { DashboardSidebar } from './DashboardSidebar';
import { DashboardHomeTab } from './tabs/DashboardHomeTab';
import { SettingsTab } from './tabs/SettingsTab';
import { RidesTab } from '../tabs/RidesTab';
import { VehiclesSection } from '../tabs/VehiclesSection';
import { PersonnelSection } from '../tabs/PersonnelSection';
import { AssignmentsSection } from '../tabs/AssignmentsSection';
import { ThemeToggle } from '@/components/ThemeToggle';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { supabase } from '@/integrations/supabase/client';

interface ManagerDashboardLayoutProps {
  companyId: string;
  onLogout: () => void;
}

export function ManagerDashboardLayout({ companyId, onLogout }: ManagerDashboardLayoutProps) {
  const [activeView, setActiveView] = useState('home');
  const [companyName, setCompanyName] = useState<string | undefined>();

  useEffect(() => {
    if (companyId && companyId !== 'DEV_MODE') {
      fetchCompanyName();
    } else if (companyId === 'DEV_MODE') {
      setCompanyName('Demo Bedrijf');
    }
  }, [companyId]);

  const fetchCompanyName = async () => {
    const { data } = await supabase
      .from('companies')
      .select('name')
      .eq('id', companyId)
      .single();
    
    if (data) {
      setCompanyName(data.name);
    }
  };

  const renderContent = () => {
    switch (activeView) {
      case 'home':
        return <DashboardHomeTab companyId={companyId} companyName={companyName} />;
      case 'rides':
        return <RidesTab companyId={companyId} />;
      case 'drivers':
        return (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold">Chauffeurs</h2>
            <PersonnelSection companyId={companyId} hasSelectedPlan={true} />
          </div>
        );
      case 'vehicles':
        return (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold">Voertuigen</h2>
            <VehiclesSection companyId={companyId} hasSelectedPlan={true} />
          </div>
        );
      case 'assignments':
        return (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold">Toewijzingen</h2>
            <AssignmentsSection companyId={companyId} />
          </div>
        );
      case 'settings':
        return <SettingsTab companyId={companyId} onLogout={onLogout} />;
      default:
        return <DashboardHomeTab companyId={companyId} companyName={companyName} />;
    }
  };

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        {/* Skip Link for keyboard navigation */}
        <a
          href="#dashboard-main"
          className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:bg-primary focus:text-primary-foreground focus:px-4 focus:py-2 focus:rounded-md"
        >
          Ga naar hoofdinhoud
        </a>

        <DashboardSidebar
          activeView={activeView}
          onViewChange={setActiveView}
          companyName={companyName}
          onLogout={onLogout}
        />
        <SidebarInset className="flex-1 pt-safe">
          {/* Header with iOS safe area support */}
          <header className="sticky top-0 z-10 flex h-14 items-center gap-4 border-b bg-card px-4" role="banner">
            <SidebarTrigger className="-ml-1" aria-label="Open of sluit zijmenu" />
            <div className="flex-1" />
            <LanguageSwitcher />
            <ThemeToggle />
          </header>

          {/* Main Content */}
          <main id="dashboard-main" className="flex-1 p-6" role="main" aria-label={`${activeView} overzicht`}>
            {renderContent()}
          </main>
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}
