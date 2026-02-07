import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface DriverLeaderboardEntry {
  driverId: string;
  name: string;
  rideCount: number;
  rank: number;
}

interface DashboardStats {
  // Ride counts
  totalRides: number;
  ridesToday: number;
  ridesThisWeek: number;
  ridesThisMonth: number;
  activeRides: number;
  
  // Leaderboard
  driverLeaderboard: DriverLeaderboardEntry[];
  
  // Loading state
  isLoading: boolean;
  
  // Realtime connection status
  isRealtimeConnected: boolean;
}

export function useManagerDashboardStats(companyId: string) {
  const [stats, setStats] = useState<DashboardStats>({
    totalRides: 0,
    ridesToday: 0,
    ridesThisWeek: 0,
    ridesThisMonth: 0,
    activeRides: 0,
    driverLeaderboard: [],
    isLoading: true,
    isRealtimeConnected: false,
  });

  const fetchStats = useCallback(async () => {
    if (!companyId || companyId === 'DEV_MODE') {
      // Generate mock data for dev mode
      setStats(generateMockStats());
      return;
    }

    try {
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const thisWeekStart = new Date(today);
      thisWeekStart.setDate(today.getDate() - 7);
      const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);

      // Fetch aggregated stats using multiple targeted queries
      const [
        totalRidesResult,
        activeRidesResult,
        todayStatsResult,
        weekStatsResult,
        monthStatsResult,
      ] = await Promise.all([
        // Total completed rides
        supabase
          .from('rides')
          .select('id', { count: 'exact', head: true })
          .eq('company_id', companyId)
          .in('chiron_status', ['aankomst', 'completed']),
        
        // Active rides
        supabase
          .from('rides')
          .select('id', { count: 'exact', head: true })
          .eq('company_id', companyId)
          .eq('chiron_status', 'vertrek'),
        
        // Today stats
        supabase
          .from('rides')
          .select('id', { count: 'exact', head: true })
          .eq('company_id', companyId)
          .in('chiron_status', ['aankomst', 'completed'])
          .gte('end_time', today.toISOString()),
        
        // This week stats
        supabase
          .from('rides')
          .select('id', { count: 'exact', head: true })
          .eq('company_id', companyId)
          .in('chiron_status', ['aankomst', 'completed'])
          .gte('end_time', thisWeekStart.toISOString()),
        
        // This month stats
        supabase
          .from('rides')
          .select('id', { count: 'exact', head: true })
          .eq('company_id', companyId)
          .in('chiron_status', ['aankomst', 'completed'])
          .gte('end_time', thisMonthStart.toISOString()),
      ]);

      const totalRides = totalRidesResult.count || 0;
      const activeRides = activeRidesResult.count || 0;
      const ridesToday = todayStatsResult.count || 0;
      const ridesThisWeek = weekStatsResult.count || 0;
      const ridesThisMonth = monthStatsResult.count || 0;

      // Fetch recent rides for leaderboard (last 30 days)
      const thirtyDaysAgo = new Date(today);
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      
      const { data: recentRides } = await supabase
        .from('rides')
        .select('driver_id, drivers(name)')
        .eq('company_id', companyId)
        .in('chiron_status', ['aankomst', 'completed'])
        .gte('end_time', thirtyDaysAgo.toISOString())
        .order('end_time', { ascending: false });

      // Calculate driver leaderboard from recent rides
      const driverStats = new Map<string, { name: string; rideCount: number }>();
      (recentRides || []).forEach(ride => {
        const driverId = ride.driver_id;
        const driverName = (ride.drivers as any)?.name || 'Onbekend';
        const existing = driverStats.get(driverId) || { name: driverName, rideCount: 0 };
        existing.rideCount += 1;
        driverStats.set(driverId, existing);
      });

      const driverLeaderboard: DriverLeaderboardEntry[] = Array.from(driverStats.entries())
        .map(([driverId, stats]) => ({
          driverId,
          name: stats.name,
          rideCount: stats.rideCount,
          rank: 0,
        }))
        .sort((a, b) => b.rideCount - a.rideCount)
        .slice(0, 5)
        .map((entry, index) => ({ ...entry, rank: index + 1 }));

      setStats(prev => ({
        totalRides,
        ridesToday,
        ridesThisWeek,
        ridesThisMonth,
        activeRides,
        driverLeaderboard,
        isLoading: false,
        isRealtimeConnected: prev.isRealtimeConnected,
      }));
    } catch (error) {
      console.error('Error fetching dashboard stats:', error);
      setStats(prev => ({ ...prev, isLoading: false }));
    }
  }, [companyId]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  // Set up realtime subscription for rides
  useEffect(() => {
    if (!companyId || companyId === 'DEV_MODE') return;

    const channel = supabase
      .channel(`dashboard-rides-${companyId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'rides',
          filter: `company_id=eq.${companyId}`,
        },
        (payload) => {
          console.log('Dashboard realtime update:', payload.eventType);
          
          // Show toast notifications for ride events
          if (payload.eventType === 'INSERT') {
            toast.info('Nieuwe rit gestart', {
              description: 'Dashboard wordt bijgewerkt...',
            });
          } else if (payload.eventType === 'UPDATE') {
            const newStatus = (payload.new as any).chiron_status;
            const oldStatus = (payload.old as any).chiron_status;
            
            if (oldStatus === 'vertrek' && newStatus === 'aankomst') {
              toast.success('Rit voltooid');
            }
          }
          
          // Refresh stats on any change
          fetchStats();
        }
      )
      .subscribe((status) => {
        setStats(prev => ({
          ...prev,
          isRealtimeConnected: status === 'SUBSCRIBED',
        }));
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [companyId, fetchStats]);

  return { ...stats, refreshStats: fetchStats };
}

function generateMockStats(): DashboardStats {
  return {
    totalRides: 1247,
    ridesToday: 12,
    ridesThisWeek: 87,
    ridesThisMonth: 342,
    activeRides: 3,
    driverLeaderboard: [
      { driverId: '1', name: 'Jan Janssen', rideCount: 245, rank: 1 },
      { driverId: '2', name: 'Piet Pieters', rideCount: 198, rank: 2 },
      { driverId: '3', name: 'Klaas Kansen', rideCount: 156, rank: 3 },
      { driverId: '4', name: 'Marie Martens', rideCount: 134, rank: 4 },
      { driverId: '5', name: 'Anna Albers', rideCount: 112, rank: 5 },
    ],
    isLoading: false,
    isRealtimeConnected: true,
  };
}
