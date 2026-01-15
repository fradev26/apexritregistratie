import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export interface MonitoredCompany {
  id: string;
  name: string;
  kbo_number: string;
  btw_number: string | null;
  contact_email: string;
  contact_phone: string | null;
  status: string;
  created_at: string;
  admin_verification_status: string | null;
  admin_notes: string | null;
  has_api_credentials: boolean;
  has_active_subscription: boolean;
}

export function useCompanyMonitoring() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['admin-company-monitoring'],
    queryFn: async (): Promise<MonitoredCompany[]> => {
      // Fetch companies with their API credentials status
      const { data: companies, error } = await supabase
        .from('companies')
        .select(`
          id,
          name,
          kbo_number,
          btw_number,
          contact_email,
          contact_phone,
          status,
          created_at,
          admin_verification_status,
          admin_notes,
          company_api_credentials!left(id, is_active)
        `)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching companies:', error);
        throw error;
      }

      // Transform to include computed fields
      return (companies || []).map(company => ({
        id: company.id,
        name: company.name,
        kbo_number: company.kbo_number,
        btw_number: company.btw_number,
        contact_email: company.contact_email,
        contact_phone: company.contact_phone,
        status: company.status,
        created_at: company.created_at,
        admin_verification_status: company.admin_verification_status,
        admin_notes: company.admin_notes,
        has_api_credentials: Array.isArray(company.company_api_credentials) && 
          company.company_api_credentials.some((cred: { is_active: boolean }) => cred.is_active),
        has_active_subscription: false, // TODO: integrate with Stripe when needed
      }));
    },
  });

  const updateVerificationStatus = useMutation({
    mutationFn: async ({ 
      companyId, 
      status, 
      notes 
    }: { 
      companyId: string; 
      status?: string;
      notes?: string;
    }) => {
      const updateData: Record<string, string> = {};
      
      if (status !== undefined) {
        updateData.admin_verification_status = status;
      }
      if (notes !== undefined) {
        updateData.admin_notes = notes;
      }

      const { error } = await supabase
        .from('companies')
        .update(updateData)
        .eq('id', companyId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-company-monitoring'] });
      toast.success('Bedrijf bijgewerkt');
    },
    onError: (error) => {
      console.error('Error updating company:', error);
      toast.error('Fout bij bijwerken bedrijf');
    },
  });

  return {
    companies: query.data || [],
    isLoading: query.isLoading,
    error: query.error,
    updateVerificationStatus,
  };
}