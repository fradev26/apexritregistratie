import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { AlertOctagon, CreditCard, Settings } from 'lucide-react';
import { useLifecycleState } from '@/hooks/useLifecycleState';
import { supabase } from '@/integrations/supabase/client';
import { HelpHint } from '@/components/help/HelpHint';

interface Props {
  companyId: string;
  onNavigate: (view: string) => void;
}

/**
 * Sprint 3.6 fase 3 (C2 + C3) — maakt verborgen billing/API-staat zichtbaar.
 * Toont kritieke banners voor:
 *   - api_health = 'broken'  (productie-koppeling werkt niet meer)
 *   - payment_status in ('past_due','failed')  (laatste factuur niet betaald)
 *
 * Beide banners zijn read-only, niet-sluitbaar (kritiek). Toon enkel als er
 * effectief iets mis is — geen ruis tijdens normale werking.
 */
export function LifecycleHealthBanners({ companyId, onNavigate }: Props) {
  const { t } = useTranslation();
  const { apiHealth, paymentStatus, userFacingState, isLoading } = useLifecycleState(companyId);

  const showApiBroken = !isLoading && apiHealth === 'broken' && userFacingState === 'active';
  const showPayment = !isLoading && (paymentStatus === 'past_due' || paymentStatus === 'failed');

  // Sprint 3.6 fase 4 (D6) — verstuur api-broken-alert max één keer per dag per bedrijf.
  useEffect(() => {
    if (!showApiBroken) return;
    const today = new Date().toISOString().slice(0, 10);
    const storageKey = `apex:api_broken_alert_sent:${companyId}:${today}`;
    if (localStorage.getItem(storageKey)) return;
    localStorage.setItem(storageKey, '1');

    void (async () => {
      const { data: company } = await supabase
        .from('companies')
        .select('name, contact_email')
        .eq('id', companyId)
        .maybeSingle();
      if (!company?.contact_email) return;

      const { data: lastError } = await supabase
        .from('chiron_api_calls')
        .select('created_at, error_codes, http_status')
        .eq('company_id', companyId)
        .eq('success', false)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      await supabase.functions.invoke('send-transactional-email', {
        body: {
          templateName: 'api-broken-alert',
          recipientEmail: company.contact_email,
          idempotencyKey: `api-broken-${companyId}-${today}`,
          templateData: {
            companyName: company.name ?? 'Uw bedrijf',
            lastErrorAt: lastError?.created_at
              ? new Date(lastError.created_at).toLocaleString('nl-BE')
              : undefined,
            lastErrorCode: lastError?.error_codes?.[0] ?? undefined,
            lastErrorMessage: lastError?.http_status
              ? `HTTP ${lastError.http_status}`
              : undefined,
          },
        },
      });
    })();
  }, [showApiBroken, companyId]);

  if (!showApiBroken && !showPayment) return null;

  return (
    <div className="px-6 pt-4 space-y-3">
      {showPayment && (
        <Alert variant="destructive" className="border-destructive/60">
          <CreditCard className="h-4 w-4" />
          <AlertTitle className="flex items-center gap-1.5">
            {paymentStatus === 'failed'
              ? t('manager.healthBanners.paymentFailedTitle', 'Betaling mislukt')
              : t('manager.healthBanners.paymentPastDueTitle', 'Factuur niet betaald')}
            <HelpHint topic="lifecycle.health.payment" title="Wat moet ik doen?" learnMoreHref="/contact">
              Open je factuur in instellingen, controleer de betaalmethode of voer de overschrijving uit. Bij blijvende problemen contacteer support — je toegang wordt pas opgeschort na meerdere herinneringen.
            </HelpHint>
          </AlertTitle>
          <AlertDescription className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span>
              {paymentStatus === 'failed'
                ? t(
                    'manager.healthBanners.paymentFailedDescription',
                    'Uw laatste factuur kon niet geïnd worden. Werk uw betaalmethode bij om opschorting te vermijden.',
                  )
                : t(
                    'manager.healthBanners.paymentPastDueDescription',
                    'Een openstaande factuur is vervallen. Voer de betaling uit om uw abonnement actief te houden.',
                  )}
            </span>
            <Button size="sm" variant="outline" className="shrink-0" onClick={() => onNavigate('settings')}>
              <CreditCard className="h-4 w-4 mr-1" />
              {t('manager.healthBanners.paymentCta', 'Factuur bekijken')}
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {showApiBroken && (
        <Alert variant="destructive" className="border-destructive/60">
          <AlertOctagon className="h-4 w-4" />
          <AlertTitle className="flex items-center gap-1.5">
            {t('manager.healthBanners.apiBrokenTitle', 'Chiron-koppeling werkt niet meer')}
            <HelpHint topic="lifecycle.health.api_broken" title="Wat betekent dit?" learnMoreHref="/blog/chiron-wetgeving">
              De laatste Chiron-aanroepen falen. Dat betekent dat ritten niet meer naar de overheid worden doorgestuurd — een wettelijke verplichting. Controleer je productie-credentials of contacteer support voor diagnose.
            </HelpHint>
          </AlertTitle>
          <AlertDescription className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span>
              {t(
                'manager.healthBanners.apiBrokenDescription',
                'Recente Chiron-aanroepen falen. Ritregistratie naar de overheid is mogelijk geblokkeerd. Controleer uw productie-credentials.',
              )}
            </span>
            <Button size="sm" variant="outline" className="shrink-0" onClick={() => onNavigate('api')}>
              <Settings className="h-4 w-4 mr-1" />
              {t('manager.healthBanners.apiCta', 'API-instellingen openen')}
            </Button>
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
