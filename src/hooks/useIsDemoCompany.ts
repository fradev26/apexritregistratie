import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

/** True when the company is a demo company (Apple review): Chiron screens stay hidden. */
export function useIsDemoCompany(companyId: string | null | undefined): boolean {
  const [isDemo, setIsDemo] = useState(false);
  useEffect(() => {
    if (!companyId || companyId === 'DEV_MODE') return;
    let cancelled = false;
    supabase.from('companies').select('is_demo').eq('id', companyId).maybeSingle()
      .then(({ data }) => { if (!cancelled) setIsDemo(data?.is_demo === true); });
    return () => { cancelled = true; };
  }, [companyId]);
  return isDemo;
}
