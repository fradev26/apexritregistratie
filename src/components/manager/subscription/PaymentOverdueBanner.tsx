import { useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { AlertTriangle, CreditCard, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { useBillingProvider } from '@/hooks/useBillingProvider';

interface Props {
  companyId: string;
}

/**
 * Toont waarschuwing wanneer companies.payment_status = 'past_due' of 'failed'.
 * In Stripe-modus opent CTA de Stripe Customer Portal; in Billit-modus geen CTA (klant betaalt via Billit-factuur).
 */
export function PaymentOverdueBanner({ companyId }: Props) {
  const { t } = useTranslation();
  const { provider } = useBillingProvider();
  const billitMode = provider === 'billit';
  const [status, setStatus] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);

  useEffect(() => {
    if (!companyId || companyId === 'DEV_MODE') return;
    let cancelled = false;
    void supabase
      .from('companies')
      .select('payment_status')
      .eq('id', companyId)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return;
        setStatus((data?.payment_status as string | null) ?? null);
      });
    return () => {
      cancelled = true;
    };
  }, [companyId]);

  if (status !== 'past_due' && status !== 'failed') return null;

  const openPortal = async () => {
    setOpening(true);
    try {
      const { data, error } = await supabase.functions.invoke('customer-portal', {
        body: { company_id: companyId },
      });
      if (error) throw error;
      const url = (data as { url?: string } | null)?.url;
      if (url) window.open(url, '_blank');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setOpening(false);
    }
  };

  return (
    <Card className="border-destructive/40 bg-destructive/5">
      <CardContent className="py-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-destructive mt-0.5" />
          <div>
            <div className="font-semibold mb-1">
              {t('manager.paymentOverdue.title', 'Factuur onbetaald')}
            </div>
            <p className="text-sm text-muted-foreground">
              {billitMode
                ? t(
                    'manager.paymentOverdue.descriptionBillit',
                    'Uw laatste Billit-factuur is nog niet betaald. Voer de overschrijving uit om onderbreking van de Chiron-koppeling te voorkomen.',
                  )
                : t(
                    'manager.paymentOverdue.description',
                    'Uw laatste factuur kon niet worden geïnd. Werk uw betaalmethode bij om onderbreking van de Chiron-koppeling te voorkomen.',
                  )}
            </p>
          </div>
        </div>
        {!billitMode && (
          <Button size="sm" variant="destructive" onClick={openPortal} disabled={opening}>
            {opening ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <CreditCard className="h-4 w-4 mr-2" />}
            {t('manager.paymentOverdue.cta', 'Betaalmethode bijwerken')}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
