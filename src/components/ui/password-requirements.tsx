import { useTranslation } from 'react-i18next';
import { CheckCircle2, XCircle, Info } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PasswordRequirementsProps {
  password: string;
  className?: string;
  showPwnedWarning?: boolean;
}

interface Requirement {
  key: string;
  test: (password: string) => boolean;
}

const requirements: Requirement[] = [
  { key: 'minLength', test: (pwd) => pwd.length >= 8 },
  { key: 'uppercase', test: (pwd) => /[A-Z]/.test(pwd) },
  { key: 'lowercase', test: (pwd) => /[a-z]/.test(pwd) },
  { key: 'digit', test: (pwd) => /[0-9]/.test(pwd) },
];

export function PasswordRequirements({ password, className, showPwnedWarning = true }: PasswordRequirementsProps) {
  const { t } = useTranslation();

  return (
    <div className={cn('space-y-2', className)}>
      <ul className="space-y-1 text-xs">
        {requirements.map((req) => {
          const isMet = req.test(password);
          return (
            <li
              key={req.key}
              className={cn(
                'flex items-center gap-1.5 transition-colors',
                isMet ? 'text-green-600 dark:text-green-500' : 'text-muted-foreground'
              )}
            >
              {isMet ? (
                <CheckCircle2 className="h-3.5 w-3.5 flex-shrink-0" />
              ) : (
                <XCircle className="h-3.5 w-3.5 flex-shrink-0" />
              )}
              <span>{t(`auth.resetPasswordPage.requirements.${req.key}`)}</span>
            </li>
          );
        })}
      </ul>
      {showPwnedWarning && (
        <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
          <Info className="h-3.5 w-3.5 flex-shrink-0 mt-0.5" />
          <span>{t('auth.resetPasswordPage.requirements.pwnedWarning', 'Wachtwoorden die voorkomen in bekende datalekken worden niet geaccepteerd.')}</span>
        </p>
      )}
    </div>
  );
}
