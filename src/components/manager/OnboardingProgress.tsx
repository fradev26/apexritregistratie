import { Check, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { OnboardingStep } from '@/hooks/useOnboardingProgress';

interface OnboardingProgressProps {
  steps: OnboardingStep[];
  currentStep: number;
  onStepClick: (tab: string) => void;
  onDismiss: () => void;
  isComplete: boolean;
}

export function OnboardingProgress({ 
  steps, 
  currentStep, 
  onStepClick, 
  onDismiss,
  isComplete 
}: OnboardingProgressProps) {
  const { t } = useTranslation();
  const completedCount = steps.filter(s => s.isComplete).length;
  // First 3 steps are required, step 4 is optional
  const requiredSteps = 3;
  const progressPercent = Math.min((completedCount / requiredSteps) * 100, 100);

  if (isComplete) {
    return null; // Don't show when complete - modal will show instead
  }

  return (
    <div className="bg-card border border-border rounded-lg p-4 mb-6 relative">
      {/* Close button */}
      <Button
        variant="ghost"
        size="icon"
        className="absolute top-2 right-2 h-6 w-6"
        onClick={onDismiss}
        aria-label={t('common.close')}
      >
        <X className="h-4 w-4" />
      </Button>

      {/* Header */}
      <div className="mb-4 pr-8">
        <h3 className="font-semibold text-foreground">
          {t('manager.onboardingProgress.welcome')}
        </h3>
        <p className="text-sm text-muted-foreground">
          {t('manager.onboardingProgress.stepsCompleted', { 
            completed: Math.min(completedCount, requiredSteps), 
            total: requiredSteps 
          })}
          {completedCount >= requiredSteps && steps[3]?.isComplete && ` + ${t('manager.onboardingProgress.apiConnected')}`}
        </p>
      </div>

      {/* Progress bar */}
      <div className="h-2 bg-muted rounded-full mb-4 overflow-hidden">
        <div 
          className="h-full bg-primary transition-all duration-500 rounded-full"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Steps */}
      <div className="flex items-center justify-between gap-1 overflow-x-auto pb-2">
        {steps.map((step, index) => {
          const isActive = step.id === currentStep;
          const isPast = step.isComplete;
          const isOptional = index === 3; // API step is optional
          
          return (
            <button
              key={step.id}
              onClick={() => onStepClick(step.tab)}
              className={cn(
                "flex flex-col items-center min-w-[90px] p-2 rounded-lg transition-colors",
                "hover:bg-muted/50",
                isActive && "bg-primary/10"
              )}
            >
              {/* Step indicator */}
              <div className={cn(
                "w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium mb-1 transition-colors",
                isPast && "bg-primary text-primary-foreground",
                isActive && !isPast && "bg-primary/20 text-primary border-2 border-primary",
                !isPast && !isActive && "bg-muted text-muted-foreground",
                isOptional && !isPast && "border-dashed"
              )}>
                {isPast ? <Check className="h-4 w-4" /> : step.id}
              </div>
              
              {/* Step title */}
              <span className={cn(
                "text-xs text-center whitespace-nowrap",
                isActive ? "text-primary font-medium" : "text-muted-foreground"
              )}>
                {t(step.title)}
                {isOptional && <span className="block text-[10px] opacity-70">({t('manager.onboardingProgress.optional')})</span>}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
