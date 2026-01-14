import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface AdminStats {
  registrations_24h: number;
  registrations_7d: number;
  registrations_30d: number;
  registrations_prev_7d: number;
  pending_registrations: number;
  total_companies: number;
  active_companies: number;
  companies_with_api: number;
  companies_with_plan: number;
  companies_onboarding_complete: number;
  total_vehicles: number;
  total_drivers: number;
  total_rides: number;
  rides_24h: number;
  rides_7d: number;
  avg_activation_days: number;
  // Revenue stats
  revenue_24h: number;
  revenue_7d: number;
  revenue_30d: number;
  revenue_365d: number;
  revenue_prev_7d: number;
  revenue_prev_30d: number;
}

export function useAdminStats() {
  return useQuery({
    queryKey: ['admin-stats'],
    queryFn: async (): Promise<AdminStats> => {
      const { data, error } = await supabase.rpc('get_admin_stats');
      
      if (error) {
        console.error('Error fetching admin stats:', error);
        throw error;
      }
      
      return data as unknown as AdminStats;
    },
    refetchInterval: 30000, // Refresh every 30 seconds
  });
}

// Calculate trend based on current vs previous period
export function calculateTrend(current: number, previous: number): { 
  change: number; 
  trend: 'up' | 'down' | 'neutral' 
} {
  if (previous === 0) {
    return { change: current > 0 ? 100 : 0, trend: current > 0 ? 'up' : 'neutral' };
  }
  
  const change = Math.round(((current - previous) / previous) * 100);
  
  return {
    change,
    trend: change > 0 ? 'up' : change < 0 ? 'down' : 'neutral'
  };
}
