import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

export type ApiHelpStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled';

export interface ApiSetupRequest {
  id: string;
  company_id: string;
  status: ApiHelpStatus;
  reason: string | null;
  contact_phone: string | null;
  preferred_contact_method: 'email' | 'phone';
  created_at: string;
  completed_at: string | null;
}

export function useApiSetupRequest(companyId: string | undefined) {
  const [activeRequest, setActiveRequest] = useState<ApiSetupRequest | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!companyId || companyId === 'DEV_MODE') {
      setLoading(false);
      return;
    }
    const { data } = await supabase
      .from('api_setup_requests')
      .select('*')
      .eq('company_id', companyId)
      .in('status', ['pending', 'in_progress'])
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    setActiveRequest((data as ApiSetupRequest) ?? null);
    setLoading(false);
  }, [companyId]);

  useEffect(() => { refresh(); }, [refresh]);

  const cancel = useCallback(async () => {
    if (!activeRequest) return;
    await supabase
      .from('api_setup_requests')
      .update({ status: 'cancelled' })
      .eq('id', activeRequest.id);
    await refresh();
  }, [activeRequest, refresh]);

  return { activeRequest, loading, refresh, cancel };
}
