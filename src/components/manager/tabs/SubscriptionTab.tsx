import { CreditCard, CheckCircle2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { PricingPlanSelector } from '../PricingPlanSelector';
import { OnboardingStepCard } from '../OnboardingStepCard';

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
  return (
    <div className="space-y-6">
      {/* Onboarding Step Card */}
      {showOnboardingCard && step && !step.isComplete && (
        <OnboardingStepCard
          stepNumber={step.id}
          totalSteps={6}
          title={step.title}
          description={step.description}
          checklist={[
            { label: 'Abonnement gekozen', isComplete: hasSelectedPlan },
          ]}
          isComplete={hasSelectedPlan}
          onNextStep={onNextStep}
          nextStepLabel="Ga naar Voertuigen"
        />
      )}

      <div className="flex items-center gap-2">
        <CreditCard className="h-5 w-5" />
        <h2 className="text-xl font-semibold">Abonnement</h2>
      </div>

      {hasSelectedPlan ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-green-500" />
              Abonnement Actief
            </CardTitle>
            <CardDescription>
              Uw abonnement is succesvol geactiveerd. U kunt nu voertuigen en personeel toevoegen.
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
          onPlanSelected={() => {
            onPlanSelected();
            onStepComplete?.();
          }}
        />
      )}
    </div>
  );
}
