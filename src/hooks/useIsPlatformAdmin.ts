import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

/** UI-hint enkel; de echte controle gebeurt server-side (has_role in RPC's). */
export function useIsPlatformAdmin(): boolean {
  const { data } = useQuery({
    queryKey: ['is-platform-admin'],
    queryFn: async () => {
      const { data: s } = await supabase.auth.getSession();
      const uid = s.session?.user.id;
      if (!uid) return false;
      const { data: r } = await supabase.from('user_roles').select('role').eq('user_id', uid).eq('role', 'platform_admin').maybeSingle();
      return !!r;
    },
    staleTime: 5 * 60_000,
  });
  return !!data;
}
