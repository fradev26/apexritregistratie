import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { BillingDetails, StoredBillingDetails } from '@/lib/billingDetails';

interface UseBillingDetailsResult {
  data: StoredBillingDetails | null;
  isLoading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  upsert: (input: BillingDetails) => Promise<{ ok: boolean; error?: string }>;
}

export function useBillingDetails(companyId?: string | null): UseBillingDetailsResult {
  const [data, setData] = useState<StoredBillingDetails | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(!!companyId);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    if (!companyId) {
      setData(null);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    const { data: row, error: err } = await supabase
      .from('company_billing_details')
      .select('*')
      .eq('company_id', companyId)
      .maybeSingle();
    if (err) {
      setError(err.message);
      setData(null);
    } else {
      setData((row as StoredBillingDetails | null) ?? null);
      setError(null);
    }
    setIsLoading(false);
  }, [companyId]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const upsert = useCallback(
    async (input: BillingDetails) => {
      if (!companyId) return { ok: false, error: 'no_company' };
      const payload = {
        company_id: companyId,
        company_name: input.company_name,
        vat_number: input.vat_number || null,
        address_line1: input.address_line1,
        address_line2: input.address_line2 || null,
        postal_code: input.postal_code,
        city: input.city,
        country: input.country || 'BE',
        billing_email: input.billing_email,
        contact_name: input.contact_name,
        peppol_id: input.peppol_id || null,
      };
      const { error: err } = await supabase
        .from('company_billing_details')
        .upsert(payload, { onConflict: 'company_id' });
      if (err) {
        return { ok: false, error: err.message };
      }
      await fetchData();
      return { ok: true };
    },
    [companyId, fetchData]
  );

  return { data, isLoading, error, refetch: fetchData, upsert };
}
