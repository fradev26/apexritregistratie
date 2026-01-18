import { useState, useEffect } from 'react';
import { CreditCard, CheckCircle2, Settings, Loader2, Calendar, Car, Crown } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PricingPlanSelector } from '../PricingPlanSelector';
import { OnboardingStepCard } from '../OnboardingStepCard';
import { useSubscription } from '@/hooks/useSubscription';
import { supabase } from '@/integrations/supabase/client';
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
  onPlanReset?: () => void;
  onStepComplete?: () => void;
  onNextStep?: () => void;
  showOnboardingCard?: boolean;
  step?: OnboardingStep;
}

export function SubscriptionTab({
  companyId,
  hasSelectedPlan,
  onPlanSelected,
  onPlanReset,
  onStepComplete,
  onNextStep,
  showOnboardingCard,
  step,
}: SubscriptionTabProps) {
  const [showPlanSelector, setShowPlanSelector] = useState(false);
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
    setShowPlanSelector(false);
    onPlanSelected();
    onStepComplete?.();
    setTimeout(() => {
      checkSubscription();
    }, 2000);
  };

  const handleResetPlan = () => {
    setShowPlanSelector(true);
  };

  // If checking subscription or has an active Stripe subscription
  const showActiveSubscription = subscribed || (hasSelectedPlan && !showPlanSelector);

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
      ) : hasSelectedPlan && !showPlanSelector ? (
        <PlanSelectedCard 
          companyId={companyId}
          onChangePlan={handleResetPlan}
        />
      ) : (
        <PricingPlanSelector 
          companyId={companyId}
          onPlanSelected={handlePlanSelected}
        />
      )}
    </div>
  );
}

// Separate component for showing selected plan info
function PlanSelectedCard({ companyId, onChangePlan }: { companyId: string; onChangePlan: () => void }) {
  const [planInfo, setPlanInfo] = useState<{ name: string; vehicleCount: number; pricePerVehicle: number } | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchPlanInfo();
  }, [companyId]);

  const fetchPlanInfo = async () => {
    const { data: company } = await supabase
      .from('companies')
      .select('selected_plan_id, estimated_vehicles')
      .eq('id', companyId)
      .single();

    if (company?.selected_plan_id) {
      const { data: plan } = await supabase
        .from('pricing_plans')
        .select('name, price_per_vehicle')
        .eq('id', company.selected_plan_id)
        .single();

      if (plan) {
        setPlanInfo({
          name: plan.name,
          vehicleCount: company.estimated_vehicles || 0,
          pricePerVehicle: plan.price_per_vehicle
        });
      }
    }
    setIsLoading(false);
  };

  const monthlyTotal = planInfo ? planInfo.vehicleCount * planInfo.pricePerVehicle : 0;
  const monthlyTotalWithBTW = monthlyTotal * 1.21;

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <Loader2 className="h-6 w-6 animate-spin mx-auto" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-blue-500/30 bg-blue-500/5">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CheckCircle2 className="h-5 w-5 text-blue-500" />
          Plan Geselecteerd
          {planInfo && <Badge className="ml-2 bg-blue-500">{planInfo.name}</Badge>}
        </CardTitle>
        <CardDescription>
          Uw plan is geselecteerd. Voeg voertuigen en chauffeurs toe, en activeer uw abonnement in de Personeel tab.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {planInfo && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
              <Car className="h-5 w-5 text-blue-500" />
              <div>
                <p className="text-sm text-muted-foreground">Voertuigen</p>
                <p className="font-semibold">{planInfo.vehicleCount}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
              <CreditCard className="h-5 w-5 text-blue-500" />
              <div>
                <p className="text-sm text-muted-foreground">Per voertuig</p>
                <p className="font-semibold">€{planInfo.pricePerVehicle.toFixed(2)}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
              <Calendar className="h-5 w-5 text-blue-500" />
              <div>
                <p className="text-sm text-muted-foreground">Maandelijks</p>
                <p className="font-semibold">€{monthlyTotalWithBTW.toFixed(2)} incl. BTW</p>
              </div>
            </div>
          </div>
        )}

        <div className="flex gap-3 pt-4">
          <Button variant="outline" onClick={onChangePlan}>
            <Settings className="h-4 w-4 mr-2" />
            Wijzig Plan
          </Button>
        </div>

        <p className="text-xs text-muted-foreground">
          De betaling vindt plaats als laatste stap in de Personeel tab, nadat u chauffeur logins heeft aangemaakt.
        </p>
      </CardContent>
    </Card>
  );
}
