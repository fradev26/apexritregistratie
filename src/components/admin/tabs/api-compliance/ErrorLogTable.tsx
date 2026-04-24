import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { format, formatDistanceToNow } from 'date-fns';
import { nl } from 'date-fns/locale';
import { AlertTriangle, ExternalLink, Filter, Search, Bug } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { CHIRON_ERROR_CODES, describeChironError } from '@/lib/chiron-error-codes';
import { useAdminChironErrorLog, type ErrorSource } from '@/hooks/useAdminChironErrorLog';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

const RANGE_OPTIONS: { value: string; label: string; hours: number | null }[] = [
  { value: '24h', label: 'Laatste 24u', hours: 24 },
  { value: '7d', label: 'Laatste 7 dagen', hours: 24 * 7 },
  { value: '30d', label: 'Laatste 30 dagen', hours: 24 * 30 },
  { value: 'all', label: 'Alles', hours: null },
];

interface Props {
  defaultCompanyId?: string | null;
}

export function ErrorLogTable({ defaultCompanyId = null }: Props) {
  const qc = useQueryClient();
  const [range, setRange] = useState('7d');
  const [source, setSource] = useState<ErrorSource>('both');
  const [errorCode, setErrorCode] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);

  const opt = RANGE_OPTIONS.find((r) => r.value === range)!;
  const fromDate = opt.hours ? new Date(Date.now() - opt.hours * 3600_000).toISOString() : null;

  const { data, isLoading } = useAdminChironErrorLog({
    companyId: defaultCompanyId,
    source,
    fromDate,
    search: search.trim() || undefined,
    errorCode: errorCode === 'all' ? null : errorCode,
  });

  const markResolved = async (entryId: string) => {
    if (!entryId.startsWith('live:')) {
      toast.info('Enkel live ritten kunnen als opgelost gemarkeerd worden.');
      return;
    }
    const rideId = entryId.slice('live:'.length);
    const { error } = await supabase
      .from('rides')
      .update({ is_error: false, manager_note: null })
      .eq('id', rideId);
    if (error) {
      toast.error('Kon rit niet markeren: ' + error.message);
      return;
    }
    toast.success('Rit gemarkeerd als opgelost');
    qc.invalidateQueries({ queryKey: ['admin-chiron-error-log'] });
    qc.invalidateQueries({ queryKey: ['admin-api-overview'] });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Bug className="h-5 w-5 text-destructive" />
          Foutlogboek
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Zoek ritnummer..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={range} onValueChange={setRange}>
            <SelectTrigger className="w-[170px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              {RANGE_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={source} onValueChange={(v) => setSource(v as ErrorSource)}>
            <SelectTrigger className="w-[140px]"><Filter className="h-4 w-4 mr-2" /><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="both">Live + Test</SelectItem>
              <SelectItem value="live">Enkel live</SelectItem>
              <SelectItem value="test">Enkel test</SelectItem>
            </SelectContent>
          </Select>
          <Select value={errorCode} onValueChange={setErrorCode}>
            <SelectTrigger className="w-[200px]"><SelectValue /></SelectTrigger>
            <SelectContent className="max-h-[300px]">
              <SelectItem value="all">Alle CH-codes</SelectItem>
              {Object.keys(CHIRON_ERROR_CODES).map((code) => (
                <SelectItem key={code} value={code}>{code}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {isLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : !data?.length ? (
          <p className="text-center text-muted-foreground text-sm py-12">Geen fouten gevonden voor deze filters.</p>
        ) : (
          <div className="overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tijd</TableHead>
                  <TableHead>Bron</TableHead>
                  <TableHead>Bedrijf</TableHead>
                  <TableHead>Ritnummer</TableHead>
                  <TableHead>CH-codes</TableHead>
                  <TableHead>Boodschap</TableHead>
                  <TableHead className="text-right">Acties</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((e) => {
                  const isOpen = expanded === e.id;
                  return (
                    <Collapsible key={e.id} asChild open={isOpen} onOpenChange={(o) => setExpanded(o ? e.id : null)}>
                      <>
                        <TableRow className={e.source === 'live' ? '' : 'bg-muted/30'}>
                          <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                            <div>{format(new Date(e.created_at), 'dd/MM HH:mm', { locale: nl })}</div>
                            <div className="text-[10px]">{formatDistanceToNow(new Date(e.created_at), { addSuffix: true, locale: nl })}</div>
                          </TableCell>
                          <TableCell>
                            <Badge variant={e.source === 'live' ? 'destructive' : 'outline'} className="text-xs">
                              {e.source === 'live' ? 'Live' : 'Test'}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-sm">{e.company_name ?? '—'}</TableCell>
                          <TableCell className="font-mono text-xs">{e.ritnummer}</TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {e.error_codes.length === 0 && <span className="text-xs text-muted-foreground">—</span>}
                              {e.error_codes.map((c) => (
                                <Badge key={c} variant="outline" className="text-xs" title={describeChironError(c)}>
                                  {c}
                                </Badge>
                              ))}
                            </div>
                          </TableCell>
                          <TableCell className="text-xs max-w-[280px] truncate text-destructive">
                            {e.error_message ?? '—'}
                          </TableCell>
                          <TableCell className="text-right">
                            <CollapsibleTrigger asChild>
                              <Button size="sm" variant="ghost">{isOpen ? 'Sluit' : 'Details'}</Button>
                            </CollapsibleTrigger>
                            {e.source === 'live' && (
                              <Button size="sm" variant="ghost" onClick={() => markResolved(e.id)} title="Markeer als opgelost">
                                ✓
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                        <CollapsibleContent asChild>
                          <TableRow>
                            <TableCell colSpan={7} className="bg-muted/40">
                              <div className="space-y-2 py-2">
                                {e.error_codes.length > 0 && (
                                  <div className="text-xs space-y-1">
                                    {e.error_codes.map((c) => (
                                      <div key={c} className="flex gap-2">
                                        <Badge variant="outline" className="text-xs">{c}</Badge>
                                        <span className="text-muted-foreground">{describeChironError(c)}</span>
                                      </div>
                                    ))}
                                  </div>
                                )}
                                <pre className="text-xs bg-background p-3 rounded border overflow-auto max-h-[260px]">
                                  {e.raw_response ? JSON.stringify(e.raw_response, null, 2) : (e.error_message ?? 'Geen extra data')}
                                </pre>
                              </div>
                            </TableCell>
                          </TableRow>
                        </CollapsibleContent>
                      </>
                    </Collapsible>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
