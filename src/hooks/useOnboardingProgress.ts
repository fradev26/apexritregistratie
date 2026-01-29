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

// Optimized 4-step flow with i18n keys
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
    key: 'subscription',
    title: 'manager.onboardingProgress.steps.subscription.title',
    description: 'manager.onboardingProgress.steps.subscription.description',
    tab: 'subscription',
  },
  {
    id: 3,
    key: 'fleet',
    title: 'manager.onboardingProgress.steps.fleet.title',
    description: 'manager.onboardingProgress.steps.fleet.description',
    tab: 'fleet',
  },
  {
    id: 4,
    key: 'api',
    title: 'manager.onboardingProgress.steps.api.title',
    description: 'manager.onboardingProgress.steps.api.description',
    tab: 'api',
  },
];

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
        body: {
          companyName,
          contactEmail,
          vehicleCount,
          driverCount,
        },
      });

      if (response.error) {
        console.error("Onboarding complete email error:", response.error);
      } else {
        console.log("Onboarding complete email sent successfully");
      }
    } catch (error) {
      console.error("Failed to send onboarding complete email:", error);
    }
  }, []);

  const checkStepCompletion = useCallback(async () => {
    if (isDevMode) {
      // In dev mode, simulate some progress
      setSteps(ONBOARDING_STEPS.map((s, i) => ({ ...s, isComplete: i < 1 })));
      setIsLoading(false);
      return;
    }

    try {
      // Fetch all required data in parallel
      const [
        companyResult,
        apiCredsResult,
        vehiclesResult,
        driversResult,
        subscriptionResult,
      ] = await Promise.all([
        supabase.from('companies').select('name, kbo_number, selected_plan_id, tour_dismissed, contact_email, onboarding_completed_at, is_internal, exploitatievergunning_nummer').eq('id', companyId).single(),
        supabase.from('company_api_credentials').select('id, provider, is_active').eq('company_id', companyId),
        supabase.from('vehicles').select('id').eq('company_id', companyId),
        supabase.from('drivers').select('id, user_id').eq('company_id', companyId),
        supabase.functions.invoke('check-subscription'),
      ]);

      const company = companyResult.data;
      const apiCreds = apiCredsResult.data || [];
      const vehicles = vehiclesResult.data || [];
      const drivers = driversResult.data || [];
      const subscriptionData = subscriptionResult.data;

      // Set tour dismissed status
      setTourDismissed(company?.tour_dismissed ?? false);

      // Step 1: Company - name, KBO, and exploitatievergunning nummer filled
      const step1Complete = !!(company?.name && company?.kbo_number && company?.exploitatievergunning_nummer);

      // Step 2: Subscription - Must have an active subscription (or trialing) OR be internal
      // Previously we only checked selected_plan_id, but that's set BEFORE payment
      const hasActiveSubscription = subscriptionData?.subscribed === true || subscriptionData?.is_trialing === true;
      const step2Complete = hasActiveSubscription || !!company?.is_internal;

      // Step 3: Fleet & Personnel - At least 1 vehicle AND 1 driver with login
      const hasVehicles = vehicles.length > 0;
      const hasDriverWithLogin = drivers.some(d => d.user_id !== null);
      const step3Complete = hasVehicles && hasDriverWithLogin;

      // Step 4: API - Chiron credentials connected and active (optional for completion)
      const chironActive = apiCreds.some(c => c.provider === 'chiron' && c.is_active);
      const step4Complete = chironActive;

      const completionStatus = [
        step1Complete,
        step2Complete,
        step3Complete,
        step4Complete,
      ];

      // Onboarding is complete when first 3 steps are done (API is optional)
      const allRequiredComplete = step1Complete && step2Complete && step3Complete;

      // Send completion email only once when transitioning to complete state
      if (allRequiredComplete && !previouslyComplete.current && !hasTriggeredCompletionEmail.current && company?.contact_email && !company?.onboarding_completed_at) {
        hasTriggeredCompletionEmail.current = true;
        
        // Update onboarding_completed_at in database
        await supabase
          .from('companies')
          .update({ onboarding_completed_at: new Date().toISOString() })
          .eq('id', companyId);

        // Send the completion email
        sendOnboardingCompleteEmail(
          company.name || 'Uw bedrijf',
          company.contact_email,
          vehicles.length,
          drivers.length
        );

        // Trigger callback to notify parent component
        onComplete?.();
      }

      previouslyComplete.current = allRequiredComplete;

      // Calculate current step number (first incomplete step, or 4 if all done)
      const newCurrentStep = completionStatus.findIndex(c => !c) + 1 || 4;

      // Sync onboarding_step to database for admin visibility (fire and forget)
      supabase
        .from('companies')
        .update({ onboarding_step: newCurrentStep })
        .eq('id', companyId)
        .then(() => {
          console.log('Onboarding step synced:', newCurrentStep);
        });

      const newSteps = ONBOARDING_STEPS.map((s, i) => ({
        ...s,
        isComplete: completionStatus[i],
      }));

      // Detect newly completed steps and trigger callback
      newSteps.forEach((step) => {
        const wasComplete = previousStepStatuses.current[step.key] ?? false;
        if (step.isComplete && !wasComplete) {
          onStepCompleted?.(step.key);
        }
      });

      // Update previous step statuses for next comparison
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

  // Find current step (first incomplete step)
  const currentStep = steps.findIndex(s => !s.isComplete) + 1 || steps.length;

  // Check if required steps complete (first 3 steps)
  const isComplete = steps.slice(0, 3).every(s => s.isComplete);

  // Get step for a specific tab
  const getStepForTab = (tab: string) => {
    // Find the first incomplete step for this tab, or the last step for this tab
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
