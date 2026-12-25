import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { SidebarProvider, SidebarTrigger, SidebarInset } from '@/components/ui/sidebar';
import { DashboardSidebar } from './DashboardSidebar';
import { DashboardHomeTab } from './tabs/DashboardHomeTab';
import { SettingsTab } from './tabs/SettingsTab';
import { RidesTab } from '../tabs/RidesTab';
import { DispatchTab } from '../dispatch/DispatchTab';
import { CustomersTab } from '../customers/CustomersTab';
import { VehiclesSection } from '../tabs/VehiclesSection';
import { PersonnelSection } from '../tabs/PersonnelSection';
import { AssignmentsSection } from '../tabs/AssignmentsSection';
import { ApiTab } from '../tabs/ApiTab';
import { ManagerBookingLinkTab } from '../tabs/ManagerBookingLinkTab';
import { PricingConfigCard } from './tabs/PricingConfigCard';
import { SepaMandateCard } from '../SepaMandateCard';
import { useBillingProvider } from '@/hooks/useBillingProvider';
import { ThemeToggle } from '@/components/ThemeToggle';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { AdminPreviewBanner } from '@/components/admin/AdminPreviewBanner';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Crown, AlertTriangle, Settings } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useCanStartRides } from '@/hooks/useCanStartRides';
import { MissingExploitatieBanner } from '@/components/shared/MissingExploitatieBanner';
import { NpsPromptBanner } from '@/components/feedback/NpsPromptBanner';
import { OnboardingActivationBanner } from './OnboardingActivationBanner';
import { SepaMandateBanner } from './SepaMandateBanner';
import { MissingComplaintBanner } from './MissingComplaintBanner';
import { ActivationSuccessModal } from './ActivationSuccessModal';
import { LifecycleHealthBanners } from './LifecycleHealthBanners';
import { LifecycleStatusBadge } from './LifecycleStatusBadge';
import { useIsDemoCompany } from '@/hooks/useIsDemoCompany';

interface ManagerDashboardLayoutProps {
  companyId: string;
  onLogout: () => void;
  isAdminPreview?: boolean;
}

