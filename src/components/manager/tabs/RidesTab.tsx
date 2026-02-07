import { useState, useEffect, useMemo, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { PaginationControls } from '@/components/ui/pagination-controls';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Route, Search, Download, TrendingUp, Clock, Car, Euro, Radio, RefreshCw, MessageSquare, AlertTriangle } from 'lucide-react';
import { RideNoteDialog } from '@/components/manager/dialogs/RideNoteDialog';

interface RidesTabProps {
  companyId: string;
}

interface Ride {
  id: string;
  ritnummer: string;
  chiron_status: string | null;
  start_time: string | null;
  end_time: string | null;
  distance: number | null;
  cost: number | null;
  drivers: { name: string } | null;
  vehicles: { nummerplaat: string } | null;
  manager_note: string | null;
  is_error: boolean;
}

// Mock rides for dev mode
const MOCK_RIDES: Ride[] = [
  { id: '1', ritnummer: 'RIT-001', chiron_status: 'aankomst', start_time: '2025-01-14T08:30:00Z', end_time: '2025-01-14T09:15:00Z', distance: 12.5, cost: 35.50, drivers: { name: 'Jan Janssen' }, vehicles: { nummerplaat: '1-ABC-123' }, manager_note: null, is_error: false },
  { id: '2', ritnummer: 'RIT-002', chiron_status: 'aankomst', start_time: '2025-01-14T10:00:00Z', end_time: '2025-01-14T10:30:00Z', distance: 8.2, cost: 22.00, drivers: { name: 'Piet Pieters' }, vehicles: { nummerplaat: '1-DEF-456' }, manager_note: 'Klant klaagde over omweg', is_error: true },
  { id: '3', ritnummer: 'RIT-003', chiron_status: 'vertrek', start_time: '2025-01-14T11:00:00Z', end_time: null, distance: null, cost: null, drivers: { name: 'Jan Janssen' }, vehicles: { nummerplaat: '1-ABC-123' }, manager_note: null, is_error: false },
];

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

