import { useState, useEffect } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Building2, Users, Car, Link2, Route, LogOut, Plug } from 'lucide-react';
import { CompanyTab } from './tabs/CompanyTab';
import { PersonnelTab } from './tabs/PersonnelTab';
import { VehiclesTab } from './tabs/VehiclesTab';
import { AssignmentsTab } from './tabs/AssignmentsTab';
import { RidesTab } from './tabs/RidesTab';
import { ApiTab } from './tabs/ApiTab';
import { supabase } from '@/integrations/supabase/client';

interface ManagerLayoutProps {
  companyId: string;
  onLogout: () => void;
}

export function ManagerLayout({ companyId, onLogout }: ManagerLayoutProps) {
  const isDevMode = companyId === 'DEV_MODE';
  const [activeTab, setActiveTab] = useState('company');
  const [hasSelectedPlan, setHasSelectedPlan] = useState(isDevMode ? false : false);
  const [isLoadingPlan, setIsLoadingPlan] = useState(!isDevMode);

  useEffect(() => {
    if (!isDevMode) {
      fetchPlanStatus();
    }
  }, [companyId, isDevMode]);

  const fetchPlanStatus = async () => {
    const { data } = await supabase
      .from('companies')
      .select('selected_plan_id')
      .eq('id', companyId)
      .single();

    setHasSelectedPlan(!!data?.selected_plan_id);
    setIsLoadingPlan(false);
  };

  const handlePlanSelected = () => {
    setHasSelectedPlan(true);
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 bg-card border-b border-border p-4 z-10">
        <div className="container mx-auto flex items-center justify-between">
          <h1 className="text-2xl font-bold text-primary">APEX Manager</h1>
          <Button variant="ghost" size="icon" onClick={onLogout}>
            <LogOut className="h-5 w-5" />
          </Button>
        </div>
      </header>

      {/* Main content */}
      <main className="container mx-auto p-4">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="grid w-full grid-cols-6">
            <TabsTrigger value="company" className="flex items-center gap-2">
              <Building2 className="h-4 w-4" />
              <span className="hidden sm:inline">Bedrijf</span>
            </TabsTrigger>
            <TabsTrigger value="personnel" className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              <span className="hidden sm:inline">Personeel</span>
            </TabsTrigger>
            <TabsTrigger value="vehicles" className="flex items-center gap-2">
              <Car className="h-4 w-4" />
              <span className="hidden sm:inline">Voertuigen</span>
            </TabsTrigger>
            <TabsTrigger value="assignments" className="flex items-center gap-2">
              <Link2 className="h-4 w-4" />
              <span className="hidden sm:inline">Toewijzingen</span>
            </TabsTrigger>
            <TabsTrigger value="rides" className="flex items-center gap-2">
              <Route className="h-4 w-4" />
              <span className="hidden sm:inline">Ritten</span>
            </TabsTrigger>
            <TabsTrigger value="api" className="flex items-center gap-2">
              <Plug className="h-4 w-4" />
              <span className="hidden sm:inline">API</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="company">
            <CompanyTab companyId={companyId} />
          </TabsContent>

          <TabsContent value="personnel">
            <PersonnelTab companyId={companyId} hasSelectedPlan={hasSelectedPlan} />
          </TabsContent>

          <TabsContent value="vehicles">
            <VehiclesTab companyId={companyId} hasSelectedPlan={hasSelectedPlan} />
          </TabsContent>

          <TabsContent value="assignments">
            <AssignmentsTab companyId={companyId} />
          </TabsContent>

          <TabsContent value="rides">
            <RidesTab companyId={companyId} />
          </TabsContent>

          <TabsContent value="api">
            <ApiTab 
              companyId={companyId} 
              hasSelectedPlan={hasSelectedPlan}
              onPlanSelected={handlePlanSelected}
            />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
