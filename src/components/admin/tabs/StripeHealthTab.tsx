import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { nl } from 'date-fns/locale';
import { CreditCard, RefreshCw, AlertTriangle, CheckCircle, XCircle, Clock, ExternalLink, Settings, Copy, RotateCw } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface WebhookEvent {
  event_id: string;
  type: string;
  status: string;
  error: string | null;
  error_stack: string | null;
  received_at: string;
  processed_at: string | null;
  event_created_at: string | null;
  livemode: boolean | null;
  signature_verified: boolean | null;
  db_update_ok: boolean | null;
  company_id: string | null;
  company_id_resolved: string | null;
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
  company_id: string;
  company_name: string;
  status: string;
  subscription_status: string | null;
  stripe_subscription_id: string | null;
  stripe_customer_id: string | null;
  billing_mrr: number | null;
  last_stripe_sync_at: string | null;
  snapshot_at: string | null;
  last_seen_status: string | null;
  reason: string | null;
}

interface EnvCheck {
  secret_key_present: boolean;
  secret_key_mode: string;
  webhook_secret_present: boolean;
  webhook_secret_looks_valid: boolean;
  expected_webhook_url: string;
  account_id?: string;
  account_country?: string;
  account_business?: string | null;
  charges_enabled?: boolean;
  webhooks?: Array<{ id: string; url: string; status: string; enabled_events: string[]; matches_expected: boolean }>;
  matching_endpoint_count?: number;
  health_ok?: boolean;
  stripe_error?: string;
}

const fmtDt = (s: string | null) => (s ? format(new Date(s), 'dd MMM HH:mm', { locale: nl }) : '—');

