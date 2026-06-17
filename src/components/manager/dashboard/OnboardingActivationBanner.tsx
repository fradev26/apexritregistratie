import { useNavigate } from 'react-router-dom';
import { Sparkles, ArrowRight, CheckCircle2, AlertCircle } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useLifecycleState } from '@/hooks/useLifecycleState';

interface Props {
  companyId?: string | null;
}

/**
 * Sprint 3.5 — vervangt de oude "7-dagen trial"-banner. Toont waar de klant
 * staat in de activatie-funnel en stuurt richting de API-koppeling
 * (= het revenue-moment).
 */
export function OnboardingActivationBanner({ companyId }: Props) {
  const navigate = useNavigate();
  const { lifecycleState, billingBlockerReason, isLoading, isInternal } = useLifecycleState(companyId);

  if (isLoading || isInternal || !lifecycleState) return null;
  if (lifecycleState === 'active_paid_subscription' || lifecycleState === 'cancelled') return null;

  const goToApi = () => navigate('/manager?tab=api');
  const goToBilling = () => navigate('/manager?tab=settings');

  // Map state → copy
  if (lifecycleState === 'paused') {
    return (
      <Alert className="border-orange-500/50 bg-orange-500/5">
        <AlertCircle className="h-4 w-4 text-orange-500" />
        <AlertTitle>Abonnement gepauzeerd</AlertTitle>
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
        <AlertTitle>Facturatiegegevens ontbreken</AlertTitle>
        <AlertDescription className="flex items-center justify-between gap-3 flex-wrap">
          <span>Vul je facturatiegegevens in zodat je abonnement automatisch geactiveerd wordt na de API-koppeling.</span>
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
        <AlertTitle>API-koppeling wordt getest…</AlertTitle>
        <AlertDescription>
          We sturen 10 testritten naar Chiron. Zodra alle 10 slagen wordt je abonnement automatisch geactiveerd.
        </AlertDescription>
      </Alert>
    );
  }

  if (lifecycleState === 'api_configured') {
    return (
      <Alert className="border-emerald-500/50 bg-emerald-500/5">
        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
        <AlertTitle>Bijna klaar — activeer productie</AlertTitle>
        <AlertDescription className="flex items-center justify-between gap-3 flex-wrap">
          <span>Testfase is geslaagd. Activeer je productie-credentials om officieel live te gaan.</span>
          <Button size="sm" onClick={goToApi}>
            Activeren <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  // onboarding_free / onboarding_in_progress / api_not_configured
  return (
    <Alert className="border-primary/40 bg-primary/5">
      <Sparkles className="h-4 w-4 text-primary" />
      <AlertTitle>Je gebruikt APEX Tracker gratis</AlertTitle>
      <AlertDescription className="flex items-center justify-between gap-3 flex-wrap">
        <span>
          Voltooi de Chiron API-koppeling om ritten naar de overheid te sturen. Je abonnement wordt pas geactiveerd én
          gefactureerd wanneer de koppeling werkt — geen tijdslimiet, geen verrassingen.
        </span>
        <Button size="sm" onClick={goToApi}>
          API koppelen <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
        </Button>
      </AlertDescription>
    </Alert>
  );
}
