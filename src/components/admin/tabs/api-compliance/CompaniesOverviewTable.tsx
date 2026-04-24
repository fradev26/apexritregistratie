import { useMemo, useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { nl } from 'date-fns/locale';
import { Building2, Search, AlertTriangle, CheckCircle2, Zap, TestTube, Filter, RefreshCw } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useAdminApiOverview, type AdminApiOverviewRow } from '@/hooks/useAdminApiOverview';

interface Props {
  onSelect: (row: AdminApiOverviewRow) => void;
}

type EnvFilter = 'all' | 'test' | 'production';
type StateFilter = 'all' | 'errors' | 'incomplete' | 'production_ok';

export function CompaniesOverviewTable({ onSelect }: Props) {
  const { data, isLoading, refetch, isFetching } = useAdminApiOverview();
  const [search, setSearch] = useState('');
  const [envFilter, setEnvFilter] = useState<EnvFilter>('all');
  const [stateFilter, setStateFilter] = useState<StateFilter>('all');

  const rows = useMemo(() => {
    let r = data ?? [];
    if (search) {
      const s = search.toLowerCase();
      r = r.filter((x) => x.company_name.toLowerCase().includes(s) || x.kbo_number?.includes(s));
    }
    if (envFilter !== 'all') r = r.filter((x) => x.environment === envFilter);
    if (stateFilter === 'errors') r = r.filter((x) => x.errors_7d > 0);
    if (stateFilter === 'incomplete') r = r.filter((x) => x.test_success_unique < 10 && !x.test_completed_at);
    if (stateFilter === 'production_ok') r = r.filter((x) => x.environment === 'production' && x.errors_7d === 0);
    return r;
  }, [data, search, envFilter, stateFilter]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-lg">
            <Building2 className="h-5 w-5 text-primary" />
            Klanten met Chiron-koppeling
          </span>
          <Button variant="ghost" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={`h-4 w-4 mr-2 ${isFetching ? 'animate-spin' : ''}`} />
            Vernieuwen
          </Button>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Zoek bedrijf of KBO..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={envFilter} onValueChange={(v) => setEnvFilter(v as EnvFilter)}>
            <SelectTrigger className="w-[150px]">
              <Filter className="h-4 w-4 mr-2" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Alle omgevingen</SelectItem>
              <SelectItem value="test">Enkel test</SelectItem>
              <SelectItem value="production">Enkel productie</SelectItem>
            </SelectContent>
          </Select>
          <Select value={stateFilter} onValueChange={(v) => setStateFilter(v as StateFilter)}>
            <SelectTrigger className="w-[200px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Alle statussen</SelectItem>
              <SelectItem value="errors">Met fouten (7d)</SelectItem>
              <SelectItem value="incomplete">Testfase onvolledig</SelectItem>
              <SelectItem value="production_ok">Productie zonder fouten</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {isLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : rows.length === 0 ? (
          <p className="text-center text-muted-foreground text-sm py-12">Geen klanten gevonden.</p>
        ) : (
          <div className="overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Bedrijf</TableHead>
                  <TableHead>Omgeving</TableHead>
                  <TableHead>Auth</TableHead>
                  <TableHead>Testfase</TableHead>
                  <TableHead>Ritten 24u</TableHead>
                  <TableHead>Fouten 7d</TableHead>
                  <TableHead>Laatste fout</TableHead>
                  <TableHead className="text-right">Actie</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow
                    key={r.company_id}
                    className={r.errors_7d > 0 ? 'bg-destructive/5' : ''}
                  >
                    <TableCell>
                      <div className="font-medium">{r.company_name}</div>
                      <div className="text-xs text-muted-foreground font-mono">{r.kbo_number}</div>
                    </TableCell>
                    <TableCell>
                      <EnvBadge env={r.environment} active={r.is_active} />
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {r.auth_method === 'jwt_assertion' ? 'JWT RS256' : 'Client Creds'}
                    </TableCell>
                    <TableCell>
                      <TestPhaseBadge unique={r.test_success_unique} completedAt={r.test_completed_at} />
                    </TableCell>
                    <TableCell>{r.rides_24h}</TableCell>
                    <TableCell>
                      {r.errors_7d > 0 ? (
                        <Badge variant="destructive" className="gap-1">
                          <AlertTriangle className="h-3 w-3" /> {r.errors_7d}
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground">0</span>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {r.last_error_at
                        ? formatDistanceToNow(new Date(r.last_error_at), { addSuffix: true, locale: nl })
                        : '—'}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="outline" onClick={() => onSelect(r)}>
                        Detail
                      </Button>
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

function EnvBadge({ env, active }: { env: string; active: boolean }) {
  if (!active) return <Badge variant="outline" className="text-muted-foreground">Inactief</Badge>;
  if (env === 'production') {
    return (
      <Badge className="bg-green-500/10 text-green-700 border-green-500/30 gap-1">
        <Zap className="h-3 w-3" /> Productie
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="gap-1">
      <TestTube className="h-3 w-3" /> Test
    </Badge>
  );
}

function TestPhaseBadge({ unique, completedAt }: { unique: number; completedAt: string | null }) {
  if (completedAt) {
    return (
      <Badge className="bg-green-500/10 text-green-700 border-green-500/30 gap-1">
        <CheckCircle2 className="h-3 w-3" /> Voltooid
      </Badge>
    );
  }
  return (
    <span className={`text-sm ${unique >= 10 ? 'text-green-600' : 'text-muted-foreground'}`}>
      {unique}/10
    </span>
  );
}
