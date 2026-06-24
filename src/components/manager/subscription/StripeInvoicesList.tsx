import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Receipt, FileDown, ExternalLink, CheckCircle2, Clock, XCircle, AlertTriangle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useBillingProvider } from '@/hooks/useBillingProvider';

interface StripeInvoice {
  id: string;
  stripe_invoice_id: string;
  invoice_number: string | null;
  amount_total: number | null;
  currency: string | null;
  status: string;
  invoice_pdf_url: string | null;
  hosted_invoice_url: string | null;
  paid_at: string | null;
  created_at: string;
  peppol_status: string | null;
  peppol_sent_at: string | null;
}

interface StripeInvoicesListProps {
  companyId: string;
}

const STATUS_VARIANT: Record<string, { label: string; icon: typeof CheckCircle2; className: string }> = {
  paid: { label: 'Betaald', icon: CheckCircle2, className: 'bg-green-500/15 text-green-700' },
  open: { label: 'Openstaand', icon: Clock, className: 'bg-amber-500/15 text-amber-700' },
  draft: { label: 'Concept', icon: Clock, className: 'bg-muted text-muted-foreground' },
  uncollectible: { label: 'Onbetaald', icon: XCircle, className: 'bg-destructive/15 text-destructive' },
  void: { label: 'Geannuleerd', icon: XCircle, className: 'bg-muted text-muted-foreground' },
};

export function StripeInvoicesList({ companyId }: StripeInvoicesListProps) {
  const { t } = useTranslation();
  const { provider } = useBillingProvider();
  const billitMode = provider === 'billit';
  const [invoices, setInvoices] = useState<StripeInvoice[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!companyId || companyId === 'DEV_MODE') {
      setLoading(false);
      return;
    }
    void supabase
      .from('stripe_invoices')
      .select(
        'id, stripe_invoice_id, invoice_number, amount_total, currency, status, invoice_pdf_url, hosted_invoice_url, paid_at, created_at, peppol_status, peppol_sent_at',
      )
      .eq('company_id', companyId)
      .order('created_at', { ascending: false })
      .limit(24)
      .then(({ data }) => {
        setInvoices((data as StripeInvoice[]) ?? []);
        setLoading(false);
      });
  }, [companyId]);

  if (loading) return null;
  if (invoices.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Receipt className="h-5 w-5" />
          {t('manager.invoices.title', 'Facturen')}
        </CardTitle>
        <CardDescription>
          {billitMode
            ? t(
                'manager.invoices.descriptionBillit',
                'Facturen — verzonden via Billit-Peppol naar uw BTW-adres.',
              )
            : t(
                'manager.invoices.description',
                'Facturen — automatisch verzonden per e-mail naar uw facturatieadres.',
              )}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-muted-foreground border-b">
                <th className="py-2 pr-2">{t('manager.invoices.number', 'Nummer')}</th>
                <th className="py-2 pr-2">{t('manager.invoices.date', 'Datum')}</th>
                <th className="py-2 pr-2">{t('manager.invoices.amount', 'Bedrag')}</th>
                <th className="py-2 pr-2">{t('manager.invoices.status', 'Status')}</th>
                <th className="py-2 pr-2">{t('manager.invoices.peppol', 'Peppol')}</th>
                <th className="py-2"></th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((inv) => {
                const v = STATUS_VARIANT[inv.status] ?? {
                  label: inv.status,
                  icon: AlertTriangle,
                  className: 'bg-muted text-muted-foreground',
                };
                const Icon = v.icon;
                return (
                  <tr key={inv.id} className="border-b last:border-0">
                    <td className="py-2 pr-2 font-mono text-xs">{inv.invoice_number ?? '—'}</td>
                    <td className="py-2 pr-2">
                      {new Date(inv.created_at).toLocaleDateString('nl-BE', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="py-2 pr-2 font-semibold">
                      €{(inv.amount_total ?? 0).toFixed(2)}
                    </td>
                    <td className="py-2 pr-2">
                      <Badge variant="secondary" className={v.className}>
                        <Icon className="h-3 w-3 mr-1" />
                        {v.label}
                      </Badge>
                    </td>
                    <td className="py-2 pr-2">
                      {inv.peppol_sent_at ? (
                        <Badge variant="secondary" className="bg-green-500/15 text-green-700">
                          <CheckCircle2 className="h-3 w-3 mr-1" />
                          {t('manager.invoices.peppolSent', 'Verzonden')}
                        </Badge>
                      ) : inv.peppol_status === 'failed' ? (
                        <Badge variant="destructive">
                          <XCircle className="h-3 w-3 mr-1" />
                          {t('manager.invoices.peppolFailed', 'Mislukt')}
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="bg-muted text-muted-foreground">
                          <Clock className="h-3 w-3 mr-1" />
                          {t('manager.invoices.peppolPending', 'In behandeling')}
                        </Badge>
                      )}
                    </td>
                    <td className="py-2 text-right">
                      <div className="flex gap-1 justify-end">
                        {inv.invoice_pdf_url && (
                          <Button asChild size="sm" variant="ghost">
                            <a href={inv.invoice_pdf_url} target="_blank" rel="noopener noreferrer">
                              <FileDown className="h-4 w-4" />
                            </a>
                          </Button>
                        )}
                        {inv.hosted_invoice_url && (
                          <Button asChild size="sm" variant="ghost">
                            <a
                              href={inv.hosted_invoice_url}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <ExternalLink className="h-4 w-4" />
                            </a>
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
