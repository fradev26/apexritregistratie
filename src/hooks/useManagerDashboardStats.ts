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
      // Fetch all rides for the company
      const { data: rides, error } = await supabase
        .from('rides')
        .select('*, drivers(name)')
        .eq('company_id', companyId)
        .order('created_at', { ascending: false });

      if (error) throw error;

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

      // Calculate completed rides (support both 'aankomst' and 'completed' status)
      const completedRides = (rides || []).filter(r => 
        r.chiron_status === 'aankomst' || r.chiron_status === 'completed'
      );
      const activeRides = (rides || []).filter(r => r.chiron_status === 'vertrek');

      // Filter by date ranges
      const todayRides = completedRides.filter(r => r.end_time && new Date(r.end_time) >= today);
      const weekRides = completedRides.filter(r => r.end_time && new Date(r.end_time) >= thisWeekStart);
      const monthRides = completedRides.filter(r => r.end_time && new Date(r.end_time) >= thisMonthStart);
      const yearRides = completedRides.filter(r => r.end_time && new Date(r.end_time) >= thisYearStart);
      
      const previousWeekRides = completedRides.filter(r => {
        const endDate = r.end_time ? new Date(r.end_time) : null;
        return endDate && endDate >= previousWeekStart && endDate < thisWeekStart;
      });
      
      const previousMonthRides = completedRides.filter(r => {
        const endDate = r.end_time ? new Date(r.end_time) : null;
        return endDate && endDate >= previousMonthStart && endDate <= previousMonthEnd;
      });

      // Calculate revenue
      const sumRevenue = (rideList: typeof completedRides) => 
        rideList.reduce((sum, r) => sum + (r.cost || 0), 0);

      // Calculate daily revenue (last 30 days)
      const dailyRevenue: DailyRevenue[] = [];
      for (let i = 29; i >= 0; i--) {
        const date = new Date(today);
        date.setDate(date.getDate() - i);
        const nextDate = new Date(date);
        nextDate.setDate(nextDate.getDate() + 1);
        
        const dayRides = completedRides.filter(r => {
          const endDate = r.end_time ? new Date(r.end_time) : null;
          return endDate && endDate >= date && endDate < nextDate;
        });
        
        dailyRevenue.push({
          date: date.toLocaleDateString('nl-BE', { day: '2-digit', month: 'short' }),
          revenue: sumRevenue(dayRides),
          rides: dayRides.length,
        });
      }

      // Calculate monthly revenue (last 12 months)
      const monthlyRevenue: MonthlyRevenue[] = [];
      for (let i = 11; i >= 0; i--) {
        const monthStart = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const monthEnd = new Date(now.getFullYear(), now.getMonth() - i + 1, 0);
        
        const monthRidesData = completedRides.filter(r => {
          const endDate = r.end_time ? new Date(r.end_time) : null;
          return endDate && endDate >= monthStart && endDate <= monthEnd;
        });
        
        monthlyRevenue.push({
          month: monthStart.toLocaleDateString('nl-BE', { month: 'short', year: '2-digit' }),
          revenue: sumRevenue(monthRidesData),
          rides: monthRidesData.length,
        });
      }

      // Calculate driver leaderboard
      const driverStats = new Map<string, { name: string; rideCount: number; totalRevenue: number }>();
      completedRides.forEach(ride => {
        const driverId = ride.driver_id;
        const driverName = ride.drivers?.name || 'Onbekend';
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
        totalRides: (rides || []).length,
        ridesToday: todayRides.length,
        ridesThisWeek: weekRides.length,
        ridesThisMonth: monthRides.length,
        activeRides: activeRides.length,
        revenueToday: sumRevenue(todayRides),
        revenueThisWeek: sumRevenue(weekRides),
        revenueThisMonth: sumRevenue(monthRides),
        revenueThisYear: sumRevenue(yearRides),
        revenuePreviousWeek: sumRevenue(previousWeekRides),
        revenuePreviousMonth: sumRevenue(previousMonthRides),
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
