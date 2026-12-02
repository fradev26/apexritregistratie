import { useBillingGate } from '@/hooks/useBillingGate';
import { BillingSetupScreen } from './BillingSetupScreen';
import { useAuthContext } from '@/contexts/AuthContext';
import { billingDismissalKey } from '@/lib/billingSession';
import { trackVerifiedTrialCheckout, trackPaidSubscription } from '@/lib/analytics/conversions';
import { checkoutReturnMessage, formatBelgianDate } from '@/lib/subscriptionDisplay';
import { useIsPlatformAdmin } from '@/hooks/useIsPlatformAdmin';
import { useState, useEffect, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Building2, Truck, LogOut, CreditCard, CheckCircle2 } from 'lucide-react';
import { CompanyTab } from './tabs/CompanyTab';
import { FleetTab } from './tabs/FleetTab';
import { SubscriptionTab } from './tabs/SubscriptionTab';
import { BillingAddressTab } from './tabs/BillingAddressTab';
import { OnboardingProgress } from './OnboardingProgress';
import { OnboardingCompletionModal } from './OnboardingCompletionModal';
import { OnboardingChat } from './chat/OnboardingChat';
import { ManagerDashboardLayout } from './dashboard/ManagerDashboardLayout';
import { ApiGateScreen } from './ApiGateScreen';
import { useOnboardingProgress } from '@/hooks/useOnboardingProgress';
import { supabase } from '@/integrations/supabase/client';
import { ThemeToggle } from '@/components/ThemeToggle';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { toast } from 'sonner';
import apexLogo from '@/assets/apex-logo.png';


export interface ManagerLayoutProps {
  companyId: string;
  onLogout: () => void;
  isAdminPreview?: boolean;
}

// Tab completion indicator component
const TabCompletionIndicator = ({ isComplete }: { isComplete: boolean }) => {
  if (!isComplete) return null;
  return (
    <CheckCircle2 className="h-3.5 w-3.5 text-green-500 shrink-0" />
  );
};

