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
    title: 'Bedrijfsgegevens',
    description: 'Vul uw bedrijfsgegevens in en upload uw exploitatievergunning.',
    tab: 'company',
  },
  {
    id: 2,
    key: 'api',
    title: 'API Koppelen',
    description: 'Verbind uw Chiron credentials voor de Vlaamse ritregistratie.',
    tab: 'api',
  },
  {
    id: 3,
    key: 'plan',
    title: 'Plan Kiezen',
    description: 'Kies het aantal voertuigen voor uw vloot.',
    tab: 'subscription',
  },
  {
    id: 4,
    key: 'vehicles',
    title: 'Voertuigen',
    description: 'Voeg voertuigen toe met alle verplichte documenten.',
    tab: 'vehicles',
  },
  {
    id: 5,
    key: 'personnel',
    title: 'Personeel',
    description: 'Registreer chauffeurs met hun documenten.',
    tab: 'personnel',
  },
  {
    id: 6,
    key: 'activate',
    title: 'Activeren & Betalen',
    description: 'Maak driver app logins aan en activeer uw abonnement.',
    tab: 'personnel',
  },
];

export function useOnboardingProgress(companyId: string): OnboardingProgress {
  const isDevMode = companyId === 'DEV_MODE';
  const [steps, setSteps] = useState<OnboardingStep[]>(
    ONBOARDING_STEPS.map(s => ({ ...s, isComplete: false }))
  );
  const [tourDismissed, setTourDismissed] = useState(false);
  const [isLoading, setIsLoading] = useState(!isDevMode);
  const hasTriggeredCompletionEmail = useRef(false);
  const previouslyComplete = useRef(false);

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
      setSteps(ONBOARDING_STEPS.map((s, i) => ({ ...s, isComplete: i < 2 })));
      setIsLoading(false);
      return;
    }

    try {
      // Fetch all required data in parallel
      const [
        companyResult,
        companyDocsResult,
        apiCredsResult,
        vehiclesResult,
        vehicleDocsResult,
        driversResult,
        driverDocsResult,
      ] = await Promise.all([
        supabase.from('companies').select('name, kbo_number, selected_plan_id, tour_dismissed, contact_email, onboarding_completed_at, is_internal').eq('id', companyId).single(),
        supabase.from('company_documents').select('id, document_type').eq('company_id', companyId),
        supabase.from('company_api_credentials').select('id, provider, is_active').eq('company_id', companyId),
        supabase.from('vehicles').select('id').eq('company_id', companyId),
        supabase.from('vehicle_documents').select('id, vehicle_id, document_type').eq('status', 'pending_validation'),
        supabase.from('drivers').select('id, user_id').eq('company_id', companyId),
        supabase.from('driver_documents').select('id, driver_id, document_type').eq('status', 'pending_validation'),
      ]);

      const company = companyResult.data;
      const companyDocs = companyDocsResult.data || [];
      const apiCreds = apiCredsResult.data || [];
      const vehicles = vehiclesResult.data || [];
      const vehicleDocs = vehicleDocsResult.data || [];
      const drivers = driversResult.data || [];
      const driverDocs = driverDocsResult.data || [];

      // Set tour dismissed status
      setTourDismissed(company?.tour_dismissed ?? false);

      // Step 1: Company - name filled and exploitatievergunning uploaded
      const hasExploitatievergunning = companyDocs.some(d => d.document_type === 'exploitatievergunning');
      const step1Complete = !!(company?.name && company?.kbo_number && hasExploitatievergunning);

      // Step 2: API - Chiron credentials connected and active
      const chironActive = apiCreds.some(c => c.provider === 'chiron' && c.is_active);
      const step2Complete = chironActive;

      // Step 3: Plan selected OR internal account (bypasses Stripe)
      const step3Complete = !!company?.selected_plan_id || !!company?.is_internal;

      // Step 4: At least one vehicle with all required docs
      const requiredVehicleDocs = ['keuringsbewijs', 'papieren_wagen', 'exploitatievergunning'];
      const vehiclesWithAllDocs = vehicles.filter(v => {
        const vDocs = vehicleDocs.filter(d => d.vehicle_id === v.id);
        return requiredVehicleDocs.every(type => vDocs.some(d => d.document_type === type));
      });
      const step4Complete = vehiclesWithAllDocs.length > 0;

      // Step 5: At least one driver with all required docs
      const requiredDriverDocs = ['passport_id', 'rijbewijs', 'bestuurderspas'];
      const driversWithAllDocs = drivers.filter(d => {
        const dDocs = driverDocs.filter(doc => doc.driver_id === d.id);
        return requiredDriverDocs.every(type => dDocs.some(doc => doc.document_type === type));
      });
      const step5Complete = driversWithAllDocs.length > 0;

      // Step 6: At least one driver has login (user_id)
      const driversWithLogin = drivers.filter(d => d.user_id !== null);
      const step6Complete = driversWithLogin.length > 0;

      const completionStatus = [
        step1Complete,
        step2Complete,
        step3Complete,
        step4Complete,
        step5Complete,
        step6Complete,
      ];

      const allComplete = completionStatus.every(Boolean);

      // Send completion email only once when transitioning to complete state (and not already sent before)
      if (allComplete && !previouslyComplete.current && !hasTriggeredCompletionEmail.current && company?.contact_email && !company?.onboarding_completed_at) {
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
      }

      previouslyComplete.current = allComplete;

      setSteps(ONBOARDING_STEPS.map((s, i) => ({
        ...s,
        isComplete: completionStatus[i],
      })));
    } catch (error) {
      console.error('Error checking onboarding progress:', error);
    } finally {
      setIsLoading(false);
    }
  }, [companyId, isDevMode, sendOnboardingCompleteEmail]);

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

  // Check if all steps complete
  const isComplete = steps.every(s => s.isComplete);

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
