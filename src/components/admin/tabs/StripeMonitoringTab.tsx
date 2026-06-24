import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { AlertTriangle, CheckCircle2, Clock, CreditCard, Loader2 } from 'lucide-react';


interface StripeInvoiceRow {
  id: string;
  company_id: string;
  stripe_invoice_id?: string | null;
  invoice_number: string | null;
  amount_total: number | null;
  currency: string | null;
  status: string | null;
  peppol_status: string | null;
  peppol_sent_at: string | null;
  hosted_invoice_url: string | null;
  created_at: string;
  billit_order_id?: string | null;
  billit_status?: string | null;
  billit_last_error?: string | null;
  billit_attempts?: number | null;
}

interface CompanyMini {
  id: string;
  name?: string | null;
  company_name?: string | null;
  payment_status?: string | null;
  trial_ends_at?: string | null;
  subscription_status?: string | null;
}

export function StripeMonitoringTab() {
  const [loading, setLoading] = useState(true);
  const [failedInvoices, setFailedInvoices] = useState<StripeInvoiceRow[]>([]);
  const [peppolPending, setPeppolPending] = useState<StripeInvoiceRow[]>([]);
  const [billitBlocked, setBillitBlocked] = useState<StripeInvoiceRow[]>([]);
  const [overdueCompanies, setOverdueCompanies] = useState<CompanyMini[]>([]);
  const [trialingCompanies, setTrialingCompanies] = useState<CompanyMini[]>([]);
  const [companyMap, setCompanyMap] = useState<Record<string, string>>({});
  const [retrying, setRetrying] = useState<string | null>(null);

  const reload = async () => {
    setLoading(true);
    const invoiceCols = 'id,company_id,stripe_invoice_id,invoice_number,amount_total,currency,status,peppol_status,peppol_sent_at,hosted_invoice_url,created_at,billit_order_id,billit_status,billit_last_error,billit_attempts';
    const [failed, pending, billit, overdue, trialing] = await Promise.all([
      supabase.from('stripe_invoices').select(invoiceCols).in('status', ['open', 'uncollectible']).order('created_at', { ascending: false }).limit(50),
      supabase.from('stripe_invoices').select(invoiceCols).in('peppol_status', ['pending', 'failed', 'error']).eq('status', 'paid').order('created_at', { ascending: false }).limit(50),
      supabase.from('stripe_invoices').select(invoiceCols).in('billit_status', ['blocked', 'failed', 'send_failed']).order('created_at', { ascending: false }).limit(50),
      supabase.from('companies').select('id,name,payment_status,subscription_status').in('payment_status', ['past_due', 'failed']).limit(50),
      supabase.from('companies').select('id,name,trial_ends_at,subscription_status').eq('subscription_status', 'trialing').not('trial_ends_at', 'is', null).order('trial_ends_at', { ascending: true }).limit(50),
    ]);

    const rows: StripeInvoiceRow[] = [
      ...((failed.data as StripeInvoiceRow[]) ?? []),
      ...((pending.data as StripeInvoiceRow[]) ?? []),
      ...((billit.data as StripeInvoiceRow[]) ?? []),
    ];
    const ids = Array.from(new Set([
      ...rows.map((r) => r.company_id),
      ...(overdue.data ?? []).map((c: any) => c.id as string),
      ...(trialing.data ?? []).map((c: any) => c.id as string),
    ])).filter(Boolean);

    const map: Record<string, string> = {};
    if (ids.length) {
      const { data: comps } = await supabase.from('companies').select('id,name').in('id', ids);
      for (const c of comps ?? []) map[c.id as string] = (c as any).name || c.id;
    }
    setCompanyMap(map);
    setFailedInvoices((failed.data as StripeInvoiceRow[]) ?? []);
    setPeppolPending((pending.data as StripeInvoiceRow[]) ?? []);
    setBillitBlocked((billit.data as StripeInvoiceRow[]) ?? []);
    setOverdueCompanies((overdue.data as CompanyMini[]) ?? []);
    setTrialingCompanies((trialing.data as CompanyMini[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    let cancelled = false;
    (async () => { if (!cancelled) await reload(); })();
    return () => { cancelled = true; };
  }, []);

  const handleRetry = async (stripeInvoiceId: string) => {
    setRetrying(stripeInvoiceId);
    try {
      await supabase.functions.invoke('retry-billit-invoice', { body: { stripe_invoice_id: stripeInvoiceId } });
      await reload();
    } finally {
      setRetrying(null);
    }
  };


  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const fmtAmount = (a: number | null, c: string | null) =>
    a == null ? '—' : `${(c ?? 'EUR').toUpperCase()} ${a.toFixed(2)}`;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <StatCard icon={<AlertTriangle className="h-4 w-4 text-destructive" />} label="Onbetaalde facturen" value={failedInvoices.length} />
        <StatCard icon={<CreditCard className="h-4 w-4 text-destructive" />} label="Bedrijven met betaalprobleem" value={overdueCompanies.length} />
        <StatCard icon={<Clock className="h-4 w-4 text-amber-600" />} label="Actieve proefperiodes" value={trialingCompanies.length} />
        <StatCard icon={<CheckCircle2 className="h-4 w-4 text-amber-600" />} label="Peppol pending/failed" value={peppolPending.length} />
        <StatCard icon={<AlertTriangle className="h-4 w-4 text-destructive" />} label="Billit blocked/failed" value={billitBlocked.length} />
      </div>




      <Section title="Onbetaalde facturen (open / uncollectible)" description="Stripe-facturen die nog niet betaald zijn.">
        <InvoiceTable rows={failedInvoices} companyMap={companyMap} fmtAmount={fmtAmount} />
      </Section>

      <Section title="Peppol-verzending pending of mislukt" description="Betaalde facturen waarvoor Billit nog geen Peppol-bevestiging stuurde.">
        <InvoiceTable rows={peppolPending} companyMap={companyMap} fmtAmount={fmtAmount} />
      </Section>

      <Section
        title="Billit verzending geblokkeerd of mislukt"
        description="Facturen die niet (volledig) naar Billit/Peppol verstuurd zijn. Klik 'Opnieuw versturen' nadat ontbrekende gegevens zijn aangevuld."
      >
        {billitBlocked.length === 0 ? (
          <p className="text-sm text-muted-foreground">Geen geblokkeerde Billit-verzendingen.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Bedrijf</TableHead>
                <TableHead>Factuur</TableHead>
                <TableHead>Billit status</TableHead>
                <TableHead>Pogingen</TableHead>
                <TableHead>Laatste fout</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {billitBlocked.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{companyMap[r.company_id] ?? r.company_id}</TableCell>
                  <TableCell className="font-mono text-xs">{r.invoice_number ?? r.stripe_invoice_id ?? '—'}</TableCell>
                  <TableCell><Badge variant="destructive">{r.billit_status}</Badge></TableCell>
                  <TableCell>{r.billit_attempts ?? 0}</TableCell>
                  <TableCell className="text-xs text-muted-foreground max-w-[280px] truncate" title={r.billit_last_error ?? ''}>{r.billit_last_error ?? '—'}</TableCell>
                  <TableCell>
                    {r.stripe_invoice_id && (
                      <button
                        className="text-xs underline disabled:opacity-50"
                        disabled={retrying === r.stripe_invoice_id}
                        onClick={() => handleRetry(r.stripe_invoice_id!)}
                      >
                        {retrying === r.stripe_invoice_id ? 'Bezig…' : 'Opnieuw versturen'}
                      </button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Section>


      <Section title="Bedrijven met betaalprobleem" description="payment_status = past_due of failed — Chiron-koppeling wordt geblokkeerd voor nieuwe ritten.">
        {overdueCompanies.length === 0 ? (
          <p className="text-sm text-muted-foreground">Geen bedrijven met betaalproblemen.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Bedrijf</TableHead>
                <TableHead>Subscription</TableHead>
                <TableHead>Payment status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {overdueCompanies.map((c) => (
                <TableRow key={c.id}>
                  <TableCell>{companyMap[c.id] ?? c.company_name ?? c.name ?? c.id}</TableCell>
                  <TableCell><Badge variant="outline">{c.subscription_status ?? '—'}</Badge></TableCell>
                  <TableCell><Badge variant="destructive">{c.payment_status}</Badge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Section>

      <Section title="Actieve proefperiodes" description="Bedrijven in 7-daagse trial. Auto-charge op trial_ends_at.">
        {trialingCompanies.length === 0 ? (
          <p className="text-sm text-muted-foreground">Geen actieve proefperiodes.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Bedrijf</TableHead>
                <TableHead>Trial eindigt</TableHead>
                <TableHead>Dagen resterend</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {trialingCompanies.map((c) => {
                const ends = c.trial_ends_at ? new Date(c.trial_ends_at) : null;
                const days = ends ? Math.max(0, Math.ceil((ends.getTime() - Date.now()) / (1000 * 60 * 60 * 24))) : null;
                return (
                  <TableRow key={c.id}>
                    <TableCell>{companyMap[c.id] ?? c.company_name ?? c.name ?? c.id}</TableCell>
                    <TableCell>{ends ? ends.toLocaleDateString('nl-BE') : '—'}</TableCell>
                    <TableCell><Badge variant={days != null && days <= 2 ? 'destructive' : 'secondary'}>{days ?? '—'}</Badge></TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Section>
    </div>
  );
}

function StatCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">{icon}<span>{label}</span></div>
        <div className="text-2xl font-bold">{value}</div>
      </CardContent>
    </Card>
  );
}

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function InvoiceTable({ rows, companyMap, fmtAmount }: {
  rows: StripeInvoiceRow[];
  companyMap: Record<string, string>;
  fmtAmount: (a: number | null, c: string | null) => string;
}) {
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">Geen items.</p>;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Bedrijf</TableHead>
          <TableHead>Factuur</TableHead>
          <TableHead>Bedrag</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Peppol</TableHead>
          <TableHead>Datum</TableHead>
          <TableHead></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r) => (
          <TableRow key={r.id}>
            <TableCell>{companyMap[r.company_id] ?? r.company_id}</TableCell>
            <TableCell>{r.invoice_number ?? '—'}</TableCell>
            <TableCell>{fmtAmount(r.amount_total, r.currency)}</TableCell>
            <TableCell><Badge variant={r.status === 'paid' ? 'secondary' : 'destructive'}>{r.status ?? '—'}</Badge></TableCell>
            <TableCell><Badge variant={r.peppol_status === 'sent' ? 'secondary' : 'outline'}>{r.peppol_status ?? '—'}</Badge></TableCell>
            <TableCell className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleDateString('nl-BE')}</TableCell>
            <TableCell>
              {r.hosted_invoice_url && (
                <a href={r.hosted_invoice_url} target="_blank" rel="noreferrer" className="text-xs underline">
                  Open
                </a>
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
