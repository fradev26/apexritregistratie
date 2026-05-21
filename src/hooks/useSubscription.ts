import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface SubscriptionState {
  isLoading: boolean;
  subscribed: boolean;
  isTrialing: boolean;
  trialEnd: string | null;
  tierName: string | null;
  vehicleCount: number | null;
  subscriptionEnd: string | null;
  subscriptionId: string | null;
  subscriptionStatus: string | null;
  isInternal: boolean;
  isAdmin: boolean;
  source: 'stripe' | 'manual' | 'internal' | 'none';
  endsAt: string | null;
  cancelAtPeriodEnd: boolean;
  grantedBy: string | null;
  reason: string | null;
  conflict: boolean;
}


// Polling interval when waiting for subscription confirmation (5 seconds)
const POLLING_INTERVAL = 5000;
// How long to poll after checkout opened (2 minutes)
const POLLING_DURATION = 120000;

export function useSubscription(companyId?: string) {
  const [state, setState] = useState<SubscriptionState>({
    isLoading: true,
    subscribed: false,
    isTrialing: false,
    trialEnd: null,
    tierName: null,
    vehicleCount: null,
    subscriptionEnd: null,
    subscriptionId: null,
    subscriptionStatus: null,
    isInternal: false,
    isAdmin: false,
    source: 'none',
    endsAt: null,
    cancelAtPeriodEnd: false,
    grantedBy: null,
    reason: null,
    conflict: false,
  });

  
  const pollingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const pollingEndTimeRef = useRef<number | null>(null);

  const stopPolling = useCallback(() => {
    if (pollingTimeoutRef.current) {
      clearTimeout(pollingTimeoutRef.current);
      pollingTimeoutRef.current = null;
    }
    pollingEndTimeRef.current = null;
  }, []);

  const checkSubscription = useCallback(async () => {
    try {
      setState(prev => ({ ...prev, isLoading: true }));
      
      // First check if we have a valid session
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session) {
        // No session, user is not logged in - don't call the edge function
        setState(prev => ({ ...prev, isLoading: false, subscribed: false }));
        return;
      }
      
      const { data, error } = await supabase.functions.invoke('check-subscription', {
        body: companyId ? { company_id: companyId } : undefined,
      });
      
      if (error) {
        // If we get a 401/auth error, the session is invalid - sign out and redirect
        if (error.message?.includes('401') || error.message?.includes('Auth') || error.message?.includes('Unauthorized')) {
          console.log('Session expired, signing out and redirecting...');
          await supabase.auth.signOut();
          // Force redirect to login page
          window.location.href = '/manager/login';
          return;
        }
        console.error('Error checking subscription:', error);
        setState(prev => ({ ...prev, isLoading: false }));
        return;
      }

      const newState: SubscriptionState = {
        isLoading: false,
        subscribed: data.subscribed || false,
        isTrialing: data.is_trialing || false,
        trialEnd: data.trial_end || null,
        tierName: data.tier_name || null,
        vehicleCount: data.vehicle_count || null,
        subscriptionEnd: data.subscription_end || data.ends_at || null,
        subscriptionId: data.subscription_id || null,
        subscriptionStatus: data.subscription_status || data.status || null,
        isInternal: data.is_internal || false,
        isAdmin: data.is_admin || false,
        source: (data.source as SubscriptionState['source']) || 'none',
        endsAt: data.ends_at || data.subscription_end || null,
        cancelAtPeriodEnd: !!data.cancel_at_period_end,
        grantedBy: data.granted_by || null,
        reason: data.reason || null,
        conflict: !!data.conflict,
      };

      setState(newState);

      
      // If subscribed, stop polling
      if (newState.subscribed || newState.isInternal) {
        stopPolling();
      }
      
      return newState;
    } catch (error) {
      console.error('Error checking subscription:', error);
      setState(prev => ({ ...prev, isLoading: false }));
    }
  }, [stopPolling, companyId]);

  const startPolling = useCallback(() => {
    // Set polling end time
    pollingEndTimeRef.current = Date.now() + POLLING_DURATION;
    
    const poll = () => {
      // Check if we should still be polling
      if (!pollingEndTimeRef.current || Date.now() > pollingEndTimeRef.current) {
        stopPolling();
        return;
      }
      
      checkSubscription().then(() => {
        // If still not subscribed and within polling duration, continue polling
        if (pollingEndTimeRef.current && Date.now() < pollingEndTimeRef.current) {
          pollingTimeoutRef.current = setTimeout(poll, POLLING_INTERVAL);
        }
      });
    };
    
    // Start polling after a short delay
    pollingTimeoutRef.current = setTimeout(poll, POLLING_INTERVAL);
  }, [checkSubscription, stopPolling]);

  const openCustomerPortal = async () => {
    try {
      const { data, error } = await supabase.functions.invoke('customer-portal');
      
      if (error) {
        console.error('Error opening customer portal:', error);
        return;
      }

      if (data?.url) {
        window.open(data.url, '_blank');
      }
    } catch (error) {
      console.error('Error opening customer portal:', error);
    }
  };

  // Check when window gains focus (user returns from Stripe checkout)
  useEffect(() => {
    const handleFocus = () => {
      // Only check if we're not yet subscribed
      if (!state.subscribed && !state.isInternal) {
        checkSubscription();
      }
    };

    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [checkSubscription, state.subscribed, state.isInternal]);

  useEffect(() => {
    checkSubscription();
    
    return () => {
      stopPolling();
    };
  }, [checkSubscription, stopPolling]);

  return {
    ...state,
    checkSubscription,
    openCustomerPortal,
    startPolling,
    stopPolling,
  };
}
