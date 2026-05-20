import { useTranslation } from 'react-i18next';
import { CheckCircle2, XCircle, Info } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PASSWORD_RULES } from '@/lib/passwordValidation';

interface PasswordRequirementsProps {
  password: string;
  className?: string;
  showPwnedWarning?: boolean;
}

export function PasswordRequirements({ password, className, showPwnedWarning = true }: PasswordRequirementsProps) {
  const { t } = useTranslation();

  return (
    <div className={cn('space-y-2', className)}>
      <ul className="space-y-1 text-sm" aria-live="polite" aria-label={t('auth.resetPasswordPage.requirements.ariaLabel', 'Wachtwoordvereisten')}>
        {PASSWORD_RULES.map((req) => {
          const isMet = req.test(password);
          return (
            <li
              key={req.key}
              className={cn(
                'flex items-center gap-2 transition-colors',
                isMet ? 'text-green-600 dark:text-green-500' : 'text-muted-foreground'
              )}
            >
              {isMet ? (
                <CheckCircle2 className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
              ) : (
                <XCircle className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
              )}
              <span>
                {t(`auth.resetPasswordPage.requirements.${req.key}`)}
                <span className="sr-only">{isMet ? ' ✓' : ' ✗'}</span>
              </span>
            </li>
          );
        })}
      </ul>
      {showPwnedWarning && (
        <p className="flex items-start gap-2 text-xs text-muted-foreground">
          <Info className="h-3.5 w-3.5 flex-shrink-0 mt-0.5" aria-hidden="true" />
          <span>{t('auth.resetPasswordPage.requirements.pwnedWarning')}</span>
        </p>
      )}
    </div>
  );
}
