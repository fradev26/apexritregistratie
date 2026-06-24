import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';

export interface OnboardingStep {
  id: number;
  key: string;
  title: string;
  description: string;
  tab: string;
  isComplete: boolean;
}

interface OnboardingProgress {
  steps: OnboardingStep[];
  currentStep: number;
  isComplete: boolean;
  tourDismissed: boolean;
  isLoading: boolean;
  refreshProgress: () => Promise<void>;
  dismissTour: () => Promise<void>;
  getStepForTab: (tab: string) => OnboardingStep | undefined;
}

const ONBOARDING_STEPS: Omit<OnboardingStep, 'isComplete'>[] = [
  {
    id: 1,
    key: 'company',
    title: 'manager.onboardingProgress.steps.company.title',
    description: 'manager.onboardingProgress.steps.company.description',
    tab: 'company',
  },
  {
    id: 2,
    key: 'billing',
    title: 'manager.onboardingProgress.steps.billing.title',
    description: 'manager.onboardingProgress.steps.billing.description',
    tab: 'billing',
  },
  {
    id: 3,
    key: 'subscription',
    title: 'manager.onboardingProgress.steps.subscription.title',
    description: 'manager.onboardingProgress.steps.subscription.description',
    tab: 'subscription',
  },
  {
    id: 4,
    key: 'fleet',
    title: 'manager.onboardingProgress.steps.fleet.title',
    description: 'manager.onboardingProgress.steps.fleet.description',
    tab: 'fleet',
  },
  {
    id: 5,
    key: 'api',
    title: 'manager.onboardingProgress.steps.api.title',
    description: 'manager.onboardingProgress.steps.api.description',
    tab: 'api',
  },
];

interface OnboardingStatusResult {
  company_name: string | null;
  has_name: boolean;
  has_kbo: boolean;
  has_vat: boolean;
  has_exploitatie: boolean;
  is_internal: boolean;
  tour_dismissed: boolean;
  contact_email: string | null;
  onboarding_completed_at: string | null;
  vehicle_count: number;
  driver_with_login_count: number;
  has_chiron_test: boolean;
  has_chiron_production: boolean;
  has_sepa_mandate: boolean;
  has_billing_address: boolean;
}

