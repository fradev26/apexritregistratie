import { useQuery } from '@tanstack/react-query';
import { formatDistanceToNow } from 'date-fns';
import { nl } from 'date-fns/locale';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

interface Row {
  company_id: string; company_name: string; rides_total: number; sent: number; sent_with_warnings: number;
  to_correct: number; expired: number; open_departures: number; pending: number; last_success_at: string | null;
}

/** Fase 5.2 — outbox-naleving per bedrijf (RPC enkel voor platform_admin). */
export function ChironComplianceTable() {
  const { data, isLoading } = useQuery({
    queryKey: ['admin-chiron-compliance'],
    queryFn: async (): Promise<Row[]> => {
      const { data, error } = await supabase.rpc('get_admin_chiron_compliance' as never);
      if (error) throw error;
      return (data ?? []) as unknown as Row[];
    },
    refetchInterval: 60_000,
  });

  return (
    <Card>
      <CardHeader><CardTitle className="text-lg">Chiron-naleving per bedrijf</CardTitle></CardHeader>
      <CardContent className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Bedrijf</TableHead><TableHead className="text-right">Ritten</TableHead>
              <TableHead className="text-right">Verzonden</TableHead><TableHead className="text-right">Met waarschuwing</TableHead>
              <TableHead className="text-right">Te corrigeren</TableHead><TableHead className="text-right">Verlopen</TableHead>
              <TableHead className="text-right">Open vertrekken</TableHead><TableHead className="text-right">Wachtend</TableHead>
              <TableHead>Laatste succes</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && <TableRow><TableCell colSpan={9}>Laden…</TableCell></TableRow>}
            {!isLoading && (data ?? []).length === 0 && (
              <TableRow><TableCell colSpan={9} className="text-muted-foreground">Nog geen Chiron-berichten.</TableCell></TableRow>
            )}
            {(data ?? []).map((r) => (
              <TableRow key={r.company_id}>
                <TableCell className="font-medium">{r.company_name}</TableCell>
                <TableCell className="text-right">{r.rides_total}</TableCell>
                <TableCell className="text-right">{r.sent}</TableCell>
                <TableCell className="text-right">{r.sent_with_warnings}</TableCell>
                <TableCell className={`text-right ${r.to_correct > 0 ? 'text-destructive font-semibold' : ''}`}>{r.to_correct}</TableCell>
                <TableCell className={`text-right ${r.expired > 0 ? 'text-destructive font-semibold' : ''}`}>{r.expired}</TableCell>
                <TableCell className="text-right">{r.open_departures}</TableCell>
                <TableCell className="text-right">{r.pending}</TableCell>
                <TableCell className="text-muted-foreground">
                  {r.last_success_at ? formatDistanceToNow(new Date(r.last_success_at), { addSuffix: true, locale: nl }) : '—'}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
