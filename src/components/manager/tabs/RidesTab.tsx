import { useState, useEffect, useMemo } from 'react';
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
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Route, Search, Download, TrendingUp, Clock, Car, Euro, Radio } from 'lucide-react';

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
}

// Mock rides for dev mode
const MOCK_RIDES: Ride[] = [
  { id: '1', ritnummer: 'RIT-001', chiron_status: 'aankomst', start_time: '2025-01-14T08:30:00Z', end_time: '2025-01-14T09:15:00Z', distance: 12.5, cost: 35.50, drivers: { name: 'Jan Janssen' }, vehicles: { nummerplaat: '1-ABC-123' } },
  { id: '2', ritnummer: 'RIT-002', chiron_status: 'aankomst', start_time: '2025-01-14T10:00:00Z', end_time: '2025-01-14T10:30:00Z', distance: 8.2, cost: 22.00, drivers: { name: 'Piet Pieters' }, vehicles: { nummerplaat: '1-DEF-456' } },
  { id: '3', ritnummer: 'RIT-003', chiron_status: 'vertrek', start_time: '2025-01-14T11:00:00Z', end_time: null, distance: null, cost: null, drivers: { name: 'Jan Janssen' }, vehicles: { nummerplaat: '1-ABC-123' } },
];

export function RidesTab({ companyId }: RidesTabProps) {
  const isDevMode = companyId === 'DEV_MODE';
  const [rides, setRides] = useState<Ride[]>(isDevMode ? MOCK_RIDES : []);
  const [isLoading, setIsLoading] = useState(!isDevMode);
  const [searchTerm, setSearchTerm] = useState('');
  const [isRealtimeConnected, setIsRealtimeConnected] = useState(false);

  useEffect(() => {
    if (!isDevMode) {
      fetchRides();
    }
  }, [companyId, isDevMode]);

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
              toast.info(`Nieuwe rit gestart: ${newRide.ritnummer}`);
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
                toast.success(`Rit voltooid: ${updatedRide.ritnummer} - €${updatedRide.cost?.toFixed(2) || '0.00'}`);
              }
            }
          } else if (payload.eventType === 'DELETE') {
            setRides((prev) => prev.filter((ride) => ride.id !== payload.old.id));
          }
        }
      )
      .subscribe((status) => {
        setIsRealtimeConnected(status === 'SUBSCRIBED');
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [companyId, isDevMode]);

  const fetchRides = async () => {
    const { data, error } = await supabase
      .from('rides')
      .select(`
        *,
        drivers(name),
        vehicles(nummerplaat)
      `)
      .eq('company_id', companyId)
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) {
      toast.error('Kon ritten niet laden');
    } else {
      setRides(data || []);
    }
    setIsLoading(false);
  };

  // Calculate statistics
  const stats = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const thisWeek = new Date(today);
    thisWeek.setDate(thisWeek.getDate() - 7);
    const thisMonth = new Date(today);
    thisMonth.setDate(1);

    const completedRides = rides.filter(r => r.chiron_status === 'aankomst');
    const todayRides = completedRides.filter(r => r.end_time && new Date(r.end_time) >= today);
    const weekRides = completedRides.filter(r => r.end_time && new Date(r.end_time) >= thisWeek);
    const monthRides = completedRides.filter(r => r.end_time && new Date(r.end_time) >= thisMonth);

    return {
      total: rides.length,
      completed: completedRides.length,
      inProgress: rides.filter(r => r.chiron_status === 'vertrek').length,
      todayCount: todayRides.length,
      todayRevenue: todayRides.reduce((sum, r) => sum + (r.cost || 0), 0),
      weekRevenue: weekRides.reduce((sum, r) => sum + (r.cost || 0), 0),
      monthRevenue: monthRides.reduce((sum, r) => sum + (r.cost || 0), 0),
      totalDistance: completedRides.reduce((sum, r) => sum + (r.distance || 0), 0),
    };
  }, [rides]);

  const filteredRides = rides.filter((ride) => {
    const searchLower = searchTerm.toLowerCase();
    return (
      ride.ritnummer.toLowerCase().includes(searchLower) ||
      ride.drivers?.name.toLowerCase().includes(searchLower) ||
      ride.vehicles?.nummerplaat.toLowerCase().includes(searchLower)
    );
  });

  const getChironStatusBadge = (status: string | null) => {
    switch (status) {
      case 'aankomst':
        return <Badge className="bg-green-500/10 text-green-600 border-green-500/20">Voltooid</Badge>;
      case 'vertrek':
        return <Badge className="bg-blue-500/10 text-blue-600 border-blue-500/20">Onderweg</Badge>;
      default:
        return <Badge variant="outline">{status || 'Onbekend'}</Badge>;
    }
  };

  const exportToCSV = () => {
    const headers = ['Ritnummer', 'Chauffeur', 'Voertuig', 'Start', 'Einde', 'Afstand (km)', 'Bedrag', 'Status'];
    const csvContent = [
      headers.join(','),
      ...filteredRides.map((ride) =>
        [
          ride.ritnummer,
          ride.drivers?.name || '',
          ride.vehicles?.nummerplaat || '',
          ride.start_time ? new Date(ride.start_time).toLocaleString('nl-BE') : '',
          ride.end_time ? new Date(ride.end_time).toLocaleString('nl-BE') : '',
          ride.distance?.toFixed(2) || '',
          ride.cost?.toFixed(2) || '',
          ride.chiron_status || '',
        ].join(',')
      ),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `ritten_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
  };

  if (isLoading) {
    return <div className="text-center py-8">Laden...</div>;
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Ritten Vandaag</CardTitle>
            <Route className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.todayCount}</div>
            <p className="text-xs text-muted-foreground">
              €{stats.todayRevenue.toFixed(2)} omzet
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Omzet Deze Week</CardTitle>
            <Euro className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">€{stats.weekRevenue.toFixed(2)}</div>
            <p className="text-xs text-muted-foreground">
              laatste 7 dagen
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Omzet Deze Maand</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">€{stats.monthRevenue.toFixed(2)}</div>
            <p className="text-xs text-muted-foreground">
              {stats.completed} voltooide ritten
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Actieve Ritten</CardTitle>
            <Clock className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">{stats.inProgress}</div>
            <p className="text-xs text-muted-foreground">
              momenteel onderweg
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
              Ritgeschiedenis ({rides.length})
            </h2>
            {isRealtimeConnected && (
              <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/20 gap-1">
                <Radio className="h-3 w-3 animate-pulse" />
                Live
              </Badge>
            )}
          </div>
          <Button variant="outline" onClick={exportToCSV}>
            <Download className="h-4 w-4 mr-2" />
            Exporteren
          </Button>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Zoek op ritnummer, chauffeur of voertuig..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>

        {filteredRides.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground">
              <Car className="h-12 w-12 mx-auto mb-2 opacity-50" />
              <p>{searchTerm ? 'Geen ritten gevonden' : 'Nog geen ritten geregistreerd'}</p>
              <p className="text-xs mt-1">Ritten verschijnen hier zodra chauffeurs starten met rijden</p>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Ritnummer</TableHead>
                    <TableHead>Chauffeur</TableHead>
                    <TableHead>Voertuig</TableHead>
                    <TableHead>Start</TableHead>
                    <TableHead>Einde</TableHead>
                    <TableHead className="text-right">Afstand</TableHead>
                    <TableHead className="text-right">Bedrag</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRides.map((ride) => (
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
                        {getChironStatusBadge(ride.chiron_status)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
