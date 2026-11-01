import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { onAppReturn } from '@/lib/native';

export interface BillingGate { state: 'ok' | 'grace' | 'blocked'; deadline: string | null; grace_started_at: string | null; notice_sent_at: string | null; exempt: boolean }
export function useBillingGate(companyId: string) {
  const [gate, setGate] = useState<BillingGate | null>(null);
  const [error, setError] = useState(false);
  const refresh = useCallback(async () => {
    if (companyId === 'DEV_MODE' || companyId === 'admin-preview-company') { setGate({ state: 'ok', deadline: null, grace_started_at: null, notice_sent_at: null, exempt: false }); return; }
    try {
      const { data, error } = await supabase.rpc('billing_gate_status', { _company_id: companyId });
      setError(!!error);
      // Keep the last server decision during connectivity failures.
      if (!error && data) setGate(data as unknown as BillingGate);
    } catch {
      setError(true);
    }
  }, [companyId]);
  useEffect(() => {
    setGate(null);
    setError(false);
    void refresh();
    const timer = setInterval(() => void refresh(), 60000);
    const stop = onAppReturn(refresh);
    const channel = supabase.channel(`billing-gate:${companyId}`).on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'companies', filter: `id=eq.${companyId}` }, () => void refresh()).subscribe();
    return () => { clearInterval(timer); stop(); void supabase.removeChannel(channel); };
  }, [companyId, refresh]);
  useEffect(() => {
    if (!gate?.deadline || gate.state !== 'grace') return;
    const delay = new Date(gate.deadline).getTime() - Date.now();
    const timer = setTimeout(() => {
      // A previously confirmed deadline also expires offline, without a new login.
      if (Date.now() >= new Date(gate.deadline ?? '').getTime()) {
        setGate(current => current === gate ? { ...current, state: 'blocked' } : current);
      }
      void refresh();
    }, Math.min(Math.max(delay + 50, 0), 2147483647));
    return () => clearTimeout(timer);
  }, [gate, refresh]);
  return { gate, error, refresh };
}