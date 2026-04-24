import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { nl } from 'date-fns/locale';
import { TestTube, CheckCircle2, XCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';

export function TestRidesTable() {
  const [statusFilter, setStatusFilter] = useState<'all' | 'success' | 'failed'>('all');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-test-rides-all', statusFilter],
    queryFn: async () => {
      let q = supabase
        .from('chiron_test_rides')
        .select('id, ritnummer, status, success, error_message, error_codes, created_at, companies(name)')
        .order('created_at', { ascending: false })
        .limit(150);
      if (statusFilter === 'success') q = q.eq('success', true);
      if (statusFilter === 'failed') q = q.eq('success', false);
      const { data } = await q;
      return data ?? [];
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between gap-2 text-lg">
          <span className="flex items-center gap-2">
            <TestTube className="h-5 w-5 text-primary" />
            Testrit-historiek
          </span>
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as any)}>
            <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Alle</SelectItem>
              <SelectItem value="success">Succesvol</SelectItem>
              <SelectItem value="failed">Mislukt</SelectItem>
            </SelectContent>
          </Select>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : !data?.length ? (
          <p className="text-center text-muted-foreground text-sm py-8">Geen testritten.</p>
        ) : (
          <div className="overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tijd</TableHead>
                  <TableHead>Bedrijf</TableHead>
                  <TableHead>Ritnummer</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Resultaat</TableHead>
                  <TableHead>Codes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((r: any) => (
                  <TableRow key={r.id}>
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      {format(new Date(r.created_at), 'dd/MM HH:mm', { locale: nl })}
                    </TableCell>
                    <TableCell className="text-sm">{r.companies?.name ?? '—'}</TableCell>
                    <TableCell className="font-mono text-xs">{r.ritnummer}</TableCell>
                    <TableCell><Badge variant="outline" className="text-xs">{r.status}</Badge></TableCell>
                    <TableCell>
                      {r.success ? (
                        <Badge className="bg-green-500/10 text-green-700 border-green-500/30 gap-1">
                          <CheckCircle2 className="h-3 w-3" /> OK
                        </Badge>
                      ) : (
                        <Badge variant="destructive" className="gap-1">
                          <XCircle className="h-3 w-3" /> Fout
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {(r.error_codes ?? []).map((c: string) => (
                          <Badge key={c} variant="outline" className="text-xs">{c}</Badge>
                        ))}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
