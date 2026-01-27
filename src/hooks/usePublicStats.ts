import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface PublicStats {
  total_rides: number;
  active_vehicles: number;
  active_companies: number;
  last_updated: string;
  fallback?: boolean;
}

export function usePublicStats() {
  return useQuery({
    queryKey: ['public-stats'],
    queryFn: async (): Promise<PublicStats> => {
      const { data, error } = await supabase.functions.invoke('get-public-stats');
      
      if (error) {
        console.error('Error fetching public stats:', error);
        // Return fallback data on error
        return {
          total_rides: 19500,
          active_vehicles: 20,
          active_companies: 4,
          last_updated: new Date().toISOString(),
          fallback: true,
        };
      }
      
      return data as PublicStats;
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    refetchOnWindowFocus: false,
  });
}
