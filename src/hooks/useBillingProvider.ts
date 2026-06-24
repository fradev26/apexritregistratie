import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

export type BillingProvider = 'stripe' | 'billit';

export function useBillingProvider() {
  const [provider, setProvider] = useState<BillingProvider>('stripe');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void supabase
      .from('site_settings')
      .select('value')
      .eq('key', 'billing_provider')
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return;
        const v = (data?.value as { provider?: string } | null)?.provider;
        setProvider(v === 'billit' ? 'billit' : 'stripe');
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { provider, loading };
}
