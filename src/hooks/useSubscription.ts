import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

/**
 * Sprint 3.6 — single source of truth: leest companies.lifecycle_state
 * (uit Sprint 3.5) als de bron voor billing-status, en valt terug op de
 * subscriptions-tabel voor plan/cycle/vehicle-metadata. `isTrialing`/`trialEnd`
 * worden bewust niet meer gevuld — het 7-dagen-trial-concept bestaat niet meer.
 */
interface SubscriptionState {
  isLoading: boolean;
  subscribed: boolean;
  /** @deprecated trial-concept verwijderd in Sprint 3.5. Altijd false. */
  isTrialing: boolean;
  /** @deprecated trial-concept verwijderd in Sprint 3.5. Altijd null. */
  trialEnd: string | null;
  tierName: string | null;
  vehicleCount: number | null;
  subscriptionEnd: string | null;
  subscriptionId: string | null;
  subscriptionStatus: string | null;
  isInternal: boolean;
  isAdmin: boolean;
  source: 'manual' | 'internal' | 'lifecycle' | 'none';
  endsAt: string | null;
  cancelAtPeriodEnd: boolean;
  grantedBy: string | null;
  reason: string | null;
  conflict: boolean;
  billingCycle: 'monthly' | 'yearly' | null;
  /** Lifecycle is de canonieke billing-state vanaf Sprint 3.5. */
  lifecycleState: string | null;
}

const INITIAL: SubscriptionState = {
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
  billingCycle: null,
  lifecycleState: null,
};

export function useSubscription(companyId?: string) {
  const [state, setState] = useState<SubscriptionState>(INITIAL);

  const checkSubscription = useCallback(async () => {
    if (!companyId) {
      setState({ ...INITIAL, isLoading: false });
      return;
    }

    setState((prev) => ({ ...prev, isLoading: true }));

    const { data: company } = await supabase
      .from('companies')
      .select('id, is_internal, lifecycle_state, payment_status')
      .eq('id', companyId)
      .maybeSingle();

    if (!company) {
      setState({ ...INITIAL, isLoading: false });
      return;
    }

    const lifecycleState = (company as { lifecycle_state?: string | null }).lifecycle_state ?? null;
    const paymentStatus = (company as { payment_status?: string | null }).payment_status ?? null;

    if (company.is_internal) {
      setState({
        ...INITIAL,
        isLoading: false,
        subscribed: true,
        isInternal: true,
        source: 'internal',
        tierName: 'Internal',
        vehicleCount: 999,
        subscriptionStatus: 'active',
        lifecycleState,
      });
      return;
    }

    const { data: sub } = await supabase
      .from('subscriptions')
      .select('id, plan_id, vehicle_count, billing_cycle, status, started_at, pricing_plans:plan_id(name)')
      .eq('company_id', companyId)
      .eq('status', 'active')
      .maybeSingle();

    // Lifecycle is de canonieke source of truth. Subscriptions-rij levert enkel metadata.
    const subscribed = lifecycleState === 'active_paid_subscription';

    if (!sub) {
      setState({
        ...INITIAL,
        isLoading: false,
        subscribed,
        subscriptionStatus: subscribed ? 'active' : paymentStatus,
        lifecycleState,
        source: subscribed ? 'lifecycle' : 'none',
      });
      return;
    }

    setState({
      ...INITIAL,
      isLoading: false,
      subscribed,
      subscriptionId: sub.id,
      subscriptionStatus: subscribed ? 'active' : paymentStatus,
      tierName: (sub as { pricing_plans?: { name?: string } }).pricing_plans?.name ?? null,
      vehicleCount: sub.vehicle_count,
      billingCycle: sub.billing_cycle as 'monthly' | 'yearly',
      source: 'manual',
      lifecycleState,
    });
  }, [companyId]);

  useEffect(() => {
    void checkSubscription();
  }, [checkSubscription]);

  // No-op helpers preserved for backward compat with existing UI
  const openCustomerPortal = useCallback(async () => {
    // Manual billing — no portal. Toast handled by caller.
  }, []);
  const startPolling = useCallback(() => {}, []);
  const stopPolling = useCallback(() => {}, []);

  return {
    ...state,
    checkSubscription,
    openCustomerPortal,
    startPolling,
    stopPolling,
  };
}
