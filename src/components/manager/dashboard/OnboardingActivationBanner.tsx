import { Sparkles, ArrowRight, CheckCircle2, AlertCircle } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useLifecycleState } from '@/hooks/useLifecycleState';
import { HelpHint } from '@/components/help/HelpHint';
import { useBillingProvider } from '@/hooks/useBillingProvider';

interface Props {
  companyId?: string | null;
  /** Switch view binnen ManagerDashboardLayout (sync'd met ?tab= url). */
  onNavigate?: (view: 'api' | 'settings') => void;
}

/**
 * Toont waar de klant staat in de activatie-funnel (facturatiegegevens, API-koppeling, betaalmethode)
 * en stuurt richting de eerstvolgende open stap. Werkt naast de 7-daagse Stripe-trial: deze banner
 * verdwijnt zodra `lifecycleState === 'active_paid_subscription'`. CTA's gebruiken een render-prop
 * zodat de ManagerDashboardLayout zijn local view-state kan bijwerken.
 */
export function OnboardingActivationBanner({ companyId, onNavigate }: Props) {
  const { lifecycleState, billingBlockerReason, isLoading, isInternal } = useLifecycleState(companyId);
  const { provider } = useBillingProvider();
  const billitMode = provider === 'billit';

  if (isLoading || isInternal || !lifecycleState) return null;
  if (lifecycleState === 'active_paid_subscription' || lifecycleState === 'cancelled') return null;

  const goToApi = () => onNavigate?.('api');
  const goToBilling = () => onNavigate?.('settings');

  if (lifecycleState === 'paused') {
    return (
      <Alert className="border-orange-500/50 bg-orange-500/5">
        <AlertCircle className="h-4 w-4 text-orange-500" />
        <AlertTitle className="flex items-center gap-1.5">
          Abonnement gepauzeerd
          <HelpHint topic="lifecycle.banner.paused" title="Wat betekent gepauzeerd?" learnMoreHref="/blog/api-integratie">
            Een pauze stopt tijdelijk je facturatie en blokkeert nieuwe ritregistraties. Je behoudt toegang tot je dashboard en historiek.
          </HelpHint>
        </AlertTitle>
        <AlertDescription className="flex items-center justify-between gap-3 flex-wrap">
          <span>Je abonnement is tijdelijk gepauzeerd. Hervat om opnieuw te kunnen registreren.</span>
          <Button size="sm" variant="outline" onClick={goToBilling}>
            Hervatten <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  if (billingBlockerReason === 'missing_billing_details') {
    return (
      <Alert className="border-yellow-500/50 bg-yellow-500/5">
        <AlertCircle className="h-4 w-4 text-yellow-600" />
        <AlertTitle className="flex items-center gap-1.5">
          Facturatiegegevens ontbreken
          <HelpHint topic="lifecycle.banner.missing_billing" title="Waarom zijn deze gegevens nodig?" learnMoreHref="/blog/api-integratie">
            We hebben je BTW/KBO-nummer en facturatieadres nodig om automatisch een conforme factuur te maken zodra je live gaat.
          </HelpHint>
        </AlertTitle>
        <AlertDescription className="flex items-center justify-between gap-3 flex-wrap">
          <span>Vul je facturatiegegevens in zodat je abonnement automatisch geactiveerd wordt zodra je Chiron-koppeling live gaat.</span>
          <Button size="sm" onClick={goToBilling}>
            Gegevens invullen <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  if (lifecycleState === 'api_validating') {
    return (
      <Alert className="border-blue-500/50 bg-blue-500/5">
        <Sparkles className="h-4 w-4 text-blue-500 animate-pulse" />
        <AlertTitle className="flex items-center gap-1.5">
          API-koppeling wordt getest…
          <HelpHint topic="lifecycle.banner.validating" title="Wat doet de testfase?" learnMoreHref="/blog/api-integratie">
            We sturen 10 voorgedefinieerde testritten naar Chiron in de sandbox-omgeving. Alleen wanneer alle 10 slagen ben je gegarandeerd dat je live-koppeling werkt — en pas dan start je facturatie.
          </HelpHint>
        </AlertTitle>
        <AlertDescription>
          We sturen 10 testritten naar Chiron. Zodra alle 10 slagen kun je je productie-credentials opslaan — pas dán start je abonnement en facturatie.
        </AlertDescription>
      </Alert>
    );
  }

  if (lifecycleState === 'api_configured') {
    return (
      <Alert className="border-emerald-500/50 bg-emerald-500/5">
        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
        <AlertTitle className="flex items-center gap-1.5">
          Klaar om live te gaan?
          <HelpHint topic="lifecycle.banner.ready" title="Wat gebeurt er bij activatie?" learnMoreHref="/blog/api-integratie">
            Bij het opslaan van productie-credentials sturen we onmiddellijk je eerste echte rit naar Chiron en maken we automatisch je eerste factuur. Vanaf dat moment loopt je abonnement.
          </HelpHint>
        </AlertTitle>
        <AlertDescription className="flex items-center justify-between gap-3 flex-wrap">
          <span>
            Je testfase is geslaagd. Bij het opslaan van je productie-credentials wordt je abonnement automatisch geactiveerd en wordt de eerste factuur aangemaakt.
          </span>
          <Button size="sm" onClick={goToApi}>
            Naar productie-koppeling <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  // onboarding_free / onboarding_in_progress / api_not_configured
  return (
    <Alert className="border-primary/40 bg-primary/5">
      <Sparkles className="h-4 w-4 text-primary" />
      <AlertTitle className="flex items-center gap-1.5">
        {billitMode ? 'Onboarding via Billit' : '7-daagse gratis trial'}
        <HelpHint topic="lifecycle.banner.onboarding" title="Hoe werkt de onboarding?" learnMoreHref="/blog/api-integratie">
          {billitMode
            ? 'Uw abonnement wordt geactiveerd zodra uw Chiron-koppeling productieklaar is. U ontvangt vervolgens uw factuur via Billit-Peppol op uw facturatieadres.'
            : 'U start met een gratis trial van 7 dagen. U registreert uw betaalmethode bij aanvang — de eerste afschrijving gebeurt pas op dag 8. Opzegbaar op elk moment.'}
        </HelpHint>
      </AlertTitle>
      <AlertDescription className="flex items-center justify-between gap-3 flex-wrap">
        <span>
          {billitMode
            ? 'Rond uw Chiron-koppeling af om live te gaan. U ontvangt na activatie automatisch uw eerste factuur via Billit-Peppol.'
            : 'Rond uw Chiron-koppeling af binnen de 7-daagse trial om meteen live te gaan. Op dag 8 wordt automatisch afgeschreven via uw geregistreerde betaalmethode. Opzegbaar op elk moment.'}
        </span>
        <Button size="sm" onClick={goToApi}>
          API koppelen <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
        </Button>
      </AlertDescription>
    </Alert>
  );
}
