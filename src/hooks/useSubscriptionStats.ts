import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface TierBreakdown {
  count: number;
  vehicles: number;
  revenue: number;
}

interface SubscriptionStats {
  mrr: number;
  active_subscriptions: number;
  total_vehicles: number;
  avg_per_subscription: number;
  avg_per_vehicle: number;
  tier_breakdown: Record<string, TierBreakdown>;
  trialing_subscriptions?: number;
  trialing_mrr?: number;
  estimated_mrr: number;
  pending_companies: number;
  pending_vehicles: number;
  total_mrr: number;
  total_potential_vehicles: number;
}

interface SubscriptionStatsState {
  isLoading: boolean;
  error: string | null;
  stats: SubscriptionStats | null;
}

export function useSubscriptionStats() {
  const [state, setState] = useState<SubscriptionStatsState>({
    isLoading: true,
    error: null,
    stats: null,
  });

  const fetchStats = useCallback(async () => {
    try {
      // Skip if not authenticated (avoids 500s after logout / on public pages)
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        setState({ isLoading: false, error: null, stats: null });
        return;
      }

      setState(prev => ({ ...prev, isLoading: true, error: null }));

      const { data, error } = await supabase.functions.invoke('get-subscription-stats');

      if (error) {
        console.error('Error fetching subscription stats:', error);
        setState(prev => ({ 
          ...prev, 
          isLoading: false, 
          error: error.message || 'Failed to fetch subscription stats' 
        }));
        return;
      }

      setState({
        isLoading: false,
        error: null,
        stats: data as SubscriptionStats,
      });
    } catch (error) {
      console.error('Error fetching subscription stats:', error);
      setState(prev => ({ 
        ...prev, 
        isLoading: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      }));
    }
  }, []);

  useEffect(() => {
    fetchStats();

    // Auto-refresh every 60 seconds
    const interval = setInterval(fetchStats, 60000);
    return () => clearInterval(interval);
  }, [fetchStats]);

  return {
    ...state,
    refetch: fetchStats,
  };
}
