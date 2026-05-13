import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { nl } from 'date-fns/locale';
import { CreditCard, RefreshCw, AlertTriangle, CheckCircle, XCircle, Clock, ExternalLink } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface WebhookEvent {
  event_id: string;
  type: string;
  status: string;
  error: string | null;
  received_at: string;
  processed_at: string | null;
  company_id: string | null;
  customer_id: string | null;
  subscription_id: string | null;
}

interface SyncRun {
  id: string;
  started_at: string;
  finished_at: string | null;
  companies_checked: number;
  companies_updated: number;
  errors: unknown;
  triggered_by: string;
}

interface DriftRow {
  id: string;
  name: string;
  status: string;
  subscription_status: string | null;
  stripe_subscription_id: string | null;
  stripe_customer_id: string | null;
  billing_mrr: number | null;
  last_stripe_sync_at: string | null;
  contact_email: string;
  reason: string;
}

const fmtDt = (s: string | null) => (s ? format(new Date(s), 'dd MMM HH:mm', { locale: nl }) : '—');

export function StripeHealthTab() {
  const qc = useQueryClient();
  const [syncing, setSyncing] = useState(false);

  const { data: events = [], isLoading: loadingEvents } = useQuery<WebhookEvent[]>({
    queryKey: ['stripe-webhook-events'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('stripe_webhook_events')
        .select('event_id, type, status, error, received_at, processed_at, company_id, customer_id, subscription_id')
        .order('received_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      return (data ?? []) as WebhookEvent[];
    },
  });

  const { data: runs = [] } = useQuery<SyncRun[]>({
    queryKey: ['stripe-sync-runs'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('stripe_sync_runs')
        .select('*')
        .order('started_at', { ascending: false })
        .limit(10);
      if (error) throw error;
      return (data ?? []) as SyncRun[];
    },
  });

  const { data: drift = [], isLoading: loadingDrift } = useQuery<DriftRow[]>({
    queryKey: ['stripe-drift'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('companies')
        .select('id, name, status, subscription_status, stripe_subscription_id, stripe_customer_id, billing_mrr, last_stripe_sync_at, contact_email')
        .order('name');
      if (error) throw error;
      const rows: DriftRow[] = [];
      for (const c of data ?? []) {
        const reasons: string[] = [];
        if (c.status === 'active' && !c.stripe_subscription_id) reasons.push('Status actief zonder Stripe-abonnement');
        if (c.billing_mrr && !c.stripe_subscription_id) reasons.push('MRR ingevuld zonder Stripe-abonnement');
        if (c.subscription_status && ['past_due', 'unpaid', 'incomplete'].includes(c.subscription_status) && c.status === 'active') reasons.push(`Stripe status = ${c.subscription_status}`);
        if (c.stripe_customer_id && !c.last_stripe_sync_at) reasons.push('Nooit gesynchroniseerd');
        if (reasons.length > 0) {
          rows.push({ ...(c as DriftRow), reason: reasons.join(' · ') });
        }
      }
      return rows;
    },
  });

  const forceSync = useMutation({
    mutationFn: async (companyId?: string) => {
      const { data, error } = await supabase.functions.invoke('stripe-sync-subscriptions', {
        body: companyId ? { company_id: companyId } : {},
      });
      if (error) throw error;
      return data;
    },
    onMutate: () => setSyncing(true),
    onSettled: () => setSyncing(false),
    onSuccess: (data: { checked: number; updated: number; errors: unknown[] }) => {
      toast.success(`Sync klaar — ${data.updated}/${data.checked} bijgewerkt`);
      qc.invalidateQueries({ queryKey: ['stripe-webhook-events'] });
      qc.invalidateQueries({ queryKey: ['stripe-sync-runs'] });
      qc.invalidateQueries({ queryKey: ['stripe-drift'] });
      qc.invalidateQueries({ queryKey: ['admin-companies'] });
    },
    onError: (e: Error) => toast.error(`Sync mislukt: ${e.message}`),
  });

  // Stats
  const last24h = events.filter(e => new Date(e.received_at) >= new Date(Date.now() - 24 * 3600 * 1000));
  const last7d = events.filter(e => new Date(e.received_at) >= new Date(Date.now() - 7 * 24 * 3600 * 1000));
  const errors24h = last24h.filter(e => e.status === 'error');
  const successRate24h = last24h.length === 0 ? 100 : Math.round(((last24h.length - errors24h.length) / last24h.length) * 100);

  const statusBadge = (s: string) => {
    if (s === 'processed') return <Badge className="bg-green-500/10 text-green-600 border-green-500/20"><CheckCircle className="h-3 w-3 mr-1" />OK</Badge>;
    if (s === 'error') return <Badge className="bg-red-500/10 text-red-600 border-red-500/20"><XCircle className="h-3 w-3 mr-1" />Fout</Badge>;
    if (s === 'ignored') return <Badge variant="outline"><Clock className="h-3 w-3 mr-1" />Genegeerd</Badge>;
    return <Badge variant="outline">{s}</Badge>;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <CreditCard className="h-6 w-6" /> Stripe Health
          </h2>
          <p className="text-muted-foreground">Webhook-logs, drift-detectie en handmatige reconciliatie</p>
        </div>
        <Button onClick={() => forceSync.mutate(undefined)} disabled={syncing}>
          <RefreshCw className={`h-4 w-4 mr-2 ${syncing ? 'animate-spin' : ''}`} />
          Synchroniseer nu
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Events 24u</p>
            <p className="text-2xl font-bold">{last24h.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Succesgraad 24u</p>
            <p className={`text-2xl font-bold ${successRate24h < 95 ? 'text-red-600' : 'text-green-600'}`}>{successRate24h}%</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Events 7d</p>
            <p className="text-2xl font-bold">{last7d.length}</p>
          </CardContent>
        </Card>
        <Card className={drift.length > 0 ? 'border-red-500/30 bg-red-500/5' : ''}>
          <CardContent className="p-4">
            <div className="flex items-center gap-1">
              <AlertTriangle className={`h-4 w-4 ${drift.length > 0 ? 'text-red-600' : 'text-muted-foreground'}`} />
              <p className="text-sm text-muted-foreground">Drift</p>
            </div>
            <p className={`text-2xl font-bold ${drift.length > 0 ? 'text-red-600' : ''}`}>{drift.length}</p>
          </CardContent>
        </Card>
      </div>

      {/* Drift table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <AlertTriangle className="h-4 w-4 text-red-600" />
            Drift bedrijven ({drift.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loadingDrift ? <Skeleton className="h-32" /> : drift.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">Geen drift gedetecteerd 🎉</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Bedrijf</TableHead>
                  <TableHead>Reden</TableHead>
                  <TableHead>Stripe status</TableHead>
                  <TableHead>Laatst gesync</TableHead>
                  <TableHead className="text-right">Actie</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {drift.map(c => (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium">{c.name}</TableCell>
                    <TableCell className="text-sm text-red-600">{c.reason}</TableCell>
                    <TableCell><Badge variant="outline">{c.subscription_status ?? '—'}</Badge></TableCell>
                    <TableCell className="text-sm text-muted-foreground">{fmtDt(c.last_stripe_sync_at)}</TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="outline" onClick={() => forceSync.mutate(c.id)} disabled={syncing}>
                        <RefreshCw className="h-3 w-3 mr-1" /> Sync
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Recent events */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recente webhook events</CardTitle>
        </CardHeader>
        <CardContent>
          {loadingEvents ? <Skeleton className="h-64" /> : events.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">Nog geen events ontvangen</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tijd</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Subscription</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Fout</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {events.map(e => (
                    <TableRow key={e.event_id}>
                      <TableCell className="text-xs whitespace-nowrap">{fmtDt(e.received_at)}</TableCell>
                      <TableCell className="font-mono text-xs">{e.type}</TableCell>
                      <TableCell>{statusBadge(e.status)}</TableCell>
                      <TableCell className="font-mono text-xs">
                        {e.subscription_id ? (
                          <a href={`https://dashboard.stripe.com/subscriptions/${e.subscription_id}`} target="_blank" rel="noreferrer" className="hover:text-primary inline-flex items-center gap-1">
                            {e.subscription_id.slice(0, 14)}… <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : '—'}
                      </TableCell>
                      <TableCell className="font-mono text-xs">{e.customer_id ? `${e.customer_id.slice(0, 14)}…` : '—'}</TableCell>
                      <TableCell className="text-xs text-red-600 max-w-xs truncate" title={e.error ?? undefined}>{e.error ?? '—'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Sync runs */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Reconciliatie runs</CardTitle>
        </CardHeader>
        <CardContent>
          {runs.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">Nog geen sync uitgevoerd</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Gestart</TableHead>
                  <TableHead>Bron</TableHead>
                  <TableHead className="text-center">Gecheckt</TableHead>
                  <TableHead className="text-center">Bijgewerkt</TableHead>
                  <TableHead className="text-center">Fouten</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {runs.map(r => {
                  const errs = Array.isArray(r.errors) ? r.errors.length : 0;
                  return (
                    <TableRow key={r.id}>
                      <TableCell className="text-sm">{fmtDt(r.started_at)}</TableCell>
                      <TableCell><Badge variant="outline">{r.triggered_by}</Badge></TableCell>
                      <TableCell className="text-center">{r.companies_checked}</TableCell>
                      <TableCell className="text-center">{r.companies_updated}</TableCell>
                      <TableCell className={`text-center ${errs > 0 ? 'text-red-600 font-semibold' : ''}`}>{errs}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
