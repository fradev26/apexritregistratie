import { useState, useEffect, useCallback } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Building2, Users, Car, Link2, LogOut, Plug, CreditCard, CheckCircle2 } from 'lucide-react';
import { CompanyTab } from './tabs/CompanyTab';
import { PersonnelTab } from './tabs/PersonnelTab';
import { VehiclesTab } from './tabs/VehiclesTab';
import { AssignmentsTab } from './tabs/AssignmentsTab';

import { ApiTab } from './tabs/ApiTab';
import { SubscriptionTab } from './tabs/SubscriptionTab';
import { OnboardingProgress } from './OnboardingProgress';
import { OnboardingCompletionModal } from './OnboardingCompletionModal';
import { OnboardingChat } from './chat/OnboardingChat';
import { ManagerDashboardLayout } from './dashboard/ManagerDashboardLayout';
import { useOnboardingProgress } from '@/hooks/useOnboardingProgress';
import { supabase } from '@/integrations/supabase/client';
import { ThemeToggle } from '@/components/ThemeToggle';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import apexLogo from '@/assets/apex-logo.png';

interface ManagerLayoutProps {
  companyId: string;
  onLogout: () => void;
}

// Tab completion indicator component
const TabCompletionIndicator = ({ isComplete }: { isComplete: boolean }) => {
  if (!isComplete) return null;
  return (
    <CheckCircle2 className="h-3.5 w-3.5 text-green-500 shrink-0" />
  );
};

