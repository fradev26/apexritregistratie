import { useTranslation } from 'react-i18next';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { AlertOctagon, CreditCard, Settings } from 'lucide-react';
import { useLifecycleState } from '@/hooks/useLifecycleState';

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

  if (isLoading) return null;

  const showApiBroken = apiHealth === 'broken' && userFacingState === 'active';
  const showPayment = paymentStatus === 'past_due' || paymentStatus === 'failed';

  if (!showApiBroken && !showPayment) return null;

  return (
    <div className="px-6 pt-4 space-y-3">
      {showPayment && (
        <Alert variant="destructive" className="border-destructive/60">
          <CreditCard className="h-4 w-4" />
          <AlertTitle>
            {paymentStatus === 'failed'
              ? t('manager.healthBanners.paymentFailedTitle', 'Betaling mislukt')
              : t('manager.healthBanners.paymentPastDueTitle', 'Factuur niet betaald')}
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
          <AlertTitle>{t('manager.healthBanners.apiBrokenTitle', 'Chiron-koppeling werkt niet meer')}</AlertTitle>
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
