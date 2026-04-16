import { useTranslation } from 'react-i18next';
import { CheckCircle2, Circle, Plug, FlaskConical, Rocket } from 'lucide-react';
import { cn } from '@/lib/utils';

export type WizardStep = 'credentials' | 'testing' | 'production';

interface ApiWizardStepperProps {
  currentPhase: WizardStep;
  completedSteps: WizardStep[];
  activeStep: WizardStep;
  onStepClick: (step: WizardStep) => void;
}

const STEPS: { key: WizardStep; icon: typeof Plug; labelKey: string }[] = [
  { key: 'credentials', icon: Plug, labelKey: 'manager.api.wizard.step1' },
  { key: 'testing', icon: FlaskConical, labelKey: 'manager.api.wizard.step2' },
  { key: 'production', icon: Rocket, labelKey: 'manager.api.wizard.step3' },
];

export function ApiWizardStepper({ currentPhase, completedSteps, activeStep, onStepClick }: ApiWizardStepperProps) {
  const { t } = useTranslation();

  const stepOrder: WizardStep[] = ['credentials', 'testing', 'production'];
  const currentIndex = stepOrder.indexOf(currentPhase);

  return (
    <div className="flex items-center gap-0 w-full">
      {STEPS.map((step, index) => {
        const isCompleted = completedSteps.includes(step.key);
        const isActive = activeStep === step.key;
        const isCurrent = currentPhase === step.key;
        const isClickable = isCompleted || isCurrent;
        const Icon = step.icon;

        return (
          <div key={step.key} className="flex items-center flex-1 last:flex-none">
            <button
              type="button"
              onClick={() => isClickable && onStepClick(step.key)}
              disabled={!isClickable}
              className={cn(
                'flex items-center gap-2 rounded-lg px-3 py-2.5 transition-all text-left min-w-0',
                isActive && 'bg-primary/10 ring-1 ring-primary/30',
                isClickable && !isActive && 'hover:bg-muted/50 cursor-pointer',
                !isClickable && 'opacity-40 cursor-not-allowed'
              )}
            >
              <div className={cn(
                'flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
                isCompleted && 'border-green-500 bg-green-500/10',
                isActive && !isCompleted && 'border-primary bg-primary/10',
                !isActive && !isCompleted && 'border-muted-foreground/30'
              )}>
                {isCompleted ? (
                  <CheckCircle2 className="h-4 w-4 text-green-600" />
                ) : (
                  <Icon className={cn(
                    'h-4 w-4',
                    isActive ? 'text-primary' : 'text-muted-foreground/50'
                  )} />
                )}
              </div>
              <div className="min-w-0 hidden sm:block">
                <p className={cn(
                  'text-xs font-medium truncate',
                  isActive ? 'text-primary' : isCompleted ? 'text-green-600' : 'text-muted-foreground'
                )}>
                  {t(`manager.api.wizard.stepLabel`, { step: index + 1 })}
                </p>
                <p className={cn(
                  'text-xs truncate',
                  isActive ? 'text-foreground' : 'text-muted-foreground'
                )}>
                  {t(step.labelKey)}
                </p>
              </div>
            </button>
            {index < STEPS.length - 1 && (
              <div className={cn(
                'h-0.5 flex-1 mx-1',
                index < currentIndex || completedSteps.includes(stepOrder[index])
                  ? 'bg-green-500/50'
                  : 'bg-muted-foreground/20'
              )} />
            )}
          </div>
        );
      })}
    </div>
  );
}
