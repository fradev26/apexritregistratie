import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

export type LifecycleState =
  | 'onboarding_free'
  | 'onboarding_in_progress'
  | 'api_not_configured'
  | 'api_validating'
  | 'api_configured'
  | 'active_paid_subscription'
  | 'paused'
  | 'cancelled';

export interface LifecycleSnapshot {
  lifecycleState: LifecycleState | null;
  apiHealth: 'unknown' | 'ok' | 'broken';
  paymentStatus: 'ok' | 'past_due' | 'failed' | null;
  billingBlockerReason: string | null;
  billingActivatedAt: string | null;
  isInternal: boolean;
  isOnboarding: boolean;
  isActive: boolean;
  isLoading: boolean;
}

const INITIAL: LifecycleSnapshot = {
  lifecycleState: null,
  apiHealth: 'unknown',
  paymentStatus: null,
  billingBlockerReason: null,
  billingActivatedAt: null,
  isInternal: false,
  isOnboarding: false,
  isActive: false,
  isLoading: true,
};

/**
 * Sprint 3.5 — single source of truth voor de bedrijfslevenscyclus.
 * Combineert RPC-call + realtime updates op companies-rij zodat
 * een activatie (API-completion) instant zichtbaar wordt.
 */
export function useLifecycleState(companyId?: string | null): LifecycleSnapshot & { refetch: () => Promise<void> } {
  const [state, setState] = useState<LifecycleSnapshot>(INITIAL);

  const fetchState = useCallback(async () => {
    if (!companyId) {
      setState({ ...INITIAL, isLoading: false });
      return;
    }
    const { data, error } = await supabase.rpc('get_lifecycle_state', { p_company_id: companyId });
    if (error || !data) {
      setState({ ...INITIAL, isLoading: false });
      return;
    }
    const d = data as Record<string, unknown>;
    setState({
      lifecycleState: (d.lifecycle_state as LifecycleState) ?? null,
      apiHealth: (d.api_health as LifecycleSnapshot['apiHealth']) ?? 'unknown',
      paymentStatus: (d.payment_status as LifecycleSnapshot['paymentStatus']) ?? null,
      billingBlockerReason: (d.billing_blocker_reason as string | null) ?? null,
      billingActivatedAt: (d.billing_activated_at as string | null) ?? null,
      isInternal: Boolean(d.is_internal),
      isOnboarding: Boolean(d.is_onboarding),
      isActive: Boolean(d.is_active),
      isLoading: false,
    });
  }, [companyId]);

  useEffect(() => {
    void fetchState();
  }, [fetchState]);

  // Realtime: when companies row changes (lifecycle_state, api_health, billing_activated_at) refetch.
  useEffect(() => {
    if (!companyId) return;
    const channel = supabase
      .channel(`lifecycle:${companyId}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'companies', filter: `id=eq.${companyId}` },
        () => void fetchState(),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [companyId, fetchState]);

  return { ...state, refetch: fetchState };
}
