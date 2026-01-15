import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface Registration {
  id: string;
  company_name: string;
  kbo_number: string;
  btw_number: string | null;
  contact_name: string;
  contact_email: string;
  contact_phone: string | null;
  status: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

// This hook is kept for backwards compatibility but simplified
// Main monitoring functionality is now in useCompanyMonitoring
export function useRegistrations() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['admin-registrations'],
    queryFn: async (): Promise<Registration[]> => {
      const { data, error } = await supabase
        .from('company_registrations')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching registrations:', error);
        throw error;
      }

      return data || [];
    },
  });

  return {
    registrations: query.data || [],
    isLoading: query.isLoading,
    error: query.error,
  };
}
