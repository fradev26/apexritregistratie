import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface AdminApiOverviewRow {
  company_id: string;
  company_name: string;
  kbo_number: string;
  environment: 'test' | 'production';
  auth_method: string;
  is_active: boolean;
  test_total: number;
  test_success_unique: number;
  test_completed_at: string | null;
  rides_24h: number;
  errors_7d: number;
  last_error_at: string | null;
  last_error_note: string | null;
}

export function useAdminApiOverview() {
  return useQuery({
    queryKey: ['admin-api-overview'],
    queryFn: async (): Promise<AdminApiOverviewRow[]> => {
      const { data, error } = await supabase.rpc('get_admin_api_overview' as never);
      if (error) throw error;
      return (data || []) as unknown as AdminApiOverviewRow[];
    },
    refetchInterval: 30_000,
  });
}
