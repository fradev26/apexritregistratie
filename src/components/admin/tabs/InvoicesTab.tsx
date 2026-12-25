import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Copy, Download, FileText, Loader2, Send, CheckCircle2, XCircle, Zap, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';

type InvoiceStatus = 'to_send' | 'sent' | 'paid' | 'cancelled';

interface Invoice {
  id: string;
  invoice_number: string | null;
  company_id: string;
  plan_name: string;
  vehicle_count: number;
  billing_cycle: string;
  period_start: string;
  period_end: string;
  amount_excl_vat: number;
  vat_rate: number;
  amount_incl_vat: number;
  billing_snapshot: Record<string, string | null>;
  status: InvoiceStatus;
  sent_at: string | null;
  paid_at: string | null;
  cancelled_at: string | null;
  admin_note: string | null;
  created_at: string;
  billit_order_id: string | null;
  billit_status: string | null;
  billit_last_error: string | null;
  billit_attempts: number | null;
  peppol_status: string | null;
  peppol_sent_at: string | null;
  companies?: { name: string } | null;
}

const STATUS_BADGE: Record<InvoiceStatus, string> = {
  to_send: 'bg-warning text-warning-foreground',
  sent: 'bg-info text-info-foreground',
  paid: 'bg-success text-success-foreground',
  cancelled: 'bg-muted text-muted-foreground',
};

const STATUS_LABEL: Record<InvoiceStatus, string> = {
  to_send: 'Te versturen',
  sent: 'Verstuurd',
  paid: 'Betaald',
  cancelled: 'Geannuleerd',
};