export function ManagerLayout({ companyId, onLogout }: ManagerLayoutProps) {
  const isDevMode = companyId === 'DEV_MODE';
  const [activeTab, setActiveTab] = useState('company');
  const [hasSelectedPlan, setHasSelectedPlan] = useState(isDevMode ? false : false);
  const [isLoadingPlan, setIsLoadingPlan] = useState(!isDevMode);
  const [showCompletionModal, setShowCompletionModal] = useState(false);
  const [hasShownCompletionModal, setHasShownCompletionModal] = useState(false);
  const [companyData, setCompanyData] = useState<{ name?: string; kboNumber?: string } | null>(null);
  const [hasChironCredentials, setHasChironCredentials] = useState(false);
  const [onboardingCompletedAt, setOnboardingCompletedAt] = useState<string | null>(null);
  const [isCheckingOnboarding, setIsCheckingOnboarding] = useState(!isDevMode);
  const [isTransitioning, setIsTransitioning] = useState(false);

  // Callback when onboarding completes - triggers transition animation then shows dashboard
  const handleOnboardingComplete = useCallback(() => {
    setIsTransitioning(true);
    // Short delay for fade-out effect, then show dashboard
    setTimeout(() => {
      setOnboardingCompletedAt(new Date().toISOString());
      setIsTransitioning(false);
    }, 300);
  }, []);

  const { 
    steps, 
    currentStep, 
    isComplete, 
    tourDismissed, 
    isLoading: isLoadingOnboarding,
    refreshProgress,
    dismissTour 
  } = useOnboardingProgress(companyId, handleOnboardingComplete);

  useEffect(() => {
    if (!isDevMode) {
      fetchPlanStatus();
      fetchCompanyData();
      checkOnboardingStatus();
    }
  }, [companyId, isDevMode]);

  const checkOnboardingStatus = async () => {
    const { data } = await supabase
      .from('companies')
      .select('onboarding_completed_at')
      .eq('id', companyId)
      .single();

    setOnboardingCompletedAt(data?.onboarding_completed_at || null);
    setIsCheckingOnboarding(false);
  };

  const fetchCompanyData = async () => {
    const [companyResult, credentialsResult] = await Promise.all([
      supabase
        .from('companies')
        .select('name, kbo_number')
        .eq('id', companyId)
        .single(),
      supabase
        .from('company_api_credentials')
        .select('id')
        .eq('company_id', companyId)
        .eq('provider', 'chiron')
        .eq('is_active', true)
        .maybeSingle()
    ]);

    if (companyResult.data) {
      setCompanyData({
        name: companyResult.data.name,
        kboNumber: companyResult.data.kbo_number
      });
    }
    setHasChironCredentials(!!credentialsResult.data);
  };

  // Show completion modal when onboarding completes
  useEffect(() => {
    if (isComplete && !hasShownCompletionModal && !tourDismissed) {
      setShowCompletionModal(true);
      setHasShownCompletionModal(true);
    }
  }, [isComplete, hasShownCompletionModal, tourDismissed]);

  const fetchPlanStatus = async () => {
    const { data } = await supabase
      .from('companies')
      .select('selected_plan_id, is_internal')
      .eq('id', companyId)
      .single();

    // Internal accounts have unlimited access without needing a plan
    setHasSelectedPlan(!!data?.selected_plan_id || !!data?.is_internal);
    setIsLoadingPlan(false);
  };

  const handlePlanSelected = () => {
    setHasSelectedPlan(true);
    refreshProgress();
  };

  const handleStepClick = (tab: string) => {
    setActiveTab(tab);
  };

  const handleDismissTour = () => {
    dismissTour();
  };

  const handleCloseCompletionModal = () => {
    setShowCompletionModal(false);
    dismissTour();
  };

  // Navigate to next logical tab
  const navigateToNextTab = (currentTab: string) => {
    const tabOrder = ['company', 'api', 'subscription', 'vehicles', 'personnel', 'assignments'];
    const currentIndex = tabOrder.indexOf(currentTab);
    if (currentIndex < tabOrder.length - 1) {
      setActiveTab(tabOrder[currentIndex + 1]);
    }
  };

  // Check if all steps for a tab are complete
  const isTabComplete = (tabName: string): boolean => {
    const tabSteps = steps.filter(s => s.tab === tabName);
    return tabSteps.length > 0 && tabSteps.every(s => s.isComplete);
  };

  // Show loading state while checking onboarding status
  if (isCheckingOnboarding) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4" />
          <p className="text-muted-foreground">Laden...</p>
        </div>
      </div>
    );
  }

  // If onboarding is completed, show the new dashboard with fade-in animation
  if (onboardingCompletedAt && !isDevMode) {
    return (
      <div className="animate-fade-in">
        <ManagerDashboardLayout companyId={companyId} onLogout={onLogout} />
      </div>
    );
  }

  return (
    <div className={`min-h-screen bg-background transition-opacity duration-300 ${isTransitioning ? 'opacity-0' : 'opacity-100'}`}>
      {/* Skip Link for keyboard navigation */}
      <a
        href="#manager-main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:bg-primary focus:text-primary-foreground focus:px-4 focus:py-2 focus:rounded-md"
      >
        Ga naar hoofdinhoud
      </a>

      {/* Header */}
      <header className="sticky top-0 bg-card border-b border-border p-4 z-10" role="banner">
        <div className="container mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src={apexLogo} alt="APEX Tracker Logo" className="h-8 w-8" />
            <h1 className="text-2xl font-bold text-primary">APEX Tracker</h1>
          </div>
          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <ThemeToggle />
            <Button variant="ghost" size="icon" onClick={onLogout} aria-label="Uitloggen">
              <LogOut className="h-5 w-5" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main id="manager-main" className="container mx-auto p-4" role="main" aria-label="Manager dashboard">
        {/* Onboarding Progress Bar */}
        {!isLoadingOnboarding && !tourDismissed && !isComplete && (
          <OnboardingProgress
            steps={steps}
            currentStep={currentStep}
            onStepClick={handleStepClick}
            onDismiss={handleDismissTour}
            isComplete={isComplete}
          />
        )}

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          {/* Reordered tabs for logical onboarding flow */}
          <TabsList className="grid w-full grid-cols-6">
            <TabsTrigger value="company" className="flex items-center gap-1.5">
              <Building2 className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Bedrijf</span>
              <TabCompletionIndicator isComplete={isTabComplete('company')} />
            </TabsTrigger>
            <TabsTrigger value="api" className="flex items-center gap-1.5">
              <Plug className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">API</span>
              <TabCompletionIndicator isComplete={isTabComplete('api')} />
            </TabsTrigger>
            <TabsTrigger value="subscription" className="flex items-center gap-1.5">
              <CreditCard className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Abonnement</span>
              <TabCompletionIndicator isComplete={isTabComplete('subscription')} />
            </TabsTrigger>
            <TabsTrigger value="vehicles" className="flex items-center gap-1.5">
              <Car className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Voertuigen</span>
              <TabCompletionIndicator isComplete={isTabComplete('vehicles')} />
            </TabsTrigger>
            <TabsTrigger value="personnel" className="flex items-center gap-1.5">
              <Users className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Personeel</span>
              <TabCompletionIndicator isComplete={isTabComplete('personnel')} />
            </TabsTrigger>
            <TabsTrigger value="assignments" className="flex items-center gap-1.5">
              <Link2 className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Toewijzingen</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="company">
            <CompanyTab 
              companyId={companyId} 
              onStepComplete={refreshProgress}
              onNextStep={() => navigateToNextTab('company')}
              showOnboardingCard={!tourDismissed && !isComplete}
              step={steps.find(s => s.key === 'company')}
            />
          </TabsContent>

          <TabsContent value="api">
            <ApiTab 
              companyId={companyId} 
              onStepComplete={refreshProgress}
              onNextStep={() => navigateToNextTab('api')}
              showOnboardingCard={!tourDismissed && !isComplete}
              step={steps.find(s => s.key === 'api')}
            />
          </TabsContent>

          <TabsContent value="subscription">
            <SubscriptionTab 
              companyId={companyId}
              hasSelectedPlan={hasSelectedPlan}
              onPlanSelected={handlePlanSelected}
              onStepComplete={refreshProgress}
              onNextStep={() => navigateToNextTab('subscription')}
              showOnboardingCard={!tourDismissed && !isComplete}
              step={steps.find(s => s.key === 'plan')}
            />
          </TabsContent>

          <TabsContent value="vehicles">
            <VehiclesTab 
              companyId={companyId} 
              hasSelectedPlan={hasSelectedPlan}
              onStepComplete={refreshProgress}
              onNextStep={() => navigateToNextTab('vehicles')}
              showOnboardingCard={!tourDismissed && !isComplete}
              step={steps.find(s => s.key === 'vehicles')}
            />
          </TabsContent>

          <TabsContent value="personnel">
            <PersonnelTab 
              companyId={companyId} 
              hasSelectedPlan={hasSelectedPlan}
              onStepComplete={refreshProgress}
              onNextStep={() => navigateToNextTab('personnel')}
              showOnboardingCard={!tourDismissed && !isComplete}
              steps={steps.filter(s => s.tab === 'personnel')}
            />
          </TabsContent>

          <TabsContent value="assignments">
            <AssignmentsTab companyId={companyId} />
          </TabsContent>
        </Tabs>
      </main>

      {/* Completion Modal */}
      <OnboardingCompletionModal
        open={showCompletionModal}
        onClose={handleCloseCompletionModal}
      />

      {/* AI Onboarding Chat */}
      {!isDevMode && (
        <OnboardingChat
          companyId={companyId}
          companyContext={{
            companyName: companyData?.name,
            kboNumber: companyData?.kboNumber,
            currentStep,
            completedSteps: steps.filter(s => s.isComplete).map(s => s.title),
            hasChironCredentials,
            currentTab: activeTab,
          }}
          currentTab={activeTab}
        />
      )}
    </div>
  );
}