export function ManagerDashboardLayout({ companyId, onLogout, isAdminPreview = false }: ManagerDashboardLayoutProps) {
  const { t } = useTranslation();
  const { provider: billingProvider } = useBillingProvider();
  const billitMode = billingProvider === 'billit';
  const [searchParams, setSearchParams] = useSearchParams();
  const VALID_VIEWS = ['home', 'dispatch', 'rides', 'customers', 'drivers', 'vehicles', 'assignments', 'api', 'booking', 'pricing', 'billing', 'settings'] as const;
  const initialTab = searchParams.get('tab');
  const [activeView, setActiveViewState] = useState<string>(
    initialTab && (VALID_VIEWS as readonly string[]).includes(initialTab) ? initialTab : 'home'
  );

  // Sync state ↔ URL so deep-links (?tab=api) en banner-CTA's werken vanaf elke route.
  const setActiveView = (view: string) => {
    setActiveViewState(view);
    const next = new URLSearchParams(searchParams);
    if (view === 'home') next.delete('tab');
    else next.set('tab', view);
    setSearchParams(next, { replace: true });
  };

  useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab && (VALID_VIEWS as readonly string[]).includes(tab) && tab !== activeView) {
      setActiveViewState(tab);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const [companyName, setCompanyName] = useState<string | undefined>();
  const [isInternal, setIsInternal] = useState(false);
  const [hasChironTest, setHasChironTest] = useState(true);
  const [hasChironProduction, setHasChironProduction] = useState(true);
  const hasShownApiToast = useState(false);
  const { canStartRides, loading: gateLoading, refetch: refetchGate } = useCanStartRides(companyId);
  const isDemoCompany = useIsDemoCompany(companyId);

  useEffect(() => {
    if (companyId && companyId !== 'DEV_MODE') {
      fetchCompanyInfo();
      fetchApiStatus();
    } else if (companyId === 'DEV_MODE') {
      setCompanyName(t('manager.layout.demoCompany'));
    }
  }, [companyId, t]);

  const fetchCompanyInfo = async () => {
    const { data } = await supabase
      .from('companies')
      .select('name, is_internal')
      .eq('id', companyId)
      .maybeSingle();
    
    if (data) {
      setCompanyName(data.name);
      setIsInternal(!!data.is_internal);
    }
  };

  const fetchApiStatus = async () => {
    const { data } = await supabase.rpc('get_onboarding_status', { p_company_id: companyId });
    if (data) {
      const status = data as { has_chiron_test: boolean; has_chiron_production: boolean };
      setHasChironTest(status.has_chiron_test);
      setHasChironProduction(status.has_chiron_production);
      
      // Show toast warning on first load if API incomplete
      if ((!status.has_chiron_test || !status.has_chiron_production) && !hasShownApiToast[0]) {
        hasShownApiToast[1](true);
        toast.warning(t('manager.apiWarning.toastTitle'), {
          description: t('manager.apiWarning.toastDescription'),
          duration: 8000,
        });
      }
    }
  };

  const getViewLabel = (view: string) => {
    const labels: Record<string, string> = {
      home: t('manager.layout.menu.overview'),
      dispatch: t('manager.layout.menu.dispatch'),
      rides: t('manager.layout.menu.rides'),
      customers: t('manager.layout.menu.customers'),
      drivers: t('manager.layout.menu.drivers'),
      vehicles: t('manager.layout.menu.vehicles'),
      assignments: t('manager.layout.menu.assignments'),
      api: t('manager.layout.menu.api'),
      booking: 'Online boekingen',
      pricing: t('manager.layout.menu.pricing'),
      billing: t('manager.layout.menu.billing'),
      settings: t('manager.layout.menu.settings'),
    };
    return labels[view] || view;
  };

  const renderContent = () => {
    switch (activeView) {
      case 'home':
        return <DashboardHomeTab companyId={companyId} companyName={companyName} />;
      case 'dispatch':
        return <DispatchTab companyId={companyId} />;
      case 'rides':
        return <RidesTab companyId={companyId} />;
      case 'customers':
        return <CustomersTab companyId={companyId} />;
      case 'drivers':
        return (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold">{t('manager.layout.menu.drivers')}</h2>
            <PersonnelSection companyId={companyId} hasSelectedPlan={true} />
          </div>
        );
      case 'vehicles':
        return (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold">{t('manager.layout.menu.vehicles')}</h2>
            <VehiclesSection companyId={companyId} hasSelectedPlan={true} />
          </div>
        );
      case 'assignments':
        return (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold">{t('manager.layout.menu.assignments')}</h2>
            <AssignmentsSection companyId={companyId} />
          </div>
        );
      case 'api':
        if (isDemoCompany) return null;
        return (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold">{t('manager.layout.menu.api')}</h2>
            <ApiTab companyId={companyId} showOnboardingCard={false} />
          </div>
        );
      case 'booking':
        return <ManagerBookingLinkTab companyId={companyId} />;
      case 'pricing':
        return (
          <div className="space-y-6 max-w-3xl">
            <h2 className="text-2xl font-bold">{t('manager.layout.menu.pricing')}</h2>
            {companyId && companyId !== 'DEV_MODE' ? (
              <PricingConfigCard companyId={companyId} />
            ) : (
              <p className="text-muted-foreground">{t('manager.layout.demoCompany')}</p>
            )}
          </div>
        );
      case 'billing':
        return (
          <div className="space-y-6 max-w-3xl">
            <h2 className="text-2xl font-bold">{t('manager.layout.menu.billing')}</h2>
            {companyId && companyId !== 'DEV_MODE' ? (
              billitMode ? (
                <SepaMandateCard
                  companyId={companyId}
                  defaultCompanyName={companyName}
                  source="apex_onboarding_ui"
                  onActivated={() => setActiveView('vehicles')}
                />
              ) : (
                <p className="text-muted-foreground">
                  {t(
                    'manager.billing.stripeManagedNotice',
                    'Facturatie en betaling worden volledig afgehandeld via uw abonnement. Beheer uw betaalmethode bij Abonnement → Instellingen.',
                  )}
                </p>
              )
            ) : (
              <p className="text-muted-foreground">{t('manager.layout.demoCompany')}</p>
            )}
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
        {/* Admin Preview Banner */}
        {isAdminPreview && (
          <div className="fixed top-0 left-0 right-0 z-50">
            <AdminPreviewBanner viewingAs="manager" companyName={companyName} />
          </div>
        )}

        {/* Skip Link for keyboard navigation */}
        <a
          href="#dashboard-main"
          className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:bg-primary focus:text-primary-foreground focus:px-4 focus:py-2 focus:rounded-md"
        >
          {t('accessibility.skipToMain')}
        </a>

        <DashboardSidebar
          activeView={activeView}
          onViewChange={setActiveView}
          companyName={companyName}
          onLogout={onLogout}
          hideApi={isDemoCompany}
        />
        <SidebarInset className={`min-w-0 flex-1 pt-[env(safe-area-inset-top)] ${isAdminPreview ? 'mt-10' : ''}`}>
          {/* Header with iOS safe area support */}
          <header className="sticky top-0 z-10 flex h-14 items-center gap-4 border-b bg-card px-4" role="banner">
            <SidebarTrigger className="-ml-1" aria-label={t('manager.layout.toggleSidebar')} />
            {isInternal && (
              <Badge className="bg-warning text-warning-foreground gap-1">
                <Crown className="h-3 w-3" />
                Demo Account
              </Badge>
            )}
            {companyId && companyId !== 'DEV_MODE' && (
              <LifecycleStatusBadge companyId={companyId} />
            )}
            <div className="flex-1" />
            <LanguageSwitcher />
            <ThemeToggle />
          </header>

          {/* Critical health banners (api_health=broken, payment_status=failed/past_due) */}
          {companyId && companyId !== 'DEV_MODE' && (
            <>
              <LifecycleHealthBanners companyId={companyId} onNavigate={setActiveView} />
              <div className="px-6 pt-4 space-y-3 empty:hidden">
                <SepaMandateBanner companyId={companyId} onNavigate={setActiveView} />
                <MissingComplaintBanner companyId={companyId} onNavigate={setActiveView} />
              </div>
            </>
          )}

          {/* API Warning Banner */}
          {(!hasChironTest || !hasChironProduction) && (
            <div className="px-6 pt-4">
              <Alert variant="destructive" className="border-destructive/50 bg-destructive/10">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription className="flex items-center justify-between gap-4">
                  <span>
                    {t('manager.apiWarning.banner')}
                    {!hasChironTest && !hasChironProduction
                      ? ` ${t('manager.apiWarning.missingBoth')}`
                      : !hasChironTest
                        ? ` ${t('manager.apiWarning.missingTest')}`
                        : ` ${t('manager.apiWarning.missingProduction')}`
                    }
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setActiveView('api')}
                    className="shrink-0"
                  >
                    <Settings className="h-4 w-4 mr-1" />
                    {t('manager.apiWarning.goToSettings')}
                  </Button>
                </AlertDescription>
              </Alert>
            </div>
          )}

          {/* Onboarding → activation banner (Sprint 3.5/3.6: vervangt 7-dagen trial messaging) */}
          {companyId && companyId !== 'DEV_MODE' && (
            <div className="px-6 pt-4">
              <OnboardingActivationBanner
                companyId={companyId}
                onNavigate={(view) => setActiveView(view)}
              />
            </div>
          )}

          {/* Missing exploitatievergunning banner */}
          {!gateLoading && !canStartRides && (
            <div className="px-6 pt-4">
              <MissingExploitatieBanner
                variant="manager"
                onAction={() => {
                  setActiveView('settings');
                  setTimeout(refetchGate, 500);
                }}
              />
            </div>
          )}

          {/* Main Content */}
          <main id="dashboard-main" className="flex-1 p-6" role="main" aria-label={t('manager.layout.contentArea', { view: getViewLabel(activeView) })}>
            {renderContent()}
          </main>
        </SidebarInset>
        {!isAdminPreview && <NpsPromptBanner companyId={companyId} />}
        {!isAdminPreview && companyId && companyId !== 'DEV_MODE' && (
          <ActivationSuccessModal
            companyId={companyId}
            onGoToRides={() => setActiveView('dispatch')}
            // Sprint 4 (D4) — geen aparte invoice-viewer aanwezig; Subscription-
            // tab toont de actuele facturatiestatus + uitleg over manuele facturen.
            onGoToInvoices={() => setActiveView('subscription')}
          />
        )}
      </div>
    </SidebarProvider>
  );
}