export function StripeHealthTab() {
  const qc = useQueryClient();
  const [syncing, setSyncing] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [newSecret, setNewSecret] = useState<string | null>(null);

  const { data: env, isLoading: loadingEnv, refetch: refetchEnv } = useQuery<EnvCheck>({
    queryKey: ['stripe-env-check'],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke('stripe-env-check', { body: {} });
      if (error) throw error;
      return data as EnvCheck;
    },
  });

  const { data: events = [], isLoading: loadingEvents } = useQuery<WebhookEvent[]>({
    queryKey: ['stripe-webhook-events'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('stripe_webhook_events')
        .select('event_id, type, status, error, error_stack, received_at, processed_at, event_created_at, livemode, signature_verified, db_update_ok, company_id, company_id_resolved, customer_id, subscription_id')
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
    queryKey: ['stripe-drift-rpc'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_stripe_drift');
      if (error) throw error;
      return (data ?? []) as DriftRow[];
    },
  });

  const forceSync = useMutation({
    mutationFn: async (params: { companyId?: string; full?: boolean }) => {
      const body: Record<string, unknown> = {};
      if (params.companyId) body.company_id = params.companyId;
      if (params.full) body.mode = 'full';
      const { data, error } = await supabase.functions.invoke('stripe-sync-subscriptions', { body });
      if (error) throw error;
      return data;
    },
    onMutate: () => setSyncing(true),
    onSettled: () => setSyncing(false),
    onSuccess: (data: { checked: number; updated: number; errors: unknown[]; orphans?: unknown[]; mode?: string }) => {
      toast.success(`Sync (${data.mode ?? 'per-company'}) — ${data.updated}/${data.checked} bijgewerkt${data.orphans?.length ? `, ${data.orphans.length} orphan(s)` : ''}`);
      qc.invalidateQueries({ queryKey: ['stripe-webhook-events'] });
      qc.invalidateQueries({ queryKey: ['stripe-sync-runs'] });
      qc.invalidateQueries({ queryKey: ['stripe-drift-rpc'] });
      qc.invalidateQueries({ queryKey: ['admin-companies'] });
    },
    onError: (e: Error) => toast.error(`Sync mislukt: ${e.message}`),
  });

  const resetWebhook = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke('stripe-admin-tools', {
        body: { action: 'reset_webhook' },
      });
      if (error) throw error;
      return data as { secret: string; deleted: string[]; created: { id: string; url: string } };
    },
    onMutate: () => setResetting(true),
    onSettled: () => setResetting(false),
    onSuccess: (data) => {
      setNewSecret(data.secret);
      toast.success(`Webhook reset — ${data.deleted.length} verwijderd, 1 nieuw aangemaakt`);
      refetchEnv();
    },
    onError: (e: Error) => toast.error(`Reset mislukt: ${e.message}`),
  });

  // Stats
  const last24h = events.filter(e => new Date(e.received_at) >= new Date(Date.now() - 24 * 3600 * 1000));
  const last7d = events.filter(e => new Date(e.received_at) >= new Date(Date.now() - 7 * 24 * 3600 * 1000));
  const errors24h = last24h.filter(e => e.status === 'error');
  const successRate24h = last24h.length === 0 ? 100 : Math.round(((last24h.length - errors24h.length) / last24h.length) * 100);

  const statusBadge = (s: string) => {
    if (s === 'processed') return <Badge className="bg-green-500/10 text-green-600 border-green-500/20"><CheckCircle className="h-3 w-3 mr-1" />OK</Badge>;
    if (s === 'error') return <Badge className="bg-red-500/10 text-red-600 border-red-500/20"><XCircle className="h-3 w-3 mr-1" />Fout</Badge>;
    if (s === 'skipped') return <Badge variant="outline"><Clock className="h-3 w-3 mr-1" />Skip</Badge>;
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
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => forceSync.mutate({ full: false })} disabled={syncing}>
            <RefreshCw className={`h-4 w-4 mr-2 ${syncing ? 'animate-spin' : ''}`} />
            Sync (per company)
          </Button>
          <Button onClick={() => forceSync.mutate({ full: true })} disabled={syncing}>
            <RotateCw className={`h-4 w-4 mr-2 ${syncing ? 'animate-spin' : ''}`} />
            Force resync (Stripe → DB)
          </Button>
        </div>
      </div>

      {/* Environment & webhook setup */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Settings className="h-4 w-4" /> Stripe-omgeving
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {loadingEnv ? <Skeleton className="h-32" /> : !env ? (
            <p className="text-sm text-muted-foreground">Kon env-status niet ophalen.</p>
          ) : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                <div>
                  <p className="text-muted-foreground">Secret key</p>
                  <p className="font-medium">{env.secret_key_present ? <Badge className="bg-green-500/10 text-green-600">{env.secret_key_mode}</Badge> : <Badge variant="destructive">ontbreekt</Badge>}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Webhook secret</p>
                  <p className="font-medium">{env.webhook_secret_present && env.webhook_secret_looks_valid ? <Badge className="bg-green-500/10 text-green-600">OK</Badge> : <Badge variant="destructive">ontbreekt/ongeldig</Badge>}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Account</p>
                  <p className="font-medium">{env.account_id ?? '—'} {env.account_country ? `(${env.account_country})` : ''}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Webhook endpoints (matching)</p>
                  <p className="font-medium">
                    {env.matching_endpoint_count === 1 && env.health_ok ? <Badge className="bg-green-500/10 text-green-600">1 (OK)</Badge> :
                      <Badge variant="destructive">{env.matching_endpoint_count ?? 0}</Badge>}
                  </p>
                </div>
              </div>

              <div className="rounded-md bg-muted p-3 text-xs font-mono break-all flex items-center justify-between gap-2">
                <span>{env.expected_webhook_url}</span>
                <Button size="sm" variant="ghost" onClick={() => { navigator.clipboard.writeText(env.expected_webhook_url); toast.success('Gekopieerd'); }}>
                  <Copy className="h-3 w-3" />
                </Button>
              </div>

              {env.webhooks && env.webhooks.length > 0 && (
                <div className="space-y-1 text-xs">
                  {env.webhooks.map(w => (
                    <div key={w.id} className="flex items-center justify-between border rounded px-2 py-1">
                      <span className="font-mono truncate mr-2">{w.url}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <Badge variant={w.matches_expected ? 'default' : 'outline'}>{w.status}</Badge>
                        <span className="text-muted-foreground">{w.enabled_events.length} events</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <p className="text-xs text-muted-foreground">
                  Reset verwijdert <strong>alle</strong> bestaande webhook-endpoints en maakt 1 nieuw endpoint met de exacte event-set.
                  Het nieuwe secret moet daarna in <code>STRIPE_WEBHOOK_SECRET</code> geplakt worden.
                </p>
                <Button variant="destructive" onClick={() => resetWebhook.mutate()} disabled={resetting}>
                  <RotateCw className={`h-4 w-4 mr-2 ${resetting ? 'animate-spin' : ''}`} />
                  Reset webhook
                </Button>
              </div>

              {newSecret && (
                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertTitle>Nieuw webhook secret — kopieer NU</AlertTitle>
                  <AlertDescription className="space-y-2">
                    <p>Plak deze waarde in de secret <code>STRIPE_WEBHOOK_SECRET</code>. Hij wordt slechts één keer getoond.</p>
                    <div className="rounded bg-background p-2 font-mono text-xs break-all flex items-center justify-between gap-2">
                      <span>{newSecret}</span>
                      <Button size="sm" variant="ghost" onClick={() => { navigator.clipboard.writeText(newSecret); toast.success('Gekopieerd'); }}>
                        <Copy className="h-3 w-3" />
                      </Button>
                    </div>
                    <Button size="sm" variant="outline" onClick={() => setNewSecret(null)}>Sluiten</Button>
                  </AlertDescription>
                </Alert>
              )}
            </>
          )}
        </CardContent>
      </Card>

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
              <p className="text-sm text-muted-foreground">Drift (verified)</p>
            </div>
            <p className={`text-2xl font-bold ${drift.length > 0 ? 'text-red-600' : ''}`}>{drift.length}</p>
          </CardContent>
        </Card>
      </div>

      {/* Drift via RPC */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <AlertTriangle className="h-4 w-4 text-red-600" />
            Drift bedrijven ({drift.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loadingDrift ? <Skeleton className="h-32" /> : drift.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">Geen drift gedetecteerd 🎉 (na recente sync)</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Bedrijf</TableHead>
                  <TableHead>Reden</TableHead>
                  <TableHead>Lokale status</TableHead>
                  <TableHead>Stripe status</TableHead>
                  <TableHead>Snapshot</TableHead>
                  <TableHead className="text-right">Actie</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {drift.map(c => (
                  <TableRow key={c.company_id}>
                    <TableCell className="font-medium">{c.company_name}</TableCell>
                    <TableCell className="text-sm text-red-600">{c.reason}</TableCell>
                    <TableCell><Badge variant="outline">{c.subscription_status ?? c.status}</Badge></TableCell>
                    <TableCell><Badge variant="outline">{c.last_seen_status ?? '—'}</Badge></TableCell>
                    <TableCell className="text-sm text-muted-foreground">{fmtDt(c.snapshot_at)}</TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="outline" onClick={() => forceSync.mutate({ companyId: c.company_id })} disabled={syncing}>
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
                    <TableHead>Mode</TableHead>
                    <TableHead>Sig</TableHead>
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
                      <TableCell className="text-xs">{e.livemode === true ? <Badge variant="outline">live</Badge> : e.livemode === false ? <Badge variant="outline">test</Badge> : '—'}</TableCell>
                      <TableCell>{e.signature_verified === false ? <Badge variant="destructive">fail</Badge> : e.signature_verified === true ? <CheckCircle className="h-3 w-3 text-green-600" /> : '—'}</TableCell>
                      <TableCell>{statusBadge(e.status)}</TableCell>
                      <TableCell className="font-mono text-xs">
                        {e.subscription_id ? (
                          <a href={`https://dashboard.stripe.com/subscriptions/${e.subscription_id}`} target="_blank" rel="noreferrer" className="hover:text-primary inline-flex items-center gap-1">
                            {e.subscription_id.slice(0, 14)}… <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : '—'}
                      </TableCell>
                      <TableCell className="font-mono text-xs">{e.customer_id ? `${e.customer_id.slice(0, 14)}…` : '—'}</TableCell>
                      <TableCell className="text-xs text-red-600 max-w-xs truncate" title={e.error_stack ?? e.error ?? undefined}>{e.error ?? '—'}</TableCell>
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
                  const e = r.errors as { errors?: unknown[] } | unknown[] | null;
                  const errs = Array.isArray(e) ? e.length : Array.isArray((e as { errors?: unknown[] })?.errors) ? (e as { errors: unknown[] }).errors.length : 0;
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
