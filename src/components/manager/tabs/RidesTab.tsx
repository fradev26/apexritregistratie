import { useState, useEffect } from 'react';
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
import { Route, Search, Download } from 'lucide-react';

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
  { id: '1', ritnummer: 'RIT-001', chiron_status: 'completed', start_time: '2025-01-14T08:30:00Z', end_time: '2025-01-14T09:15:00Z', distance: 12.5, cost: 35.50, drivers: { name: 'Jan Janssen' }, vehicles: { nummerplaat: '1-ABC-123' } },
  { id: '2', ritnummer: 'RIT-002', chiron_status: 'completed', start_time: '2025-01-14T10:00:00Z', end_time: '2025-01-14T10:30:00Z', distance: 8.2, cost: 22.00, drivers: { name: 'Piet Pieters' }, vehicles: { nummerplaat: '1-DEF-456' } },
  { id: '3', ritnummer: 'RIT-003', chiron_status: 'in_progress', start_time: '2025-01-14T11:00:00Z', end_time: null, distance: null, cost: null, drivers: { name: 'Jan Janssen' }, vehicles: { nummerplaat: '1-ABC-123' } },
];

export function RidesTab({ companyId }: RidesTabProps) {
  const isDevMode = companyId === 'DEV_MODE';
  const [rides, setRides] = useState<Ride[]>(isDevMode ? MOCK_RIDES : []);
  const [isLoading, setIsLoading] = useState(!isDevMode);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    if (!isDevMode) {
      fetchRides();
    }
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

  const filteredRides = rides.filter((ride) => {
    const searchLower = searchTerm.toLowerCase();
    return (
      ride.ritnummer.toLowerCase().includes(searchLower) ||
      ride.drivers?.name.toLowerCase().includes(searchLower) ||
      ride.vehicles?.nummerplaat.toLowerCase().includes(searchLower)
    );
  });

  const getChironStatusColor = (status: string | null) => {
    switch (status) {
      case 'completed': return 'bg-green-500/20 text-green-500';
      case 'in_progress': return 'bg-blue-500/20 text-blue-500';
      case 'pending': return 'bg-yellow-500/20 text-yellow-500';
      case 'error': return 'bg-red-500/20 text-red-500';
      default: return 'bg-gray-500/20 text-gray-500';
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
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold flex items-center gap-2">
          <Route className="h-5 w-5" />
          Ritten ({rides.length})
        </h2>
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
            {searchTerm ? 'Geen ritten gevonden' : 'Nog geen ritten geregistreerd'}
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
                  <TableHead className="text-right">Bedrag</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRides.map((ride) => (
                  <TableRow key={ride.id}>
                    <TableCell className="font-mono">{ride.ritnummer}</TableCell>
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
                      {ride.cost ? `€${ride.cost.toFixed(2)}` : '-'}
                    </TableCell>
                    <TableCell>
                      <Badge className={getChironStatusColor(ride.chiron_status)}>
                        {ride.chiron_status || 'Onbekend'}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
