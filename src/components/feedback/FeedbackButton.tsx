import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Lightbulb } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FeedbackDialog } from './FeedbackDialog';

interface Props {
  companyId?: string | null;
  variant?: 'sidebar' | 'compact';
}

/**
 * Permanent feedback trigger. Use in sidebars / headers.
 */
export function FeedbackButton({ companyId, variant = 'sidebar' }: Props) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        variant="ghost"
        size={variant === 'sidebar' ? 'default' : 'sm'}
        onClick={() => setOpen(true)}
        className={variant === 'sidebar' ? 'w-full justify-start gap-2 rounded-md hover:bg-sidebar-accent hover:text-sidebar-accent-foreground' : 'gap-2'}
      >
        <Lightbulb className="h-4 w-4" />
        <span>{t('feedback.button', 'Feedback')}</span>
      </Button>
      <FeedbackDialog open={open} onOpenChange={setOpen} companyId={companyId} />
    </>
  );
}
