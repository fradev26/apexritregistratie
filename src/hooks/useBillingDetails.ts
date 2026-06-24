import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { BillingDetails, StoredBillingDetails } from '@/lib/billingDetails';

interface UseBillingDetailsResult {
  data: StoredBillingDetails | null;
  isLoading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  /**
   * Upsert overrides + address. Identity fields (company_name, vat_number,
   * billing_email, contact_name) are only persisted as overrides when they
   * differ from the companies row — otherwise stored as NULL so the merged
   * view falls back to the company source of truth.
   */
  upsert: (input: BillingDetails) => Promise<{ ok: boolean; error?: string }>;
}

function normalize(v?: string | null) {
  return (v ?? '').trim().toLowerCase();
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
    const { data: row, error: err } = await (supabase as any)
      .from('v_company_billing')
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

      // Load companies row to compare overrides
      const { data: company } = await supabase
        .from('companies')
        .select('name, btw_number, contact_email, contact_name')
        .eq('id', companyId)
        .maybeSingle();

      const overrideOrNull = (override: string | undefined, source: string | null | undefined) => {
        const o = (override ?? '').trim();
        if (!o) return null;
        if (normalize(o) === normalize(source)) return null;
        return o;
      };

      const cleanedVat = (input.vat_number ?? '').replace(/[\s.\-]/g, '').toUpperCase();

      const payload = {
        company_id: companyId,
        company_name: overrideOrNull(input.company_name, company?.name),
        vat_number: overrideOrNull(cleanedVat, company?.btw_number),
        billing_email: overrideOrNull(input.billing_email, company?.contact_email),
        contact_name: overrideOrNull(input.contact_name, company?.contact_name),
        address_line1: input.address_line1,
        address_line2: input.address_line2 || null,
        postal_code: input.postal_code,
        city: input.city,
        country: input.country || 'BE',
        peppol_id: input.peppol_id || null,
        peppol_scheme_id: (input as { peppol_scheme_id?: string }).peppol_scheme_id || null,
        peppol_endpoint_id: (input as { peppol_endpoint_id?: string }).peppol_endpoint_id || null,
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
