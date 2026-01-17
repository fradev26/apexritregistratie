import { CreditCard, CheckCircle2, Settings, Loader2, Calendar, Car, Crown } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PricingPlanSelector } from '../PricingPlanSelector';
import { OnboardingStepCard } from '../OnboardingStepCard';
import { useSubscription } from '@/hooks/useSubscription';
import { format } from 'date-fns';
import { nl } from 'date-fns/locale';

interface OnboardingStep {
  id: number;
  key: string;
  title: string;
  description: string;
  tab: string;
  isComplete: boolean;
}

interface SubscriptionTabProps {
  companyId: string;
  hasSelectedPlan: boolean;
  onPlanSelected: () => void;
  onStepComplete?: () => void;
  onNextStep?: () => void;
  showOnboardingCard?: boolean;
  step?: OnboardingStep;
}

export function SubscriptionTab({
  companyId,
  hasSelectedPlan,
  onPlanSelected,
  onStepComplete,
  onNextStep,
  showOnboardingCard,
  step,
}: SubscriptionTabProps) {
  const { 
    isLoading: isCheckingSubscription, 
    subscribed, 
    tierName, 
    vehicleCount, 
    subscriptionEnd,
    openCustomerPortal,
    checkSubscription,
    isInternal
  } = useSubscription();

  const handlePlanSelected = () => {
    onPlanSelected();
    onStepComplete?.();
    // Refresh subscription status after a short delay
    setTimeout(() => {
      checkSubscription();
    }, 2000);
  };

  // If checking subscription or has an active Stripe subscription
  const showActiveSubscription = subscribed || hasSelectedPlan;

  return (
    <div className="space-y-6">
      {/* Onboarding Step Card */}
      {showOnboardingCard && step && !step.isComplete && !showActiveSubscription && (
        <OnboardingStepCard
          stepNumber={step.id}
          totalSteps={6}
          title={step.title}
          description={step.description}
          checklist={[
            { label: 'Abonnement gekozen', isComplete: hasSelectedPlan || subscribed },
          ]}
          isComplete={hasSelectedPlan || subscribed}
          onNextStep={onNextStep}
          nextStepLabel="Ga naar Voertuigen"
        />
      )}

      <div className="flex items-center gap-2">
        <CreditCard className="h-5 w-5" />
        <h2 className="text-xl font-semibold">Abonnement</h2>
      </div>

      {isCheckingSubscription ? (
        <Card>
          <CardContent className="py-8 text-center">
            <Loader2 className="h-6 w-6 animate-spin mx-auto" />
            <p className="mt-2 text-muted-foreground">Abonnement controleren...</p>
          </CardContent>
        </Card>
      ) : isInternal ? (
        // Special card for internal companies
        <Card className="border-amber-500/30 bg-amber-500/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Crown className="h-5 w-5 text-amber-500" />
              Internal Account
              <Badge className="ml-2 bg-amber-500 text-amber-950">Unlimited</Badge>
            </CardTitle>
            <CardDescription>
              Dit is een intern bedrijfsaccount met onbeperkte toegang. Geen facturatie vereist.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                <Car className="h-5 w-5 text-amber-500" />
                <div>
                  <p className="text-sm text-muted-foreground">Voertuigen</p>
                  <p className="font-semibold">Unlimited</p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                <Crown className="h-5 w-5 text-amber-500" />
                <div>
                  <p className="text-sm text-muted-foreground">Account Type</p>
                  <p className="font-semibold">Internal</p>
                </div>
              </div>
            </div>

            <div className="flex gap-3 pt-4">
              <Button variant="ghost" onClick={checkSubscription}>
                Status vernieuwen
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : subscribed ? (
        <Card className="border-green-500/30 bg-green-500/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-green-500" />
              Abonnement Actief
              <Badge className="ml-2 bg-green-500">{tierName}</Badge>
            </CardTitle>
            <CardDescription>
              Uw abonnement is actief en wordt automatisch maandelijks gefactureerd via Stripe.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                <Car className="h-5 w-5 text-primary" />
                <div>
                  <p className="text-sm text-muted-foreground">Voertuigen</p>
                  <p className="font-semibold">{vehicleCount}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                <CreditCard className="h-5 w-5 text-primary" />
                <div>
                  <p className="text-sm text-muted-foreground">Plan</p>
                  <p className="font-semibold">{tierName}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                <Calendar className="h-5 w-5 text-primary" />
                <div>
                  <p className="text-sm text-muted-foreground">Volgende facturatie</p>
                  <p className="font-semibold">
                    {subscriptionEnd 
                      ? format(new Date(subscriptionEnd), 'd MMMM yyyy', { locale: nl })
                      : '-'
                    }
                  </p>
                </div>
              </div>
            </div>

            <div className="flex gap-3 pt-4">
              <Button variant="outline" onClick={openCustomerPortal}>
                <Settings className="h-4 w-4 mr-2" />
                Beheer Abonnement
              </Button>
              <Button variant="ghost" onClick={checkSubscription}>
                Status vernieuwen
              </Button>
            </div>

            <p className="text-xs text-muted-foreground">
              Via het klantportaal kunt u uw betaalmethode wijzigen, facturen bekijken of uw abonnement opzeggen.
            </p>
          </CardContent>
        </Card>
      ) : hasSelectedPlan ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-green-500" />
              Abonnement Geselecteerd
            </CardTitle>
            <CardDescription>
              Uw abonnement is succesvol geselecteerd. U kunt nu voertuigen en personeel toevoegen.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Wilt u uw abonnement wijzigen? Neem contact op met support.
            </p>
          </CardContent>
        </Card>
      ) : (
        <PricingPlanSelector 
          companyId={companyId}
          onPlanSelected={handlePlanSelected}
        />
      )}
    </div>
  );
}