export function useOnboardingProgress(
  companyId: string, 
  onComplete?: () => void,
  onStepCompleted?: (stepKey: string) => void
): OnboardingProgress {
  const isDevMode = companyId === 'DEV_MODE';
  const [steps, setSteps] = useState<OnboardingStep[]>(
    ONBOARDING_STEPS.map(s => ({ ...s, isComplete: false }))
  );
  const [tourDismissed, setTourDismissed] = useState(false);
  const [isLoading, setIsLoading] = useState(!isDevMode);
  const hasTriggeredCompletionEmail = useRef(false);
  const previouslyComplete = useRef(false);
  const previousStepStatuses = useRef<Record<string, boolean>>({});

  const sendOnboardingCompleteEmail = useCallback(async (
    companyName: string,
    contactEmail: string,
    vehicleCount: number,
    driverCount: number
  ) => {
    try {
      const response = await supabase.functions.invoke("send-onboarding-complete-email", {
        body: { companyName, contactEmail, vehicleCount, driverCount },
      });
      if (response.error) {
        console.error("Onboarding complete email error:", response.error);
      }
    } catch (error) {
      console.error("Failed to send onboarding complete email:", error);
    }
  }, []);

  const checkStepCompletion = useCallback(async () => {
    if (isDevMode) {
      setSteps(ONBOARDING_STEPS.map((s, i) => ({ ...s, isComplete: i < 1 })));
      setIsLoading(false);
      return;
    }

    try {
      // Single RPC call + DB read for active subscription (Stripe or manual)
      const [rpcResult, subResult, companyResult] = await Promise.all([
        supabase.rpc('get_onboarding_status', { p_company_id: companyId }),
        supabase
          .from('subscriptions')
          .select('id')
          .eq('company_id', companyId)
          .eq('status', 'active')
          .maybeSingle(),
        supabase
          .from('companies')
          .select('lifecycle_state, subscription_status, stripe_subscription_id')
          .eq('id', companyId)
          .maybeSingle(),
      ]);

      const status = rpcResult.data as unknown as OnboardingStatusResult | null;

      if (!status) {
        console.error('Error fetching onboarding status:', rpcResult.error);
        setIsLoading(false);
        return;
      }

      setTourDismissed(status.tour_dismissed);

      // Step 1: Company - name + KBO + VAT (MUST-HAVE for B2B invoice)
      const step1Complete = status.has_name && status.has_kbo && status.has_vat;

      // Step 2: Billing address - MUST-HAVE for valid B2B invoice + Billit
      const step2Complete = status.has_billing_address || status.is_internal;

      // Step 3: Subscription complete when ANY of:
      // - actieve subscriptions-rij (manueel of via Stripe-sync)
      // - lifecycle_state = active_paid_subscription
      // - Stripe abonnement actief/trialing/past_due met sub-id (UI toont al "trial actief")
      // - internal account
      const hasActiveSubscription = !!subResult.data;
      const company = companyResult.data as
        | { lifecycle_state?: string | null; subscription_status?: string | null; stripe_subscription_id?: string | null }
        | null;
      const isLifecycleActive = company?.lifecycle_state === 'active_paid_subscription';
      const hasStripeActiveStatus =
        !!company?.stripe_subscription_id &&
        ['active', 'trialing', 'past_due'].includes(company?.subscription_status ?? '');
      const step3Complete =
        hasActiveSubscription || isLifecycleActive || hasStripeActiveStatus || status.is_internal;

      // Step 4: Fleet - at least 1 vehicle AND 1 driver with login
      const step4Complete = status.vehicle_count > 0 && status.driver_with_login_count > 0;

      // Step 5: API - Both test AND production Chiron credentials active (gated post-onboarding)
      const step5Complete = status.has_chiron_test && status.has_chiron_production;

      const completionStatus = [step1Complete, step2Complete, step3Complete, step4Complete, step5Complete];

      // Onboarding is complete when first 4 steps are done (API is optional)
      const allRequiredComplete = step1Complete && step2Complete && step3Complete && step4Complete;

      // Send completion email only once when transitioning to complete state
      if (allRequiredComplete && !previouslyComplete.current && !hasTriggeredCompletionEmail.current && status.contact_email && !status.onboarding_completed_at) {
        hasTriggeredCompletionEmail.current = true;
        
        await supabase
          .from('companies')
          .update({ onboarding_completed_at: new Date().toISOString() })
          .eq('id', companyId);

        sendOnboardingCompleteEmail(
          status.company_name || 'Uw bedrijf',
          status.contact_email,
          status.vehicle_count,
          status.driver_with_login_count
        );

        onComplete?.();
      }

      previouslyComplete.current = allRequiredComplete;

      const newCurrentStep = completionStatus.findIndex(c => !c) + 1 || 5;

      // Sync onboarding_step to database (fire and forget)
      supabase
        .from('companies')
        .update({ onboarding_step: newCurrentStep })
        .eq('id', companyId)
        .then(() => {});

      const newSteps = ONBOARDING_STEPS.map((s, i) => ({
        ...s,
        isComplete: completionStatus[i],
      }));

      // Detect newly completed steps
      newSteps.forEach((step) => {
        const wasComplete = previousStepStatuses.current[step.key] ?? false;
        if (step.isComplete && !wasComplete) {
          onStepCompleted?.(step.key);
        }
      });

      previousStepStatuses.current = Object.fromEntries(
        newSteps.map(s => [s.key, s.isComplete])
      );

      setSteps(newSteps);
    } catch (error) {
      console.error('Error checking onboarding progress:', error);
    } finally {
      setIsLoading(false);
    }
  }, [companyId, isDevMode, sendOnboardingCompleteEmail, onComplete, onStepCompleted]);

  const dismissTour = useCallback(async () => {
    if (isDevMode) {
      setTourDismissed(true);
      return;
    }

    try {
      await supabase
        .from('companies')
        .update({ tour_dismissed: true })
        .eq('id', companyId);
      setTourDismissed(true);
    } catch (error) {
      console.error('Error dismissing tour:', error);
    }
  }, [companyId, isDevMode]);

  useEffect(() => {
    checkStepCompletion();
  }, [checkStepCompletion]);

  const currentStep = steps.findIndex(s => !s.isComplete) + 1 || steps.length;
  const isComplete = steps.slice(0, 4).every(s => s.isComplete);

  const getStepForTab = (tab: string) => {
    const tabSteps = steps.filter(s => s.tab === tab);
    return tabSteps.find(s => !s.isComplete) || tabSteps[tabSteps.length - 1];
  };

  return {
    steps,
    currentStep,
    isComplete,
    tourDismissed,
    isLoading,
    refreshProgress: checkStepCompletion,
    dismissTour,
    getStepForTab,
  };
}
