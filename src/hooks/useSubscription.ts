import { useState, useEffect, useCallback } from 'react';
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
  isInternal: boolean;
  isAdmin: boolean;
}

export function useSubscription() {
  const [state, setState] = useState<SubscriptionState>({
    isLoading: true,
    subscribed: false,
    isTrialing: false,
    trialEnd: null,
    tierName: null,
    vehicleCount: null,
    subscriptionEnd: null,
    subscriptionId: null,
    isInternal: false,
    isAdmin: false,
  });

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
      
      const { data, error } = await supabase.functions.invoke('check-subscription');
      
      if (error) {
        console.error('Error checking subscription:', error);
        setState(prev => ({ ...prev, isLoading: false }));
        return;
      }

      setState({
        isLoading: false,
        subscribed: data.subscribed || false,
        isTrialing: data.is_trialing || false,
        trialEnd: data.trial_end || null,
        tierName: data.tier_name || null,
        vehicleCount: data.vehicle_count || null,
        subscriptionEnd: data.subscription_end || null,
        subscriptionId: data.subscription_id || null,
        isInternal: data.is_internal || false,
        isAdmin: data.is_admin || false,
      });
    } catch (error) {
      console.error('Error checking subscription:', error);
      setState(prev => ({ ...prev, isLoading: false }));
    }
  }, []);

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

  useEffect(() => {
    checkSubscription();
  }, [checkSubscription]);

  return {
    ...state,
    checkSubscription,
    openCustomerPortal,
  };
}
