import { useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Clock, CreditCard, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { useBillingProvider } from '@/hooks/useBillingProvider';

interface TrialBannerProps {
  companyId: string;
  /** Opens the stop-trial wizard (Stripe trials only). */
  onStopTrial?: () => void;
  /** ISO date when a stop is already scheduled; then no charge follows. */
  cancelScheduledFor?: string | null;
}

/**
 * Toont een trial-countdown wanneer companies.trial_ends_at in de toekomst ligt.
 * In Stripe-modus gebeurt de auto-charge door Stripe; in Billit-modus volgt manueel een Billit-Peppol-factuur.
 */
export function TrialBanner({ companyId, onStopTrial, cancelScheduledFor }: TrialBannerProps) {
  const { t } = useTranslation();
  const { provider } = useBillingProvider();
  const billitMode = provider === 'billit';
  const [trialEndsAt, setTrialEndsAt] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);

  useEffect(() => {
    if (!companyId || companyId === 'DEV_MODE') return;
    let cancelled = false;
    void supabase
      .from('companies')
      .select('trial_ends_at, subscription_status')
      .eq('id', companyId)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return;
        const ends = data?.trial_ends_at as string | null | undefined;
        const status = data?.subscription_status as string | null | undefined;
        if (ends && status === 'trialing' && new Date(ends).getTime() > Date.now()) {
          setTrialEndsAt(ends);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [companyId]);

  if (!trialEndsAt) return null;

  const daysLeft = Math.max(
    0,
    Math.ceil((new Date(trialEndsAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24)),
  );
  const dateStr = new Date(trialEndsAt).toLocaleDateString('nl-BE', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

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
      toast.error(
        t('manager.trial.portalError', 'Kon de betaalportaal niet openen: {{msg}}', {
          msg: err instanceof Error ? err.message : String(err),
        }),
      );
    } finally {
      setOpening(false);
    }
  };

  return (
    <Card className="border-amber-500/40 bg-amber-500/5">
      <CardContent className="py-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <Clock className="h-5 w-5 text-amber-600 mt-0.5" />
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="font-semibold">
                {t('manager.trial.title', 'Proefperiode loopt')}
              </span>
              <Badge variant="secondary" className="bg-amber-500/15 text-amber-700">
                {t('manager.trial.daysLeft', '{{count}} dag(en)', { count: daysLeft })}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {billitMode
                ? t(
                    'manager.trial.descriptionBillit',
                    'Na {{date}} ontvangt u uw eerste factuur via Billit-Peppol op uw facturatieadres.',
                    { date: dateStr },
                  )
                : cancelScheduledFor
                  ? t('manager.trial.stopScheduled', 'U heeft de proef gestopt. Ze eindigt op {{date}}; er wordt niets afgeschreven.', { date: dateStr })
                  : t(
                      'manager.trial.description',
                      'Automatische afschrijving op {{date}} via uw geregistreerde betaalmethode.',
                      { date: dateStr },
                    )}
            </p>
          </div>
        </div>
        {!billitMode && (
          <div className="flex flex-wrap gap-2">
          {onStopTrial && !cancelScheduledFor && (
            <Button size="sm" variant="ghost" onClick={onStopTrial} data-testid="stop-trial">
              {t('manager.trial.stop', 'Proef stoppen')}
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={openPortal} disabled={opening}>
            {opening ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <CreditCard className="h-4 w-4 mr-2" />
            )}
            {t('manager.trial.managePayment', 'Betaalmethode beheren')}
          </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