export function RidesTab({ companyId }: RidesTabProps) {
  const { t } = useTranslation();
  const isDevMode = companyId === 'DEV_MODE';
  const [rides, setRides] = useState<Ride[]>(isDevMode ? MOCK_RIDES : []);
  const [isLoading, setIsLoading] = useState(!isDevMode);
  const [searchTerm, setSearchTerm] = useState('');
  const [isRealtimeConnected, setIsRealtimeConnected] = useState(false);
  
  // Note dialog state
  const [noteDialogOpen, setNoteDialogOpen] = useState(false);
  const [selectedRideForNote, setSelectedRideForNote] = useState<Ride | null>(null);
  
  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [totalCount, setTotalCount] = useState(0);
  
  // Stats from database (not from paginated rides)
  const [dbStats, setDbStats] = useState<{
    total_count: number;
    completed_count: number;
    in_progress_count: number;
    today_count: number;
    today_revenue: number;
    week_revenue: number;
    month_revenue: number;
    week_completed: number;
    month_completed: number;
    total_distance: number;
  } | null>(null);

  // Debounced search
  const [debouncedSearch, setDebouncedSearch] = useState('');
  
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setCurrentPage(1); // Reset to first page on search
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const fetchStats = useCallback(async () => {
    if (isDevMode) return;
    
    try {
      const { data, error } = await supabase.rpc('get_rides_stats', { p_company_id: companyId });
      if (error) {
        console.error('Error fetching stats:', error);
      } else if (data) {
        setDbStats(data as typeof dbStats);
      }
    } catch (err) {
      console.error('Unexpected error fetching stats:', err);
    }
  }, [companyId, isDevMode]);

  const fetchRides = useCallback(async () => {
    if (isDevMode) return;
    
    setIsLoading(true);
    
    try {
      const from = (currentPage - 1) * pageSize;
      const to = from + pageSize - 1;

      let query = supabase
        .from('rides')
        .select(`
          *,
          drivers(name),
          vehicles(nummerplaat)
        `, { count: 'exact' })
        .eq('company_id', companyId);

      // Apply search filter if present
      if (debouncedSearch) {
        query = query.or(`ritnummer.ilike.%${debouncedSearch}%`);
      }

      const { data, error, count } = await query
        .order('created_at', { ascending: false })
        .range(from, to);

      if (error) {
        toast.error(t('manager.rides.loadError'));
        console.error('Error fetching rides:', error);
      } else {
        setRides(data || []);
        setTotalCount(count || 0);
      }
    } catch (err) {
      console.error('Unexpected error fetching rides:', err);
      toast.error(t('manager.rides.unexpectedError'));
    } finally {
      setIsLoading(false);
    }
  }, [companyId, currentPage, pageSize, debouncedSearch, isDevMode, t]);

  useEffect(() => {
    if (!isDevMode) {
      fetchRides();
      fetchStats();
    }
  }, [fetchRides, fetchStats, isDevMode]);

  // Set up realtime subscription
  useEffect(() => {
    if (isDevMode) return;

    const channel = supabase
      .channel(`rides-${companyId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'rides',
          filter: `company_id=eq.${companyId}`,
        },
        async (payload) => {
          console.log('Realtime ride update:', payload);

          if (payload.eventType === 'INSERT') {
            // Fetch the full ride with relations
            const { data: newRide } = await supabase
              .from('rides')
              .select('*, drivers(name), vehicles(nummerplaat)')
              .eq('id', payload.new.id)
              .single();

            if (newRide) {
              setRides((prev) => [newRide, ...prev]);
              toast.info(`${t('manager.rides.newRideStarted')}: ${newRide.ritnummer}`);
              fetchStats(); // Refresh stats when new ride added
            }
          } else if (payload.eventType === 'UPDATE') {
            // Fetch the updated ride with relations
            const { data: updatedRide } = await supabase
              .from('rides')
              .select('*, drivers(name), vehicles(nummerplaat)')
              .eq('id', payload.new.id)
              .single();

            if (updatedRide) {
              setRides((prev) =>
                prev.map((ride) => (ride.id === updatedRide.id ? updatedRide : ride))
              );
              
              // Show toast if ride was completed
              if (payload.old.chiron_status === 'vertrek' && payload.new.chiron_status === 'aankomst') {
                toast.success(`${t('manager.rides.rideCompleted')}: ${updatedRide.ritnummer} - €${updatedRide.cost?.toFixed(2) || '0.00'}`);
              }
              fetchStats(); // Refresh stats when ride updated
            }
          } else if (payload.eventType === 'DELETE') {
            setRides((prev) => prev.filter((ride) => ride.id !== payload.old.id));
            fetchStats(); // Refresh stats when ride deleted
          }
        }
      )
      .subscribe((status) => {
        setIsRealtimeConnected(status === 'SUBSCRIBED');
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [companyId, isDevMode, t, fetchStats]);

  // Use database stats or fallback to mock/local for dev mode
  const stats = useMemo(() => {
    if (isDevMode) {
      // Dev mode mock stats
      const completedRides = rides.filter(r => r.chiron_status === 'aankomst');
      return {
        total: rides.length,
        completed: completedRides.length,
        inProgress: rides.filter(r => r.chiron_status === 'vertrek').length,
        todayCount: 3,
        todayRevenue: 92.50,
        weekRevenue: 92.50,
        monthRevenue: 92.50,
        totalDistance: completedRides.reduce((sum, r) => sum + (r.distance || 0), 0),
      };
    }
    
    // Use database stats for real data
    return {
      total: dbStats?.total_count ?? totalCount,
      completed: dbStats?.completed_count ?? 0,
      inProgress: dbStats?.in_progress_count ?? 0,
      todayCount: dbStats?.today_count ?? 0,
      todayRevenue: dbStats?.today_revenue ?? 0,
      weekRevenue: dbStats?.week_revenue ?? 0,
      monthRevenue: dbStats?.month_revenue ?? 0,
      totalDistance: dbStats?.total_distance ?? 0,
    };
  }, [isDevMode, rides, dbStats, totalCount]);

  const totalPages = Math.ceil(totalCount / pageSize);

  const handlePageChange = useCallback((page: number) => {
    setCurrentPage(page);
  }, []);

  const handlePageSizeChange = useCallback((size: number) => {
    setPageSize(size);
    setCurrentPage(1);
  }, []);

  const getChironStatusBadge = (status: string | null, isError: boolean) => {
    if (isError) {
      return <Badge className="bg-destructive/10 text-destructive border-destructive/20">{t('manager.rides.error')}</Badge>;
    }
    switch (status) {
      case 'aankomst':
        return <Badge className="bg-green-500/10 text-green-600 border-green-500/20">{t('manager.rides.completed')}</Badge>;
      case 'vertrek':
        return <Badge className="bg-blue-500/10 text-blue-600 border-blue-500/20">{t('manager.rides.inProgress')}</Badge>;
      default:
        return <Badge variant="outline">{status || t('manager.rides.unknown')}</Badge>;
    }
  };

  const handleOpenNoteDialog = useCallback((ride: Ride) => {
    setSelectedRideForNote(ride);
    setNoteDialogOpen(true);
  }, []);

  const handleNoteSaved = useCallback(() => {
    fetchRides();
    fetchStats();
  }, [fetchRides, fetchStats]);

  const exportToCSV = useCallback(async () => {
    // For export, fetch all rides (up to 10000 for safety)
    try {
      toast.info(t('manager.rides.exportPreparing'));
      
      let query = supabase
        .from('rides')
        .select(`
          *,
          drivers(name),
          vehicles(nummerplaat)
        `)
        .eq('company_id', companyId);

      if (debouncedSearch) {
        query = query.or(`ritnummer.ilike.%${debouncedSearch}%`);
      }

      const { data: exportRides, error } = await query
        .order('created_at', { ascending: false })
        .range(0, 9999);

      if (error) throw error;

      const headers = [
        t('manager.rides.rideNumber'), 
        t('manager.rides.driver'), 
        t('manager.rides.vehicle'), 
        t('manager.rides.startTime'), 
        t('manager.rides.endTime'), 
        t('manager.rides.distance') + ' (km)', 
        t('manager.rides.amount'), 
        t('manager.rides.status'),
        t('manager.rides.note')
      ];
      const csvContent = [
        headers.join(','),
        ...(exportRides || []).map((ride: any) =>
          [
            ride.ritnummer,
            ride.drivers?.name || '',
            ride.vehicles?.nummerplaat || '',
            ride.start_time ? new Date(ride.start_time).toLocaleString('nl-BE') : '',
            ride.end_time ? new Date(ride.end_time).toLocaleString('nl-BE') : '',
            ride.distance?.toFixed(2) || '',
            ride.cost?.toFixed(2) || '',
            ride.is_error ? t('manager.rides.error') : (ride.chiron_status || ''),
            `"${(ride.manager_note || '').replace(/"/g, '""')}"`,
          ].join(',')
        ),
      ].join('\n');

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `ritten_${new Date().toISOString().split('T')[0]}.csv`;
      link.click();
      
      toast.success(t('manager.rides.exportSuccess', { count: (exportRides || []).length }));
    } catch (err) {
      console.error('Export error:', err);
      toast.error(t('manager.rides.exportError'));
    }
  }, [companyId, debouncedSearch, t]);

  if (isLoading) {
    return <div className="text-center py-8">{t('common.loading')}</div>;
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t('manager.dashboard.ridesToday')}</CardTitle>
            <Route className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.todayCount}</div>
            <p className="text-xs text-muted-foreground">
              €{stats.todayRevenue.toFixed(2)} {t('manager.rides.todayRevenue')}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t('manager.dashboard.revenueWeek')}</CardTitle>
            <Euro className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">€{stats.weekRevenue.toFixed(2)}</div>
            <p className="text-xs text-muted-foreground">
              {t('manager.rides.last7Days')}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t('manager.dashboard.revenueMonth')}</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">€{stats.monthRevenue.toFixed(2)}</div>
            <p className="text-xs text-muted-foreground">
              {stats.completed} {t('manager.rides.completedRides')}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t('manager.dashboard.activeRides')}</CardTitle>
            <Clock className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">{stats.inProgress}</div>
            <p className="text-xs text-muted-foreground">
              {t('manager.dashboard.onTheRoad')}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Rides List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-semibold flex items-center gap-2">
              <Route className="h-5 w-5" />
              {t('manager.rides.title')} ({totalCount})
            </h2>
            {isRealtimeConnected && (
              <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/20 gap-1">
                <Radio className="h-3 w-3 animate-pulse" />
                {t('manager.rides.live')}
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button 
              variant="outline" 
              size="icon"
              onClick={fetchRides}
              disabled={isLoading}
              aria-label={t('manager.rides.refresh')}
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            </Button>
            <Button variant="outline" onClick={exportToCSV}>
              <Download className="h-4 w-4 mr-2" />
              {t('manager.rides.export')}
            </Button>
          </div>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={t('manager.rides.searchPlaceholder')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
            aria-label={t('manager.rides.searchPlaceholder')}
          />
        </div>

        {rides.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground">
              <Car className="h-12 w-12 mx-auto mb-2 opacity-50" />
              <p>{searchTerm ? t('manager.rides.noRidesFound') : t('manager.rides.noRides')}</p>
              <p className="text-xs mt-1">{t('manager.rides.noRidesDesc')}</p>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('manager.rides.rideNumber')}</TableHead>
                    <TableHead>{t('manager.rides.driver')}</TableHead>
                    <TableHead>{t('manager.rides.vehicle')}</TableHead>
                    <TableHead>{t('manager.rides.startTime')}</TableHead>
                    <TableHead>{t('manager.rides.endTime')}</TableHead>
                    <TableHead className="text-right">{t('manager.rides.distance')}</TableHead>
                    <TableHead className="text-right">{t('manager.rides.amount')}</TableHead>
                    <TableHead>{t('manager.rides.status')}</TableHead>
                    <TableHead className="text-center">{t('manager.rides.action')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rides.map((ride) => (
                    <TableRow key={ride.id}>
                      <TableCell className="font-mono text-sm">{ride.ritnummer}</TableCell>
                      <TableCell>{ride.drivers?.name || '-'}</TableCell>
                      <TableCell className="font-mono">{ride.vehicles?.nummerplaat || '-'}</TableCell>
                      <TableCell>
                        {ride.start_time
                          ? new Date(ride.start_time).toLocaleString('nl-BE', {
                              day: '2-digit',
                              month: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '-'}
                      </TableCell>
                      <TableCell>
                        {ride.end_time
                          ? new Date(ride.end_time).toLocaleString('nl-BE', {
                              day: '2-digit',
                              month: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '-'}
                      </TableCell>
                      <TableCell className="text-right">
                        {ride.distance ? `${ride.distance.toFixed(1)} km` : '-'}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {ride.cost ? `€${ride.cost.toFixed(2)}` : '-'}
                      </TableCell>
                      <TableCell>
                        {getChironStatusBadge(ride.chiron_status, ride.is_error)}
                      </TableCell>
                      <TableCell className="text-center">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleOpenNoteDialog(ride)}
                          className="relative"
                          aria-label={ride.manager_note ? t('manager.rides.editNote') : t('manager.rides.addNote')}
                        >
                          {ride.is_error ? (
                            <AlertTriangle className="h-4 w-4 text-destructive" />
                          ) : (
                            <MessageSquare className={`h-4 w-4 ${ride.manager_note ? 'text-primary' : 'text-muted-foreground'}`} />
                          )}
                          {ride.manager_note && !ride.is_error && (
                            <span className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-primary" />
                          )}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              
              {/* Pagination Controls */}
              <PaginationControls
                currentPage={currentPage}
                totalPages={totalPages}
                totalCount={totalCount}
                pageSize={pageSize}
                onPageChange={handlePageChange}
                onPageSizeChange={handlePageSizeChange}
                pageSizeOptions={PAGE_SIZE_OPTIONS}
                isLoading={isLoading}
              />
            </CardContent>
          </Card>
        )}
      </div>

      {/* Note Dialog */}
      <RideNoteDialog
        open={noteDialogOpen}
        onOpenChange={setNoteDialogOpen}
        ride={selectedRideForNote}
        onSaved={handleNoteSaved}
      />
    </div>
  );
}
