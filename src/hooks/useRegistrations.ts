import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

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

  const updateStatus = useMutation({
    mutationFn: async ({ 
      id, 
      status, 
      notes 
    }: { 
      id: string; 
      status: string; 
      notes?: string;
    }) => {
      const { error } = await supabase
        .from('company_registrations')
        .update({ status, notes, updated_at: new Date().toISOString() })
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-registrations'] });
      toast.success('Status bijgewerkt');
    },
    onError: (error) => {
      console.error('Error updating status:', error);
      toast.error('Fout bij bijwerken status');
    },
  });

  const approveRegistration = useMutation({
    mutationFn: async (registration: Registration) => {
      // 1. Create company
      const { data: company, error: companyError } = await supabase
        .from('companies')
        .insert({
          name: registration.company_name,
          kbo_number: registration.kbo_number,
          btw_number: registration.btw_number,
          contact_email: registration.contact_email,
          contact_phone: registration.contact_phone,
          status: 'active',
          onboarding_step: 1,
        })
        .select()
        .single();

      if (companyError) throw companyError;

      // 2. Update registration status
      const { error: updateError } = await supabase
        .from('company_registrations')
        .update({ 
          status: 'approved', 
          updated_at: new Date().toISOString() 
        })
        .eq('id', registration.id);

      if (updateError) throw updateError;

      // 3. Create manager user account
      const { data: managerData, error: managerError } = await supabase.functions.invoke('create-manager-user', {
        body: {
          companyId: company.id,
          email: registration.contact_email,
          contactName: registration.contact_name,
          companyName: registration.company_name,
        },
      });

      if (managerError) {
        console.error('Failed to create manager user:', managerError);
        throw new Error('Bedrijf aangemaakt maar manager account kon niet worden aangemaakt');
      }

      // 4. Send credentials email with password reset link
      if (managerData?.resetLink) {
        try {
          await supabase.functions.invoke('send-manager-credentials-email', {
            body: {
              email: registration.contact_email,
              contactName: registration.contact_name,
              companyName: registration.company_name,
              resetLink: managerData.resetLink,
            },
          });
        } catch (emailError) {
          console.warn('Failed to send credentials email:', emailError);
          // Don't fail the whole operation for email
        }
      }

      return company;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-registrations'] });
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
      toast.success('Registratie goedgekeurd, bedrijf en manager account aangemaakt');
    },
    onError: (error) => {
      console.error('Error approving registration:', error);
      toast.error(error instanceof Error ? error.message : 'Fout bij goedkeuren registratie');
    },
  });

  const rejectRegistration = useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason?: string }) => {
      const { error } = await supabase
        .from('company_registrations')
        .update({ 
          status: 'rejected', 
          notes: reason,
          updated_at: new Date().toISOString() 
        })
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-registrations'] });
      toast.success('Registratie afgewezen');
    },
    onError: (error) => {
      console.error('Error rejecting registration:', error);
      toast.error('Fout bij afwijzen registratie');
    },
  });

  return {
    registrations: query.data || [],
    isLoading: query.isLoading,
    error: query.error,
    updateStatus,
    approveRegistration,
    rejectRegistration,
  };
}
