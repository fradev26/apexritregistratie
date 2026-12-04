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
import { Route, Search, Download, Clock, Car, Radio, RefreshCw, MessageSquare, AlertTriangle, FileText, FileSpreadsheet } from 'lucide-react';
import { RideNoteDialog } from '@/components/manager/dialogs/RideNoteDialog';
import { downloadVervoersbewijs, downloadRittenstaat, getDienstnummer, getMissingDocumentFields, type CompanyDocumentInfo, type RideForDocument } from '@/lib/rideDocuments';
import { DocumentFieldsDialog, type DocumentField } from '@/components/manager/dialogs/DocumentFieldsDialog';
import { enrichLiveRideAddresses, loadCompanyDocumentInfo, loadShiftForRides } from '@/lib/documentData';
import { ChironOutboxAttention } from '@/components/shared/ChironOutboxAttention';
import { arrivalDeadlinePassed } from '@/lib/driverArrival';

interface RidesTabProps {
  companyId: string;
}

interface Ride {
  id: string;
  driver_id?: string | null;
  ritnummer: string;
  chiron_status: string | null;
  start_time: string | null;
  end_time: string | null;
  start_lat: number | null;
  start_lng: number | null;
  end_lat: number | null;
  end_lng: number | null;
  manager_note: string | null;
  driver_input_requested_at?: string | null;
  driver_input_received_at?: string | null;
  is_error: boolean;
  afstand_km: number | null;
  price_eur: number | null;
  pickup_address: string | null;
  dropoff_address: string | null;
  assigned_at: string | null;
  payment_method: 'cash' | 'card' | 'contract' | 'app' | null;
  ride_status: string | null;
  customers: { name: string } | null;
  drivers: { name: string; first_name: string | null; last_name: string | null; internal_number: string | null; bestuurderspasnummer: string | null } | null;
  vehicles: { nummerplaat: string; brand: string | null; model: string | null; internal_number: string | null } | null;
}

// Mock rides for dev mode
const MOCK_RIDES: Ride[] = [
  { id: '1', ritnummer: 'RIT-001', chiron_status: 'aankomst', ride_status: 'completed', start_time: '2025-01-14T08:30:00Z', end_time: '2025-01-14T09:15:00Z', assigned_at: '2025-01-14T08:20:00Z', start_lat: 51.0026, start_lng: 3.7028, end_lat: 51.0234, end_lng: 3.6881, pickup_address: 'Korenmarkt 1, 9000 Gent', dropoff_address: 'Veldstraat 1, 9000 Gent', payment_method: 'cash', customers: { name: 'Demo Klant' }, drivers: { name: 'Jan Janssen', first_name: 'Jan', last_name: 'Janssen', internal_number: '1', bestuurderspasnummer: 'BP-001' }, vehicles: { nummerplaat: '1-ABC-123', brand: 'Toyota', model: 'Prius', internal_number: '1' }, manager_note: null, is_error: false, afstand_km: 12.4, price_eur: 18.50 },
];

const RIDE_SELECT = `id, ritnummer, driver_id, chiron_status, ride_status, assigned_at, start_time, end_time, start_lat, start_lng, end_lat, end_lng, pickup_address, dropoff_address, payment_method, manager_note, is_error, afstand_km, price_eur, driver_input_requested_at, driver_input_received_at, customers(name), drivers(name, first_name, last_name, internal_number, bestuurderspasnummer), vehicles(nummerplaat, brand, model, internal_number)`;

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