export function InvoicesTab() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<InvoiceStatus | 'all'>('to_send');
  const [search, setSearch] = useState('');
  const [active, setActive] = useState<Invoice | null>(null);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchInvoices = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('manual_invoices')
      .select('*, companies:company_id(name)')
      .order('created_at', { ascending: false })
      .limit(500);

    if (error) {
      toast.error(`Kon facturen niet ophalen: ${error.message}`);
    } else {
      setInvoices((data ?? []) as unknown as Invoice[]);
    }
    setLoading(false);
  };

  useEffect(() => {
    void fetchInvoices();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (statusFilter !== 'all' && inv.status !== statusFilter) return false;
      if (!q) return true;
      const name = inv.companies?.name?.toLowerCase() ?? '';
      const snapName = String(inv.billing_snapshot?.company_name ?? '').toLowerCase();
      return (
        name.includes(q) ||
        snapName.includes(q) ||
        (inv.invoice_number ?? '').toLowerCase().includes(q)
      );
    });
  }, [invoices, statusFilter, search]);

  const [sendingPeppol, setSendingPeppol] = useState(false);

  const sendToPeppol = async (id: string) => {
    setSendingPeppol(true);
    const { data, error } = await supabase.functions.invoke('send-manual-invoice-to-billit', {
      body: { manual_invoice_id: id },
    });
    setSendingPeppol(false);
    if (error) {
      toast.error(`Peppol verzending mislukt: ${error.message}`);
      return false;
    }
    const result = data as { ok?: boolean; reason?: string; billit_order_id?: string };
    if (!result?.ok) {
      toast.error(`Peppol mislukt: ${result?.reason ?? 'onbekende fout'}`);
      await fetchInvoices();
      return false;
    }
    toast.success(`Verzonden via Peppol (Billit order ${result.billit_order_id})`);
    await fetchInvoices();
    return true;
  };

  const updateStatus = async (id: string, status: InvoiceStatus) => {
    setSaving(true);
    const { error } = await supabase.rpc('admin_update_invoice_status', {
      _invoice_id: id,
      _status: status,
      _note: note || null,
    });
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success('Status bijgewerkt');
    setNote('');
    // Auto-trigger Peppol send when marking as sent
    if (status === 'sent') {
      void sendToPeppol(id);
    }
    setActive(null);
    await fetchInvoices();
  };

  const copyBillingBlock = (inv: Invoice) => {
    const s = inv.billing_snapshot ?? {};
    const lines = [
      s.company_name,
      s.vat_number ? `BTW: ${s.vat_number}` : null,
      s.address_line1,
      s.address_line2,
      `${s.postal_code ?? ''} ${s.city ?? ''}`.trim(),
      s.country,
      '',
      `Contact: ${s.contact_name ?? ''}`,
      `E-mail: ${s.billing_email ?? ''}`,
      s.peppol_id ? `Peppol: ${s.peppol_id}` : null,
      '',
      `Plan: ${inv.plan_name} (${inv.vehicle_count} voertuig${inv.vehicle_count === 1 ? '' : 'en'})`,
      `Periode: ${inv.period_start} → ${inv.period_end}`,
      `Bedrag excl. BTW: €${inv.amount_excl_vat.toFixed(2)}`,
      `BTW (${inv.vat_rate}%): €${(inv.amount_incl_vat - inv.amount_excl_vat).toFixed(2)}`,
      `Totaal incl. BTW: €${inv.amount_incl_vat.toFixed(2)}`,
    ]
      .filter(Boolean)
      .join('\n');
    void navigator.clipboard.writeText(lines);
    toast.success('Facturatiegegevens gekopieerd');
  };

  const exportCsv = () => {
    const header = [
      'invoice_number',
      'status',
      'company_name',
      'vat_number',
      'plan_name',
      'vehicle_count',
      'billing_cycle',
      'period_start',
      'period_end',
      'amount_excl_vat',
      'amount_incl_vat',
      'billing_email',
      'address',
      'created_at',
    ].join(',');
    const rows = filtered.map((inv) => {
      const s = inv.billing_snapshot ?? {};
      const addr = [s.address_line1, s.address_line2, s.postal_code, s.city, s.country]
        .filter(Boolean)
        .join(' ');
      return [
        inv.invoice_number ?? '',
        inv.status,
        s.company_name ?? '',
        s.vat_number ?? '',
        inv.plan_name,
        inv.vehicle_count,
        inv.billing_cycle,
        inv.period_start,
        inv.period_end,
        inv.amount_excl_vat,
        inv.amount_incl_vat,
        s.billing_email ?? '',
        addr,
        inv.created_at,
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',');
    });
    const blob = new Blob([`${header}\n${rows.join('\n')}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `facturen-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Te versturen facturen
              </CardTitle>
              <CardDescription>
                Manueel facturatieproces — overzicht van alle facturen per bedrijf.
              </CardDescription>
            </div>
            <Button variant="outline" onClick={exportCsv} disabled={filtered.length === 0}>
              <Download className="h-4 w-4 mr-2" />
              Exporteer CSV
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <Input
              placeholder="Zoek bedrijf of factuurnummer..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="max-w-sm"
            />
            <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as InvoiceStatus | 'all')}>
              <SelectTrigger className="w-[200px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Alle statussen</SelectItem>
                <SelectItem value="to_send">Te versturen</SelectItem>
                <SelectItem value="sent">Verstuurd</SelectItem>
                <SelectItem value="paid">Betaald</SelectItem>
                <SelectItem value="cancelled">Geannuleerd</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="ghost" onClick={fetchInvoices} disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Vernieuwen'}
            </Button>
          </div>

          <div className="rounded-md border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Factuurnr</TableHead>
                  <TableHead>Bedrijf</TableHead>
                  <TableHead>Plan</TableHead>
                  <TableHead>Bedrag incl. BTW</TableHead>
                  <TableHead>Aangemaakt</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8">
                      <Loader2 className="h-5 w-5 animate-spin inline-block" />
                    </TableCell>
                  </TableRow>
                ) : filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      Geen facturen gevonden.
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered.map((inv) => (
                    <TableRow
                      key={inv.id}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => {
                        setActive(inv);
                        setNote(inv.admin_note ?? '');
                      }}
                    >
                      <TableCell className="font-mono text-xs">
                        {inv.invoice_number ?? '—'}
                      </TableCell>
                      <TableCell>
                        {inv.companies?.name ?? inv.billing_snapshot?.company_name ?? '—'}
                      </TableCell>
                      <TableCell>
                        {inv.plan_name}{' '}
                        <span className="text-xs text-muted-foreground">
                          ({inv.vehicle_count}× · {inv.billing_cycle === 'yearly' ? 'jaar' : 'maand'})
                        </span>
                      </TableCell>
                      <TableCell className="font-semibold">
                        €{Number(inv.amount_incl_vat).toFixed(2)}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(inv.created_at).toLocaleDateString('nl-BE')}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1 flex-wrap">
                          <Badge className={STATUS_BADGE[inv.status]}>{STATUS_LABEL[inv.status]}</Badge>
                          {inv.peppol_status === 'sent' && (
                            <Badge variant="outline" className="border-success text-success">Peppol ✓</Badge>
                          )}
                          {inv.peppol_status && inv.peppol_status !== 'sent' && (
                            <Badge variant="outline" className="border-warning text-warning">
                              Peppol: {inv.peppol_status}
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Sheet open={!!active} onOpenChange={(o) => !o && setActive(null)}>
        <SheetContent className="w-full sm:max-w-xl overflow-y-auto">
          {active && (
            <>
              <SheetHeader>
                <SheetTitle>
                  Factuur {active.invoice_number ?? '(nog geen nummer)'}
                </SheetTitle>
                <SheetDescription>
                  <Badge className={STATUS_BADGE[active.status]}>{STATUS_LABEL[active.status]}</Badge>
                </SheetDescription>
              </SheetHeader>

              <div className="mt-6 space-y-6">
                <section>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-semibold">Facturatiegegevens</h3>
                    <Button size="sm" variant="ghost" onClick={() => copyBillingBlock(active)}>
                      <Copy className="h-3 w-3 mr-1" /> Kopieer
                    </Button>
                  </div>
                  <div className="rounded-md bg-muted/50 p-3 text-sm font-mono whitespace-pre-wrap">
                    {[
                      active.billing_snapshot?.company_name,
                      active.billing_snapshot?.vat_number
                        ? `BTW: ${active.billing_snapshot.vat_number}`
                        : null,
                      active.billing_snapshot?.address_line1,
                      active.billing_snapshot?.address_line2,
                      `${active.billing_snapshot?.postal_code ?? ''} ${active.billing_snapshot?.city ?? ''}`.trim(),
                      active.billing_snapshot?.country,
                      '',
                      `Contact: ${active.billing_snapshot?.contact_name ?? ''}`,
                      `E-mail: ${active.billing_snapshot?.billing_email ?? ''}`,
                      active.billing_snapshot?.peppol_id
                        ? `Peppol: ${active.billing_snapshot.peppol_id}`
                        : null,
                    ]
                      .filter(Boolean)
                      .join('\n')}
                  </div>
                </section>

                <section className="space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Plan</span>
                    <span>{active.plan_name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Aantal voertuigen</span>
                    <span>{active.vehicle_count}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Cyclus</span>
                    <span>{active.billing_cycle}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Periode</span>
                    <span>
                      {active.period_start} → {active.period_end}
                    </span>
                  </div>
                  <div className="flex justify-between border-t pt-2 mt-2">
                    <span className="text-muted-foreground">Excl. BTW</span>
                    <span>€{Number(active.amount_excl_vat).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">BTW ({active.vat_rate}%)</span>
                    <span>
                      €{(Number(active.amount_incl_vat) - Number(active.amount_excl_vat)).toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between font-semibold text-base">
                    <span>Totaal incl. BTW</span>
                    <span>€{Number(active.amount_incl_vat).toFixed(2)}</span>
                  </div>
                </section>

                <section className="space-y-2">
                  <label className="text-sm font-medium">Admin notitie</label>
                  <Textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    rows={3}
                    placeholder="Optionele notitie voor intern gebruik"
                  />
                </section>

                <section className="space-y-2 rounded-md border p-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold">Peppol / Billit</p>
                      <p className="text-xs text-muted-foreground">
                        {active.billit_order_id
                          ? `Order ${active.billit_order_id} · ${active.peppol_status ?? active.billit_status ?? 'verzonden'}`
                          : active.billit_status
                          ? `Status: ${active.billit_status}${active.billit_attempts ? ` (${active.billit_attempts}× geprobeerd)` : ''}`
                          : 'Nog niet verzonden.'}
                      </p>
                      {active.billit_last_error && (
                        <p className="text-xs text-destructive mt-1">{active.billit_last_error}</p>
                      )}
                    </div>
                    {!active.billit_order_id ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => sendToPeppol(active.id)}
                        disabled={sendingPeppol}
                      >
                        {sendingPeppol ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Zap className="h-4 w-4 mr-2" />}
                        Verstuur naar Peppol
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => sendToPeppol(active.id)}
                        disabled={sendingPeppol}
                      >
                        {sendingPeppol ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}
                        Opnieuw versturen
                      </Button>
                    )}
                  </div>
                </section>

                <section className="flex flex-wrap gap-2">
                  {active.status === 'to_send' && (
                    <Button onClick={() => updateStatus(active.id, 'sent')} disabled={saving}>
                      <Send className="h-4 w-4 mr-2" />
                      Markeer als verstuurd
                    </Button>
                  )}
                  {active.status !== 'paid' && active.status !== 'cancelled' && (
                    <Button
                      variant="outline"
                      onClick={() => updateStatus(active.id, 'paid')}
                      disabled={saving}
                    >
                      <CheckCircle2 className="h-4 w-4 mr-2" />
                      Markeer als betaald
                    </Button>
                  )}
                  {active.status !== 'cancelled' && (
                    <Button
                      variant="ghost"
                      onClick={() => updateStatus(active.id, 'cancelled')}
                      disabled={saving}
                    >
                      <XCircle className="h-4 w-4 mr-2" />
                      Annuleer
                    </Button>
                  )}
                </section>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
