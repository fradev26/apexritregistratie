import { useState, useEffect, useMemo, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface DailyRevenue {
  date: string;
  revenue: number;
  rides: number;
}

interface MonthlyRevenue {
  month: string;
  revenue: number;
  rides: number;
}

interface DriverLeaderboardEntry {
  driverId: string;
  name: string;
  rideCount: number;
  totalRevenue: number;
  rank: number;
}

interface DashboardStats {
  // Ride counts
  totalRides: number;
  ridesToday: number;
  ridesThisWeek: number;
  ridesThisMonth: number;
  activeRides: number;
  
  // Revenue
  revenueToday: number;
  revenueThisWeek: number;
  revenueThisMonth: number;
  revenueThisYear: number;
  revenuePreviousWeek: number;
  revenuePreviousMonth: number;
  
  // Chart data
  dailyRevenue: DailyRevenue[];
  monthlyRevenue: MonthlyRevenue[];
  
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
    revenueToday: 0,
    revenueThisWeek: 0,
    revenueThisMonth: 0,
    revenueThisYear: 0,
    revenuePreviousWeek: 0,
    revenuePreviousMonth: 0,
    dailyRevenue: [],
    monthlyRevenue: [],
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
      const thisYearStart = new Date(now.getFullYear(), 0, 1);
      
      const previousWeekStart = new Date(thisWeekStart);
      previousWeekStart.setDate(previousWeekStart.getDate() - 7);
      const previousMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const previousMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0);

      // Fetch aggregated stats using multiple targeted queries
      // Query 1: Total counts
      const [
        totalRidesResult,
        activeRidesResult,
        todayStatsResult,
        weekStatsResult,
        monthStatsResult,
        yearStatsResult,
        prevWeekStatsResult,
        prevMonthStatsResult,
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
          .select('cost')
          .eq('company_id', companyId)
          .in('chiron_status', ['aankomst', 'completed'])
          .gte('end_time', today.toISOString()),
        
        // This week stats
        supabase
          .from('rides')
          .select('cost')
          .eq('company_id', companyId)
          .in('chiron_status', ['aankomst', 'completed'])
          .gte('end_time', thisWeekStart.toISOString()),
        
        // This month stats
        supabase
          .from('rides')
          .select('cost')
          .eq('company_id', companyId)
          .in('chiron_status', ['aankomst', 'completed'])
          .gte('end_time', thisMonthStart.toISOString()),
        
        // This year stats - use range to avoid default limit
        supabase
          .from('rides')
          .select('cost')
          .eq('company_id', companyId)
          .in('chiron_status', ['aankomst', 'completed'])
          .gte('end_time', thisYearStart.toISOString())
          .range(0, 50000),
        
        // Previous week stats
        supabase
          .from('rides')
          .select('cost')
          .eq('company_id', companyId)
          .in('chiron_status', ['aankomst', 'completed'])
          .gte('end_time', previousWeekStart.toISOString())
          .lt('end_time', thisWeekStart.toISOString()),
        
        // Previous month stats
        supabase
          .from('rides')
          .select('cost')
          .eq('company_id', companyId)
          .in('chiron_status', ['aankomst', 'completed'])
          .gte('end_time', previousMonthStart.toISOString())
          .lte('end_time', previousMonthEnd.toISOString()),
      ]);

      // Calculate sums from results
      const sumCosts = (data: { cost: number | null }[] | null) => 
        (data || []).reduce((sum, r) => sum + (r.cost || 0), 0);

      const totalRides = totalRidesResult.count || 0;
      const activeRides = activeRidesResult.count || 0;
      const ridesToday = todayStatsResult.data?.length || 0;
      const revenueToday = sumCosts(todayStatsResult.data);
      const ridesThisWeek = weekStatsResult.data?.length || 0;
      const revenueThisWeek = sumCosts(weekStatsResult.data);
      const ridesThisMonth = monthStatsResult.data?.length || 0;
      const revenueThisMonth = sumCosts(monthStatsResult.data);
      const revenueThisYear = sumCosts(yearStatsResult.data);
      const revenuePreviousWeek = sumCosts(prevWeekStatsResult.data);
      const revenuePreviousMonth = sumCosts(prevMonthStatsResult.data);

      // Fetch daily revenue for chart (last 30 days) - limited scope, can fetch all
      const thirtyDaysAgo = new Date(today);
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      
      const { data: recentRides } = await supabase
        .from('rides')
        .select('end_time, cost, driver_id, drivers(name)')
        .eq('company_id', companyId)
        .in('chiron_status', ['aankomst', 'completed'])
        .gte('end_time', thirtyDaysAgo.toISOString())
        .order('end_time', { ascending: false });

      // Calculate daily revenue (last 30 days)
      const dailyRevenue: DailyRevenue[] = [];
      for (let i = 29; i >= 0; i--) {
        const date = new Date(today);
        date.setDate(date.getDate() - i);
        const nextDate = new Date(date);
        nextDate.setDate(nextDate.getDate() + 1);
        
        const dayRides = (recentRides || []).filter(r => {
          const endDate = r.end_time ? new Date(r.end_time) : null;
          return endDate && endDate >= date && endDate < nextDate;
        });
        
        dailyRevenue.push({
          date: date.toLocaleDateString('nl-BE', { day: '2-digit', month: 'short' }),
          revenue: dayRides.reduce((sum, r) => sum + (r.cost || 0), 0),
          rides: dayRides.length,
        });
      }

      // Calculate monthly revenue using aggregated queries for each month
      const monthlyRevenue: MonthlyRevenue[] = [];
      const monthlyQueries = [];
      
      for (let i = 11; i >= 0; i--) {
        const monthStart = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const monthEnd = new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59, 59);
        
        monthlyQueries.push(
          supabase
            .from('rides')
            .select('cost')
            .eq('company_id', companyId)
            .in('chiron_status', ['aankomst', 'completed'])
            .gte('end_time', monthStart.toISOString())
            .lte('end_time', monthEnd.toISOString())
            .range(0, 10000)
        );
      }
      
      const monthlyResults = await Promise.all(monthlyQueries);
      
      for (let i = 0; i < 12; i++) {
        const monthStart = new Date(now.getFullYear(), now.getMonth() - (11 - i), 1);
        const monthData = monthlyResults[i].data || [];
        
        monthlyRevenue.push({
          month: monthStart.toLocaleDateString('nl-BE', { month: 'short', year: '2-digit' }),
          revenue: monthData.reduce((sum, r) => sum + (r.cost || 0), 0),
          rides: monthData.length,
        });
      }

      // Calculate driver leaderboard from recent rides (30 days) for performance
      const driverStats = new Map<string, { name: string; rideCount: number; totalRevenue: number }>();
      (recentRides || []).forEach(ride => {
        const driverId = ride.driver_id;
        const driverName = (ride.drivers as any)?.name || 'Onbekend';
        const existing = driverStats.get(driverId) || { name: driverName, rideCount: 0, totalRevenue: 0 };
        existing.rideCount += 1;
        existing.totalRevenue += ride.cost || 0;
        driverStats.set(driverId, existing);
      });

      const driverLeaderboard: DriverLeaderboardEntry[] = Array.from(driverStats.entries())
        .map(([driverId, stats]) => ({
          driverId,
          name: stats.name,
          rideCount: stats.rideCount,
          totalRevenue: stats.totalRevenue,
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
        revenueToday,
        revenueThisWeek,
        revenueThisMonth,
        revenueThisYear,
        revenuePreviousWeek,
        revenuePreviousMonth,
        dailyRevenue,
        monthlyRevenue,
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
              const cost = (payload.new as any).cost;
              toast.success('Rit voltooid', {
                description: cost ? `Omzet: €${cost.toFixed(2)}` : undefined,
              });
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

  // Calculate trends
  const trends = useMemo(() => {
    const weekTrend = stats.revenuePreviousWeek > 0 
      ? ((stats.revenueThisWeek - stats.revenuePreviousWeek) / stats.revenuePreviousWeek) * 100 
      : 0;
    const monthTrend = stats.revenuePreviousMonth > 0 
      ? ((stats.revenueThisMonth - stats.revenuePreviousMonth) / stats.revenuePreviousMonth) * 100 
      : 0;
    
    return { weekTrend, monthTrend };
  }, [stats.revenueThisWeek, stats.revenuePreviousWeek, stats.revenueThisMonth, stats.revenuePreviousMonth]);

  return { ...stats, trends, refreshStats: fetchStats };
}

function generateMockStats(): DashboardStats {
  const dailyRevenue: DailyRevenue[] = [];
  const today = new Date();
  
  for (let i = 29; i >= 0; i--) {
    const date = new Date(today);
    date.setDate(date.getDate() - i);
    dailyRevenue.push({
      date: date.toLocaleDateString('nl-BE', { day: '2-digit', month: 'short' }),
      revenue: Math.floor(Math.random() * 500) + 100,
      rides: Math.floor(Math.random() * 15) + 3,
    });
  }

  const monthlyRevenue: MonthlyRevenue[] = [];
  for (let i = 11; i >= 0; i--) {
    const monthStart = new Date(today.getFullYear(), today.getMonth() - i, 1);
    monthlyRevenue.push({
      month: monthStart.toLocaleDateString('nl-BE', { month: 'short', year: '2-digit' }),
      revenue: Math.floor(Math.random() * 8000) + 2000,
      rides: Math.floor(Math.random() * 150) + 50,
    });
  }

  return {
    totalRides: 1247,
    ridesToday: 12,
    ridesThisWeek: 87,
    ridesThisMonth: 342,
    activeRides: 3,
    revenueToday: 345.50,
    revenueThisWeek: 2450.75,
    revenueThisMonth: 9876.50,
    revenueThisYear: 89543.25,
    revenuePreviousWeek: 2100.00,
    revenuePreviousMonth: 8500.00,
    dailyRevenue,
    monthlyRevenue,
    driverLeaderboard: [
      { driverId: '1', name: 'Jan Janssen', rideCount: 245, totalRevenue: 8750.00, rank: 1 },
      { driverId: '2', name: 'Piet Pieters', rideCount: 198, totalRevenue: 7200.00, rank: 2 },
      { driverId: '3', name: 'Klaas Kansen', rideCount: 156, totalRevenue: 5800.00, rank: 3 },
      { driverId: '4', name: 'Marie Martens', rideCount: 134, totalRevenue: 4950.00, rank: 4 },
      { driverId: '5', name: 'Anna Albers', rideCount: 112, totalRevenue: 4100.00, rank: 5 },
    ],
    isLoading: false,
    isRealtimeConnected: true,
  };
}