export function ManagerLayout({ companyId, onLogout, isAdminPreview = false }: ManagerLayoutProps) {
  const { t, i18n } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, session } = useAuthContext();
  const billing = useBillingGate(companyId);
  const [billingDismissed, setBillingDismissed] = useState(false);
  const dismissalKey = user && session ? billingDismissalKey(companyId, user.id, session.access_token) : null;
  useEffect(() => {
    try { setBillingDismissed(!!dismissalKey && sessionStorage.getItem(dismissalKey) === '1'); }
    catch { setBillingDismissed(false); }
  }, [dismissalKey]);
  useEffect(() => {
    if (searchParams.get('billing_setup') !== 'success') return;
    const sessionId = searchParams.get('session_id');
    if (!sessionId) return;
    let cancelled = false;
    void (async () => {
      const { data, error } = await supabase.functions.invoke('verify-checkout-session', { body: { session_id: sessionId } });
      if (cancelled) return;
      await billing.refresh();
      if (error || !data?.synced || !['active','trialing','past_due'].includes(data.subscription_status)) toast.info(t('billingGate.pending'));
      const next = new URLSearchParams(searchParams); next.delete('billing_setup'); next.delete('session_id'); setSearchParams(next, { replace: true });
    })();
    return () => { cancelled = true; };
  }, [searchParams, billing.refresh, setSearchParams, t]);
  const isDevMode = companyId === 'DEV_MODE';
  const isPlatformAdmin = useIsPlatformAdmin();
  const billingState = billing.gate?.state;
  useEffect(() => {
    // Paid start: read the server-synced status (Stripe webhook/reconcile), never a click.
    if (isDevMode || isAdminPreview || isPlatformAdmin) return;
    let cancelled = false;
    supabase.from('companies').select('subscription_status, stripe_subscription_id, billing_mrr, is_demo').eq('id', companyId).maybeSingle()
      .then(({ data, error }) => { if (!cancelled) trackPaidSubscription(data, error, { isAdminPreview, isPlatformAdmin }); });
    return () => { cancelled = true; };
  }, [companyId, isDevMode, isAdminPreview, isPlatformAdmin, billingState]);
  const [activeTab, setActiveTab] = useState('company');
  const [hasSelectedPlan, setHasSelectedPlan] = useState(isDevMode ? false : false);
  const [isLoadingPlan, setIsLoadingPlan] = useState(!isDevMode);
  const [showCompletionModal, setShowCompletionModal] = useState(false);
  const [hasShownCompletionModal, setHasShownCompletionModal] = useState(false);
  const [companyData, setCompanyData] = useState<{ name?: string; kboNumber?: string } | null>(null);
  const [hasChironCredentials, setHasChironCredentials] = useState(false);
  const [isInternal, setIsInternal] = useState(false);

  const [onboardingCompletedAt, setOnboardingCompletedAt] = useState<string | null>(null);
  const [isCheckingOnboarding, setIsCheckingOnboarding] = useState(!isDevMode);
  const [isTransitioning, setIsTransitioning] = useState(false);

  // Trigger transition to the post-onboarding API gate (called explicitly
  // by the "Onboarding afronden" button in the Fleet tab — not auto-fired).
  const handleFinishOnboarding = useCallback(() => {
    setIsTransitioning(true);
    setTimeout(() => {
      setOnboardingCompletedAt(new Date().toISOString());
      setIsTransitioning(false);
    }, 300);
  }, []);

  // No-op for hook completion callback — UI transition is user-driven via button.
  const handleOnboardingComplete = useCallback(() => {}, []);

  // Navigate to next logical tab — order: company -> billing -> subscription -> fleet
  const navigateToNextTab = useCallback((currentTab: string) => {
    const tabOrder = ['company', 'billing', 'subscription', 'fleet'];
    const currentIndex = tabOrder.indexOf(currentTab);
    if (currentIndex < tabOrder.length - 1) {
      setActiveTab(tabOrder[currentIndex + 1]);
    }
  }, []);

  // Callback when a step is completed - auto-navigate to next tab.
  // Fleet is the last onboarding step; navigation to API is explicit via button.
  const handleStepCompleted = useCallback((stepKey: string) => {
    if (stepKey === 'fleet') return;
    setTimeout(() => {
      navigateToNextTab(stepKey);
    }, 500);
  }, [navigateToNextTab]);

  const { 
    steps, 
    currentStep, 
    isComplete, 
    apiComplete,
    tourDismissed, 
    isLoading: isLoadingOnboarding,
    refreshProgress,
    dismissTour 
  } = useOnboardingProgress(companyId, handleOnboardingComplete, handleStepCompleted);

  // Track if initial tab has been set to prevent re-setting on every refresh
  const hasSetInitialTab = useRef(false);
  const hasShownWelcomeBack = useRef(false);

  // Set initial tab to first incomplete step when returning to onboarding
  // Also show welcome back toast for returning users
  useEffect(() => {
    if (!isLoadingOnboarding && steps.length > 0 && !hasSetInitialTab.current) {
      hasSetInitialTab.current = true;
      const firstIncompleteStep = steps.find(s => !s.isComplete);
      if (firstIncompleteStep) {
        setActiveTab(firstIncompleteStep.tab);
      }

      // Show warning toast for incomplete onboarding steps
      if (!hasShownWelcomeBack.current && !isDevMode) {
        hasShownWelcomeBack.current = true;
        const incompleteSteps = steps.filter(s => !s.isComplete);
        
        if (incompleteSteps.length > 0) {
          const stepNames = incompleteSteps.map(s => t(s.title)).join(', ');
          toast.warning(t('manager.onboardingReminder.title'), {
            description: t('manager.onboardingReminder.description', { steps: stepNames }),
            duration: 8000,
          });
        }
      }
    }
  }, [isLoadingOnboarding, steps, t, isDevMode]);

  // Detect Stripe payment return via URL params
  useEffect(() => {
    const paymentStatus = searchParams.get('payment');
    const sessionId = searchParams.get('session_id');
    if (paymentStatus === 'success') {
      setActiveTab('subscription');


      const ACTIVE_LIFECYCLES = new Set(['active_paid_subscription']);
      const ACTIVE_STATUSES = new Set(['trialing', 'active']);

      const isActivated = (lifecycle?: string | null, status?: string | null) =>
        (!!lifecycle && ACTIVE_LIFECYCLES.has(lifecycle)) ||
        (!!status && ACTIVE_STATUSES.has(status));

      const advanceToFleet = async () => {
        // During a trial nothing has been paid yet: say so instead of "payment received".
        const { data: sub } = await supabase
          .from('companies')
          .select('subscription_status, trial_ends_at')
          .eq('id', companyId)
          .maybeSingle();
        const msg = checkoutReturnMessage(
          sub?.subscription_status as string | null | undefined,
          sub?.trial_ends_at as string | null | undefined,
          (iso) => formatBelgianDate(iso, i18n.language),
        );
        toast.success(
          msg.key === 'manager.subscription.paymentMethodRegistered'
            ? t(msg.key, 'Betaalmethode geregistreerd. Uw gratis proef loopt tot {{date}}; vandaag betaalt u niets.', { date: msg.date })
            : msg.key === 'manager.subscription.paymentMethodRegisteredNoDate'
              ? t(msg.key, 'Betaalmethode geregistreerd. Uw gratis proef loopt; vandaag betaalt u niets.')
              : t(msg.key, 'Betaling ontvangen! Uw abonnement is geactiveerd.'),
          { duration: 8000 },
        );
        setHasSelectedPlan(true);
        setActiveTab('fleet');
        void fetchPlanStatus();
        refreshProgress();
      };

      const verifyAndPoll = async () => {
        const loadingToast = toast.loading(
          t('manager.subscription.paymentVerifying', 'Betaling ontvangen — abonnement wordt geactiveerd…'),
        );
        try {
          let verified: {
            lifecycle_state?: string | null;
            subscription_status?: string | null;
            synced?: boolean;
            subscription_id?: string | null;
          } | null = null;

          if (sessionId) {
            const { data, error } = await supabase.functions.invoke('verify-checkout-session', {
              body: { session_id: sessionId },
            });
            if (!error) verified = (data as typeof verified) ?? null;
            trackVerifiedTrialCheckout(verified, error, isAdminPreview);
            const cleaned = new URL(window.location.href);
            cleaned.searchParams.delete('payment'); cleaned.searchParams.delete('session_id');
            window.history.replaceState(window.history.state, '', cleaned.pathname + cleaned.search + cleaned.hash);
          }

          // Vertrouw verify-response als primaire bron — vermijdt polling-race
          // met read-replica lag of trage webhook.
          if (
            verified &&
            (isActivated(verified.lifecycle_state, verified.subscription_status) || verified.synced === true)
          ) {
            toast.dismiss(loadingToast);
            await advanceToFleet();
            return;
          }

          // Fallback-poll (60 s) enkel als verify géén activatie-signaal geeft.
          let activated = false;
          for (let i = 0; i < 20; i++) {
            const { data } = await supabase
              .from('companies')
              .select('lifecycle_state, subscription_status, stripe_subscription_id')
              .eq('id', companyId)
              .maybeSingle();
            if (
              isActivated(data?.lifecycle_state, data?.subscription_status) ||
              !!data?.stripe_subscription_id
            ) {
              activated = true;
              break;
            }
            // Refresh in-app state elke ~6 s zodat het vinkje live bijwerkt.
            if (i % 2 === 0) {
              void fetchPlanStatus();
              refreshProgress();
            }
            await new Promise((r) => setTimeout(r, 3000));
          }

          toast.dismiss(loadingToast);
          if (activated || verified?.synced) {
            await advanceToFleet();
          } else {
            toast.info(
              t(
                'manager.subscription.paymentPending',
                'Activatie duurt iets langer dan verwacht. Ververs de pagina over enkele seconden.',
              ),
              { duration: 10000 },
            );
            void fetchPlanStatus();
            refreshProgress();
          }
        } catch (e) {
          toast.dismiss(loadingToast);
          toast.error(
            t('manager.subscription.paymentVerifyFailed', 'Activatie verifiëren mislukte. Ververs de pagina.'),
          );
        }
      };
      void verifyAndPoll();
    } else if (paymentStatus === 'canceled') {
      toast.info(t('manager.subscription.paymentCanceled', 'Betaling geannuleerd. U kunt het later opnieuw proberen.'));
      searchParams.delete('payment');
      setSearchParams(searchParams, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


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
      .maybeSingle();

    setOnboardingCompletedAt(data?.onboarding_completed_at || null);
    setIsCheckingOnboarding(false);
  };

  const fetchCompanyData = async () => {
    const [companyResult, credentialsResult] = await Promise.all([
      supabase
        .from('companies')
        .select('name, kbo_number, is_internal')
        .eq('id', companyId)
        .maybeSingle(),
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
      setIsInternal(!!companyResult.data.is_internal);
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

  // Toast when API becomes complete during the API gate so the user
  // notices the automatic transition to the dashboard.
  const prevApiComplete = useRef(apiComplete);
  useEffect(() => {
    if (!prevApiComplete.current && apiComplete && onboardingCompletedAt) {
      toast.success(t('manager.apiGate.apiConnectedToast'));
    }
    prevApiComplete.current = apiComplete;
  }, [apiComplete, onboardingCompletedAt, t]);

  const fetchPlanStatus = async () => {
    // Single source of truth: covers stripe, manual (admin-granted) and internal
    const { data } = await supabase.rpc('get_effective_subscription', {
      p_company_id: companyId,
    });

    setHasSelectedPlan(!!(data as any)?.subscribed);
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


  // Check if step for a tab is complete
  const isTabComplete = (tabName: string): boolean => {
    const step = steps.find(s => s.tab === tabName);
    return step?.isComplete ?? false;
  };

  if (!isDevMode && !isAdminPreview && (!billing.gate || billing.error)) {
    // Plain loading shows only the spinner; retry/logout appear only after a real billing-check error.
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <LoadingSpinner text={t('common.loading')} />
        {billing.error && (
          <>
            <Button onClick={billing.refresh}>{t('common.retry', 'Opnieuw proberen')}</Button>
            <Button variant="ghost" onClick={onLogout}>{t('common.logout')}</Button>
          </>
        )}
      </div>
    );
  }
  if (!isAdminPreview && billing.gate && (billing.gate.state === 'blocked' || (billing.gate.state === 'grace' && !billingDismissed))) {
    return <BillingSetupScreen companyId={companyId} gate={billing.gate} onLater={() => {
      setBillingDismissed(true);
      try { if (dismissalKey) sessionStorage.setItem(dismissalKey, '1'); } catch { /* in-memory dismissal remains */ }
    }} onLogout={onLogout} />;
  }

  // Show loading state while checking onboarding status
  if (isCheckingOnboarding) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <LoadingSpinner size="lg" text={t('common.loading')} />
      </div>
    );
  }

  // Routing: onboarding wizard → API gate → dashboard
  // Internal companies skip the API gate entirely.
  const isApiComplete = apiComplete;
  if ((onboardingCompletedAt || billing.gate?.state === 'grace') && !isDevMode) {
    if (!isApiComplete && !isInternal && billing.gate?.state !== 'grace') {
      return (
        <div className="animate-fade-in">
          <ApiGateScreen
            companyId={companyId}
            onLogout={onLogout}
            refreshProgress={refreshProgress}
            isAdminPreview={isAdminPreview}
          />
        </div>
      );
    }
    return (
      <div className="animate-fade-in">
        <ManagerDashboardLayout companyId={companyId} onLogout={onLogout} isAdminPreview={isAdminPreview} />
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
        {t('manager.layout.skipToContent')}
      </a>

      {/* Header */}
      <header className="sticky top-0 bg-card border-b border-border p-4 z-10" role="banner">
        <div className="container mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img 
              src={apexLogo} 
              alt="APEX Tracker Logo" 
              className="h-8 w-8"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
            <h1 className="text-2xl font-bold text-primary whitespace-nowrap">APEX Tracker</h1>
          </div>
          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <ThemeToggle />
            <Button variant="ghost" size="icon" onClick={onLogout} aria-label={t('common.logout')}>
              <LogOut className="h-5 w-5" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main id="manager-main" className="container mx-auto p-4" role="main" aria-label="Manager dashboard">
        {/* Onboarding Progress Bar */}
        {!isLoadingOnboarding && !isComplete && (
          <OnboardingProgress
            steps={steps}
            currentStep={currentStep}
            onStepClick={handleStepClick}
            isComplete={isComplete}
          />
        )}

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          {/* 4 tabs: Bedrijf -> Facturatieadres -> Abonnement -> Vloot. API is een aparte gate na onboarding. */}
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="company" className="flex items-center gap-1.5">
              <Building2 className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">{t('nav.company')}</span>
              <TabCompletionIndicator isComplete={isTabComplete('company')} />
            </TabsTrigger>
            <TabsTrigger value="billing" className="flex items-center gap-1.5">
              <CreditCard className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">{t('manager.layout.menu.billing')}</span>
              <TabCompletionIndicator isComplete={isTabComplete('billing')} />
            </TabsTrigger>
            <TabsTrigger value="subscription" className="flex items-center gap-1.5">
              <CreditCard className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">{t('nav.subscription')}</span>
              <TabCompletionIndicator isComplete={isTabComplete('subscription')} />
            </TabsTrigger>
            <TabsTrigger value="fleet" className="flex items-center gap-1.5">
              <Truck className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">{t('manager.layout.fleet')}</span>
              <TabCompletionIndicator isComplete={isTabComplete('fleet')} />
            </TabsTrigger>
          </TabsList>


          <TabsContent value="company">
            <CompanyTab 
              companyId={companyId} 
              onStepComplete={refreshProgress}
              onNextStep={() => navigateToNextTab('company')}
              showOnboardingCard={!isComplete}
              step={steps.find(s => s.key === 'company')}
            />
          </TabsContent>

          <TabsContent value="billing">
            <BillingAddressTab
              companyId={companyId}
              onStepComplete={refreshProgress}
              onNextStep={() => navigateToNextTab('billing')}
              showOnboardingCard={!isComplete}
              step={steps.find(s => s.key === 'billing')}
            />
          </TabsContent>

          <TabsContent value="subscription">
            <SubscriptionTab 
              companyId={companyId}
              hasSelectedPlan={hasSelectedPlan}
              onPlanSelected={handlePlanSelected}
              onStepComplete={refreshProgress}
              onNextStep={() => navigateToNextTab('subscription')}
              showOnboardingCard={!isComplete}
              step={steps.find(s => s.key === 'subscription')}
              isAdminPreview={isAdminPreview}
            />
          </TabsContent>

          <TabsContent value="fleet">
            <FleetTab 
              companyId={companyId} 
              hasSelectedPlan={hasSelectedPlan}
              onStepComplete={refreshProgress}
              onNextStep={handleFinishOnboarding}
              showOnboardingCard={!isComplete}
              step={steps.find(s => s.key === 'fleet')}
              onRefreshProgress={refreshProgress}
            />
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
