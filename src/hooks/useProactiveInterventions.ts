import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';

export type InterventionStatus = 'open' | 'in_progress' | 'resolved' | 'dismissed';
export type InterventionTrigger =
  | 'chiron_error_burst'
  | 'onboarding_idle'
  | 'no_rides_after_first'
  | 'subscription_view_loop';

export interface ProactiveIntervention {
  id: string;
  company_id: string;
  trigger_type: InterventionTrigger;
  severity: 'low' | 'medium' | 'high';
  payload: Record<string, unknown>;
  status: InterventionStatus;
  resolution_note: string | null;
  resolved_at: string | null;
  created_at: string;
  company?: { name: string; contact_email: string | null; contact_phone: string | null } | null;
}

export function useProactiveInterventions(status: InterventionStatus | 'all' = 'open') {
  return useQuery({
    queryKey: ['proactive-interventions', status],
    queryFn: async () => {
      let q = supabase
        .from('proactive_interventions')
        .select('*, company:companies(name, contact_email, contact_phone)')
        .order('severity', { ascending: false })
        .order('created_at', { ascending: false });
      if (status !== 'all') q = q.eq('status', status);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as unknown as ProactiveIntervention[];
    },
  });
}

export function useRunStuckDetection() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc('detect_stuck_users');
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      const total = (data as Array<{ inserted_count: number }> | null)?.reduce(
        (s, r) => s + (r.inserted_count ?? 0),
        0,
      ) ?? 0;
      toast({ title: 'Detectie voltooid', description: `${total} nieuwe interventie(s) gevonden.` });
      qc.invalidateQueries({ queryKey: ['proactive-interventions'] });
    },
    onError: (e: Error) => {
      toast({ title: 'Detectie mislukt', description: e.message, variant: 'destructive' });
    },
  });
}

export function useResolveIntervention() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: { id: string; status: InterventionStatus; note?: string }) => {
      const { error } = await supabase.rpc('resolve_intervention', {
        _id: params.id,
        _status: params.status,
        _note: params.note ?? null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['proactive-interventions'] });
      toast({ title: 'Interventie bijgewerkt' });
    },
    onError: (e: Error) => {
      toast({ title: 'Bijwerken mislukt', description: e.message, variant: 'destructive' });
    },
  });
}
