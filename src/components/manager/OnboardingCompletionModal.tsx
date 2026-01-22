import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Check, PartyPopper, Rocket } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface OnboardingCompletionModalProps {
  open: boolean;
  onClose: () => void;
}

export function OnboardingCompletionModal({ open, onClose }: OnboardingCompletionModalProps) {
  const { t } = useTranslation();
  const [showConfetti, setShowConfetti] = useState(false);

  useEffect(() => {
    if (open) {
      setShowConfetti(true);
      // Hide confetti after animation
      const timer = setTimeout(() => setShowConfetti(false), 3000);
      return () => clearTimeout(timer);
    }
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md text-center">
        {/* Confetti effect */}
        {showConfetti && (
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            {[...Array(20)].map((_, i) => (
              <div
                key={i}
                className="absolute animate-bounce"
                style={{
                  left: `${Math.random() * 100}%`,
                  top: `${Math.random() * 100}%`,
                  animationDelay: `${Math.random() * 0.5}s`,
                  animationDuration: `${0.5 + Math.random() * 0.5}s`,
                }}
              >
                <PartyPopper 
                  className="h-4 w-4" 
                  style={{ 
                    color: ['#22c55e', '#3b82f6', '#f59e0b', '#ec4899'][Math.floor(Math.random() * 4)] 
                  }} 
                />
              </div>
            ))}
          </div>
        )}

        <DialogHeader className="space-y-4">
          {/* Success icon */}
          <div className="mx-auto w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center">
            <div className="w-12 h-12 rounded-full bg-primary flex items-center justify-center">
              <Check className="h-6 w-6 text-primary-foreground" />
            </div>
          </div>

          <DialogTitle className="text-2xl">
            🎉 {t('manager.completionModal.title')}
          </DialogTitle>
          
          <DialogDescription className="text-base">
            {t('manager.completionModal.description')}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 mt-6">
          {/* Summary */}
          <div className="bg-muted/50 rounded-lg p-4 text-left space-y-2">
            <h4 className="font-semibold text-sm flex items-center gap-2">
              <Rocket className="h-4 w-4 text-primary" />
              {t('manager.completionModal.whatYouCanDo')}
            </h4>
            <ul className="text-sm text-muted-foreground space-y-1">
              <li className="flex items-center gap-2">
                <Check className="h-3 w-3 text-primary" />
                {t('manager.completionModal.features.driverLogin')}
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-3 w-3 text-primary" />
                {t('manager.completionModal.features.autoRegister')}
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-3 w-3 text-primary" />
                {t('manager.completionModal.features.viewRides')}
              </li>
            </ul>
          </div>

          <Button onClick={onClose} className="w-full">
            {t('manager.completionModal.goToDashboard')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
