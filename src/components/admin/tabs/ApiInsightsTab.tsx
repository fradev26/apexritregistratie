import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Activity, CheckCircle, AlertTriangle, Clock, Plug } from 'lucide-react';
import { format, formatDistanceToNow, subHours, subDays, startOfDay } from 'date-fns';
import { nl } from 'date-fns/locale';
import { StatCard } from '../StatCard';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

interface RideRow {
  id: string;
  ritnummer: string;
  chiron_status: string | null;
  is_error: boolean | null;
  start_time: string | null;
  end_time: string | null;
  created_at: string;
  companies: { name: string } | null;
  drivers: { name: string } | null;
}

interface FailedTestRow {
  id: string;
  ritnummer: string;
  status: string;
  error_message: string | null;
  chiron_response: Record<string, unknown> | null;
  created_at: string;
  companies: { name: string } | null;
}

type RideStatus = 'completed' | 'active' | 'error' | 'stuck';

function getRideStatus(ride: RideRow): RideStatus {
  if (ride.is_error) return 'error';
  if (ride.chiron_status === 'aankomst' || ride.end_time) return 'completed';
  if (ride.start_time && !ride.end_time) {
    const startDate = new Date(ride.start_time);
    if (startDate < subHours(new Date(), 4)) return 'stuck';
    return 'active';
  }
  return 'active';
}

function StatusBadge({ status }: { status: RideStatus }) {
  const config: Record<RideStatus, { label: string; className: string }> = {
    completed: { label: 'Voltooid', className: 'bg-green-500/10 text-green-600 border-green-500/20' },
    active: { label: 'Onderweg', className: 'bg-blue-500/10 text-blue-600 border-blue-500/20' },
    error: { label: 'Fout', className: 'bg-red-500/10 text-red-600 border-red-500/20' },
    stuck: { label: 'Vastgelopen', className: 'bg-orange-500/10 text-orange-600 border-orange-500/20' },
  };
  const c = config[status];
  return <Badge className={c.className}>{c.label}</Badge>;
}

export function ApiInsightsTab() {
  const [expandedTest, setExpandedTest] = useState<string | null>(null);

  const { data: recentRides, isLoading: ridesLoading } = useQuery({
    queryKey: ['admin-api-rides'],
    queryFn: async () => {
      const { data } = await supabase
        .from('rides')
        .select('id, ritnummer, chiron_status, is_error, start_time, end_time, created_at, companies(name), drivers(name)')
        .order('created_at', { ascending: false })
        .limit(100);
      return (data || []) as unknown as RideRow[];
    },
  });

  const { data: failedTests, isLoading: testsLoading } = useQuery({
    queryKey: ['admin-failed-test-rides'],
    queryFn: async () => {
      const { data } = await supabase
        .from('chiron_test_rides')
        .select('id, ritnummer, status, error_message, chiron_response, created_at, companies(name)')
        .eq('success', false)
        .order('created_at', { ascending: false })
        .limit(50);
      return (data || []) as unknown as FailedTestRow[];
    },
  });

  const now = new Date();
  const todayStart = startOfDay(now);
  const sevenDaysAgo = subDays(now, 7);
  const fourHoursAgo = subHours(now, 4);

  const ridesToday = recentRides?.filter(r => !r.is_error && (r.chiron_status === 'aankomst' || r.end_time) && new Date(r.created_at) >= todayStart).length || 0;
  const activeRides = recentRides?.filter(r => !r.is_error && r.start_time && !r.end_time && new Date(r.start_time) >= fourHoursAgo).length || 0;
  const errorsWeek = recentRides?.filter(r => r.is_error && new Date(r.created_at) >= sevenDaysAgo).length || 0;
  const stuckRides = recentRides?.filter(r => !r.is_error && r.start_time && !r.end_time && new Date(r.start_time) < fourHoursAgo).length || 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard title="Ritten vandaag" value={ridesToday} icon={CheckCircle} trend="neutral" />
        <StatCard title="Actieve ritten" value={activeRides} icon={Activity} trend="neutral" />
        <StatCard title="Fouten (7d)" value={errorsWeek} icon={AlertTriangle} trend={errorsWeek > 0 ? 'down' : 'neutral'} />
        <StatCard title="Vastgelopen" value={stuckRides} icon={Clock} trend={stuckRides > 0 ? 'down' : 'neutral'} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Plug className="h-5 w-5 text-primary" />
            Recente API-activiteit
          </CardTitle>
        </CardHeader>
        <CardContent>
          {ridesLoading ? (
            <p className="text-muted-foreground text-sm">Laden...</p>
          ) : !recentRides?.length ? (
            <p className="text-muted-foreground text-sm">Geen recente ritten gevonden.</p>
          ) : (
            <div className="overflow-auto max-h-[400px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Ritnummer</TableHead>
                    <TableHead>Bedrijf</TableHead>
                    <TableHead>Chauffeur</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Tijdstip</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentRides.map(ride => {
                    const status = getRideStatus(ride);
                    return (
                      <TableRow key={ride.id} className={status === 'error' ? 'bg-red-500/5' : status === 'stuck' ? 'bg-orange-500/5' : ''}>
                        <TableCell className="font-mono text-sm">{ride.ritnummer}</TableCell>
                        <TableCell>{ride.companies?.name || '—'}</TableCell>
                        <TableCell>{ride.drivers?.name || '—'}</TableCell>
                        <TableCell><StatusBadge status={status} /></TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {formatDistanceToNow(new Date(ride.created_at), { addSuffix: true, locale: nl })}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <AlertTriangle className="h-5 w-5 text-destructive" />
            Mislukte testritten
          </CardTitle>
        </CardHeader>
        <CardContent>
          {testsLoading ? (
            <p className="text-muted-foreground text-sm">Laden...</p>
          ) : !failedTests?.length ? (
            <p className="text-muted-foreground text-sm">Geen mislukte testritten.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Bedrijf</TableHead>
                  <TableHead>Ritnummer</TableHead>
                  <TableHead>Foutmelding</TableHead>
                  <TableHead>Tijdstip</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {failedTests.map(test => (
                  <Collapsible key={test.id} asChild open={expandedTest === test.id} onOpenChange={(open) => setExpandedTest(open ? test.id : null)}>
                    <>
                      <CollapsibleTrigger asChild>
                        <TableRow className="cursor-pointer hover:bg-red-500/5">
                          <TableCell>{test.companies?.name || '—'}</TableCell>
                          <TableCell className="font-mono text-sm">{test.ritnummer}</TableCell>
                          <TableCell className="text-destructive text-sm max-w-[300px] truncate">{test.error_message || '—'}</TableCell>
                          <TableCell className="text-muted-foreground text-sm">
                            {format(new Date(test.created_at), 'dd/MM HH:mm', { locale: nl })}
                          </TableCell>
                        </TableRow>
                      </CollapsibleTrigger>
                      <CollapsibleContent asChild>
                        <TableRow>
                          <TableCell colSpan={4}>
                            <pre className="text-xs bg-muted p-3 rounded-md overflow-auto max-h-[200px]">
                              {test.chiron_response ? JSON.stringify(test.chiron_response, null, 2) : 'Geen response data'}
                            </pre>
                          </TableCell>
                        </TableRow>
                      </CollapsibleContent>
                    </>
                  </Collapsible>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