export function RidesTab({ companyId }: RidesTabProps) {
  const { t } = useTranslation();
  const isDevMode = companyId === 'DEV_MODE';
  const [rides, setRides] = useState<Ride[]>(isDevMode ? MOCK_RIDES : []);
  const [isLoading, setIsLoading] = useState(!isDevMode);
  const [searchTerm, setSearchTerm] = useState('');
  const [isRealtimeConnected, setIsRealtimeConnected] = useState(false);
  const [companyInfo, setCompanyInfo] = useState<CompanyDocumentInfo | null>(null);
  
  // Note dialog state
  const [noteDialogOpen, setNoteDialogOpen] = useState(false);
  const [selectedRideForNote, setSelectedRideForNote] = useState<Ride | null>(null);
  const [docFields, setDocFields] = useState<{ kind: 'vervoersbewijs' | 'rittenstaat'; fields: DocumentField[]; ride?: Ride } | null>(null);
  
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
    week_completed: number;
    month_completed: number;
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
  // Fetch company info for document generation
  useEffect(() => {
    if (isDevMode) {
      setCompanyInfo({ name: 'Demo Taxi Co', kbo_number: '0123456789', btw_number: 'BE0123456789', contact_email: 'info@demo.taxi', contact_phone: '+32 123 456 789', address_line1: 'Voorbeeldstraat 1', postal_code: '1000', city: 'Brussel', exploitatievergunning_nummer: 'DEV-001', vat_rate_passenger: 6, complaint_authority: 'Demo klachtenloket', complaint_phone: '+32 2 000 00 00', licensing_municipality: 'Gemeente Demo', licensing_municipality_phone: '+32 2 000 00 01' });
      return;
    }
    const fetchCompany = async () => {
      const data = await loadCompanyDocumentInfo(companyId);
      if (data) setCompanyInfo(data);
    };
    fetchCompany();
  }, [companyId, isDevMode]);

  const fetchRides = useCallback(async () => {
    if (isDevMode) return;
    
    setIsLoading(true);
    
    try {
      const from = (currentPage - 1) * pageSize;
      const to = from + pageSize - 1;

      let query = supabase
        .from('rides')
        .select(RIDE_SELECT, { count: 'exact' })
        .eq('company_id', companyId)
        .eq('is_demo', false);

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
              .select(RIDE_SELECT)
              .eq('id', payload.new.id)
              .eq('is_demo', false)
              .maybeSingle();

            if (newRide) {
              setRides((prev) => [newRide, ...prev]);
              toast.info(`${t('manager.rides.newRideStarted')}: ${newRide.ritnummer}`);
              fetchStats();
            }
          } else if (payload.eventType === 'UPDATE') {
            // Fetch the updated ride with relations
            const { data: updatedRide } = await supabase
              .from('rides')
              .select(RIDE_SELECT)
              .eq('id', payload.new.id)
              .eq('is_demo', false)
              .maybeSingle();

            if (updatedRide) {
              setRides((prev) =>
                prev.map((ride) => (ride.id === updatedRide.id ? updatedRide : ride))
              );
              
              // Show toast if ride was completed
              if (payload.old.chiron_status === 'vertrek' && payload.new.chiron_status === 'aankomst') {
                toast.success(`${t('manager.rides.rideCompleted')}: ${updatedRide.ritnummer}`);
              }
              fetchStats();
            }
          } else if (payload.eventType === 'DELETE') {
            setRides((prev) => prev.filter((ride) => ride.id !== payload.old.id));
            fetchStats();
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
      return {
        total: rides.length,
        completed: rides.filter(r => r.chiron_status === 'aankomst').length,
        inProgress: rides.filter(r => r.chiron_status === 'vertrek').length,
        todayCount: 3,
      };
    }
    
    // Use database stats for real data
    return {
      total: dbStats?.total_count ?? totalCount,
      completed: dbStats?.completed_count ?? 0,
      inProgress: dbStats?.in_progress_count ?? 0,
      todayCount: dbStats?.today_count ?? 0,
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

  const isRideStuck = (ride: Ride) => {
    if (ride.chiron_status !== 'vertrek' || ride.is_error) return false;
    if (!ride.start_time) return false;
    const hoursAgo = (Date.now() - new Date(ride.start_time).getTime()) / (1000 * 60 * 60);
    return hoursAgo > 4;
  };

  const stuckRides = useMemo(() => rides.filter(isRideStuck), [rides]);

  const handleMarkAllStuckAsError = useCallback(async () => {
    if (stuckRides.length === 0) return;
    toast.info(t('manager.rides.closingViaApi'));
    try {
      let successCount = 0;
      let failCount = 0;
      for (const ride of stuckRides) {
        try {
          // Vastgelopen rit → taak "rit zonder aankomst" (aanvullen via ChironOutboxAttention).
          const { error: fnError } = await supabase.rpc('manager_flag_missing_arrival', { _ride_id: ride.id });
          if (fnError) {
            console.error(`[handleMarkAllStuckAsError] Error for ${ride.id}:`, fnError.message);
            failCount++;
          } else {
            successCount++;
          }
        } catch (err) {
          console.error(`[handleMarkAllStuckAsError] Error for ride ${ride.id}:`, err);
          failCount++;
        }
      }
      if (successCount > 0) {
        toast.success(t('manager.rides.stuckClosedViaApi', { count: successCount }));
      }
      if (failCount > 0) {
        toast.warning(t('manager.rides.stuckClosedPartialFail', { count: failCount }));
      }
      fetchRides();
      fetchStats();
    } catch (err) {
      console.error('Error marking stuck rides:', err);
      toast.error(t('manager.rides.unexpectedError'));
    }
  }, [stuckRides, t, fetchRides, fetchStats]);

  const getChironStatusBadge = (status: string | null, isError: boolean, ride?: Ride) => {
    if (isError) {
      return <Badge className="bg-destructive/10 text-destructive border-destructive/20">{t('manager.rides.error')}</Badge>;
    }
    switch (status) {
      case 'aankomst':
        return <Badge className="bg-green-500/10 text-green-600 border-green-500/20">{t('manager.rides.completed')}</Badge>;
      case 'vertrek':
        return (
          <div className="flex items-center gap-1.5">
            <Badge className="bg-blue-500/10 text-blue-600 border-blue-500/20">{t('manager.rides.inProgress')}</Badge>
            {ride && isRideStuck(ride) && (
              <Badge className="bg-orange-500/10 text-orange-600 border-orange-500/20 gap-1">
                <AlertTriangle className="h-3 w-3" />
                {t('manager.rides.possiblyStuck')}
              </Badge>
            )}
          </div>
        );
      case 'geannuleerd':
        return <Badge className="bg-orange-500/10 text-orange-600 border-orange-500/20">{t('manager.rides.cancelled')}</Badge>;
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

  const toDocumentRide = (ride: Ride): RideForDocument => ({ ...ride, customer_name: ride.customers?.name, driver_name: ride.drivers?.name || '-', driver_first_name: ride.drivers?.first_name, driver_last_name: ride.drivers?.last_name, driver_internal_number: ride.drivers?.internal_number, vehicle_nummerplaat: ride.vehicles?.nummerplaat || '-', vehicle_brand: ride.vehicles?.brand, vehicle_model: ride.vehicles?.model, vehicle_internal_number: ride.vehicles?.internal_number, bestuurderspasnummer: ride.drivers?.bestuurderspasnummer });

  const handleDownloadVervoersbewijs = useCallback(async (ride: Ride, info: CompanyDocumentInfo | null = companyInfo) => {
    if (!info) {
      toast.error('Bedrijfsgegevens niet beschikbaar');
      return;
    }
    const missing = getMissingDocumentFields(info, 'vervoersbewijs');
    const blocking = missing.filter((field) => field !== 'klachteninstantie');
    if (blocking.length) { toast.error(`Vul eerst aan bij Bedrijf-instellingen: ${blocking.join(', ')}`); return; }
    if (missing.includes('klachteninstantie')) { setDocFields({ kind: 'vervoersbewijs', fields: ['klachteninstantie'], ride }); return; }
    const enriched = await enrichLiveRideAddresses(ride);
    downloadVervoersbewijs(info, toDocumentRide(enriched));
    toast.success('Vervoersbewijs gedownload');
  }, [companyInfo]);

  const handleDownloadRittenstaat = useCallback(async (info: CompanyDocumentInfo | null = companyInfo) => {
    if (!info) {
      toast.error('Bedrijfsgegevens niet beschikbaar');
      return;
    }
    const completedRides = rides.filter(r => r.chiron_status === 'aankomst' && !r.is_error);
    if (completedRides.length === 0) {
      toast.error('Geen voltooide ritten om te exporteren');
      return;
    }
    const missing = getMissingDocumentFields(info, 'rittenstaat');
    const blocking = missing.filter((field) => field !== 'vergunningsnummer');
    if (blocking.length) { toast.error(`Vul eerst aan bij Bedrijf-instellingen: ${blocking.join(', ')}`); return; }
    if (missing.includes('vergunningsnummer')) { setDocFields({ kind: 'rittenstaat', fields: ['vergunningsnummer'] }); return; }
    const firstRide = completedRides[0];
    const serviceRides = completedRides.filter((ride) => ride.drivers?.bestuurderspasnummer === firstRide.drivers?.bestuurderspasnummer && ride.vehicles?.nummerplaat === firstRide.vehicles?.nummerplaat && ride.start_time?.slice(0, 10) === firstRide.start_time?.slice(0, 10));
    const enriched = await Promise.all(serviceRides.map(enrichLiveRideAddresses));
    const rideData = enriched.map(toDocumentRide);
    const earliestStart = serviceRides.map((ride) => ride.start_time).filter(Boolean).sort()[0];
    const shift = isDevMode ? null : await loadShiftForRides(firstRide.driver_id, earliestStart);
    downloadRittenstaat(info, rideData, getDienstnummer(rideData[0]), { shift });
    toast.success('Rittenstaat gedownload');
  }, [companyInfo, rides, isDevMode]);

  const exportToCSV = useCallback(async () => {
    // For export, fetch all rides (up to 10000 for safety)
    try {
      toast.info(t('manager.rides.exportPreparing'));
      
      let query = supabase
        .from('rides')
        .select(`
          id,
          ritnummer,
          chiron_status,
          start_time,
          end_time,
          manager_note,
          is_error,
          drivers(name),
          vehicles(nummerplaat)
        `)
        .eq('company_id', companyId)
        .eq('is_demo', false);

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
      {!isDevMode && <ChironOutboxAttention companyId={companyId} />}
      {/* Stuck rides warning */}
      {stuckRides.length > 0 && (
        <Card className="border-orange-500/30 bg-orange-500/5">
          <CardContent className="flex items-center justify-between py-4">
            <div className="flex items-center gap-3">
              <AlertTriangle className="h-5 w-5 text-orange-500" />
              <div>
                <p className="font-medium text-sm">{t('manager.rides.stuckRidesWarning', { count: stuckRides.length })}</p>
                <p className="text-xs text-muted-foreground">{t('manager.rides.stuckRidesDesc')}</p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={handleMarkAllStuckAsError} className="border-orange-500/30 text-orange-600 hover:bg-orange-500/10">
              <AlertTriangle className="h-3 w-3 mr-1" />
              {t('manager.rides.markAllStuckAsError')}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Stats Cards - Simplified */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t('manager.dashboard.ridesToday')}</CardTitle>
            <Route className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.todayCount}</div>
            <p className="text-xs text-muted-foreground">
              {stats.completed} {t('manager.rides.completedRides')}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t('manager.dashboard.totalRides')}</CardTitle>
            <Route className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total}</div>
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
            <Button variant="outline" onClick={() => handleDownloadRittenstaat()} disabled={rides.filter(r => r.chiron_status === 'aankomst' && !r.is_error).length === 0}>
              <FileSpreadsheet className="h-4 w-4 mr-2" />
              Rittenstaat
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
                      <TableCell>
                        {getChironStatusBadge(ride.chiron_status, ride.is_error, ride)}
                        {ride.driver_input_requested_at && <Badge variant="secondary" className="mt-1 whitespace-normal">{t(ride.driver_input_received_at ? 'driver.missingArrival.received' : arrivalDeadlinePassed(ride.start_time) ? 'driver.missingArrival.expired' : 'driver.missingArrival.awaiting')}</Badge>}
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="flex items-center justify-center gap-1">
                          {ride.chiron_status === 'aankomst' && !ride.is_error && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDownloadVervoersbewijs(ride)}
                              aria-label="Download vervoersbewijs"
                              title="Vervoersbewijs downloaden"
                            >
                              <FileText className="h-4 w-4 text-muted-foreground hover:text-primary" />
                            </Button>
                          )}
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
                        </div>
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
      {companyInfo && docFields && (
        <DocumentFieldsDialog
          open
          onOpenChange={(open) => { if (!open) setDocFields(null); }}
          companyId={companyId}
          company={companyInfo}
          fields={docFields.fields}
          documentLabel={docFields.kind === 'vervoersbewijs' ? 'het vervoersbewijs' : 'de rittenstaat'}
          onSaved={(patch) => {
            const updated = { ...companyInfo, ...patch };
            const pending = docFields;
            setCompanyInfo(updated);
            setDocFields(null);
            if (pending.kind === 'vervoersbewijs' && pending.ride) void handleDownloadVervoersbewijs(pending.ride, updated);
            if (pending.kind === 'rittenstaat') void handleDownloadRittenstaat(updated);
          }}
        />
      )}
      <RideNoteDialog
        open={noteDialogOpen}
        onOpenChange={setNoteDialogOpen}
        ride={selectedRideForNote}
        onSaved={handleNoteSaved}
      />
    </div>
  );
}
