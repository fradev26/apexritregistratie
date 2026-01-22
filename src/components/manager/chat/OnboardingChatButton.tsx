import { useTranslation } from 'react-i18next';
import { MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface OnboardingChatButtonProps {
  onClick: () => void;
  isOpen: boolean;
  showPulse?: boolean;
}

export function OnboardingChatButton({ onClick, isOpen, showPulse = false }: OnboardingChatButtonProps) {
  const { t } = useTranslation();
  
  if (isOpen) return null;

  return (
    <Button
      onClick={onClick}
      size="lg"
      className={cn(
        'fixed bottom-4 right-4 h-14 w-14 rounded-full shadow-lg z-50',
        'bg-primary hover:bg-primary/90 text-primary-foreground',
        showPulse && 'animate-pulse'
      )}
    >
      <MessageCircle className="h-6 w-6" />
      <span className="sr-only">{t('manager.chat.openAssistant')}</span>
    </Button>
  );
}
