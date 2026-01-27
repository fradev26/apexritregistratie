import { Check, Circle, ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface ChecklistItem {
  label: string;
  isComplete: boolean;
}

interface OnboardingStepCardProps {
  stepNumber: number;
  totalSteps: number;
  title: string;
  description: string;
  checklist?: ChecklistItem[];
  isComplete: boolean;
  onNextStep?: () => void;
  nextStepLabel?: string;
  tip?: string;
}

export function OnboardingStepCard({
  stepNumber,
  totalSteps,
  title,
  description,
  checklist,
  isComplete,
  onNextStep,
  nextStepLabel,
  tip,
}: OnboardingStepCardProps) {
  const { t } = useTranslation();
  
  return (
    <Card className={cn(
      "border-2 transition-colors mb-6",
      isComplete ? "border-primary/30 bg-primary/5" : "border-primary/50 bg-primary/10"
    )}>
      <CardContent className="p-4">
        {/* Header */}
        <div className="flex items-center gap-3 mb-3">
          <div className={cn(
            "w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold",
            isComplete 
              ? "bg-primary text-primary-foreground" 
              : "bg-primary/20 text-primary"
          )}>
            {isComplete ? <Check className="h-4 w-4" /> : stepNumber}
          </div>
          <div>
            <p className="text-xs text-muted-foreground">
              {t('manager.onboarding.stepOf', { current: stepNumber, total: totalSteps })}
            </p>
            <h4 className="font-semibold text-foreground">{t(title)}</h4>
          </div>
        </div>

        {/* Description */}
        <p className="text-sm text-muted-foreground mb-3">{t(description)}</p>

        {/* Checklist */}
        {checklist && checklist.length > 0 && (
          <div className="space-y-2 mb-4">
            {checklist.map((item, index) => (
              <div key={index} className="flex items-center gap-2 text-sm">
                {item.isComplete ? (
                  <Check className="h-4 w-4 text-primary" />
                ) : (
                  <Circle className="h-4 w-4 text-muted-foreground" />
                )}
                <span className={cn(
                  item.isComplete ? "text-foreground" : "text-muted-foreground"
                )}>
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Tip */}
        {tip && (
          <p className="text-xs text-muted-foreground bg-muted/50 rounded-md p-2 mb-4">
            💡 {tip}
          </p>
        )}

        {/* Next step button */}
        {isComplete && onNextStep && (
          <Button 
            variant="outline" 
            size="sm" 
            onClick={onNextStep}
            className="w-full"
          >
            {nextStepLabel || t('manager.onboarding.goToNextStep')}
            <ArrowRight className="h-4 w-4 ml-2" />
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
