import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { readFunctionError, normalizeCredentialErrorCode } from '@/lib/functionError';
import { toast } from 'sonner';
import { Key, Mail, ShieldCheck } from 'lucide-react';

interface GenerateCredentialsDialogProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  driver: {
    id: string;
    name: string;
    email: string;
  } | null;
}

/**
 * Maakt een chauffeurslogin aan. Er wordt geen wachtwoord meer gekozen of getoond:
 * de chauffeur krijgt een uitnodiging per mail en stelt zelf een wachtwoord in.
 * Een bestaand account wordt gekoppeld zonder het wachtwoord te wijzigen.
 */
export function GenerateCredentialsDialog({
  open,
  onClose,
  onSuccess,
  driver,
}: GenerateCredentialsDialogProps) {
  const { t } = useTranslation();
  const [isGenerating, setIsGenerating] = useState(false);
  const [result, setResult] = useState<null | 'invited' | 'linked' | 'linkedManager'>(null);

  useEffect(() => {
    if (open) setResult(null);
  }, [open]);

  const handleGenerate = async () => {
    if (!driver) return;
    setIsGenerating(true);

    const showError = (payload: { error?: string; code?: string; details?: string } | null) => {
      if (payload?.code === 'email_reserved') {
        toast.error(payload.error ?? t('manager.credentials.createError'));
        return;
      }
      const code = normalizeCredentialErrorCode(payload);
      switch (code) {
        case 'email_linked':
          toast.error(t('manager.credentials.emailLinkedToOther', { details: payload?.details ?? '' }));
          break;
        case 'cross_company_conflict':
          toast.error(payload?.details || t('manager.credentials.createError'));
          break;
        case 'email_exists':
          toast.error(t('manager.credentials.emailAlreadyExists'));
          break;
        default:
          toast.error(payload?.error || t('manager.credentials.createError'));
      }
    };

    try {
      const { data, error } = await supabase.functions.invoke('create-driver-user', {
        body: { driverId: driver.id, email: driver.email },
      });

      if (error) {
        showError(await readFunctionError(error));
        return;
      }
      if (data?.error) {
        showError(data);
        return;
      }

      if (data?.addedRoleToManager) setResult('linkedManager');
      else if (data?.linked) setResult('linked');
      else setResult('invited');
    } catch (error: unknown) {
      showError(await readFunctionError(error));
    } finally {
      setIsGenerating(false);
    }
  };

  const handleClose = useCallback(() => {
    if (result) onSuccess();
    setResult(null);
    onClose();
  }, [result, onClose, onSuccess]);

  if (!driver) return null;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Key className="h-5 w-5" />
            {t('manager.credentials.title')}
          </DialogTitle>
          <DialogDescription>
            {t('manager.credentials.createFor', { name: driver.name })}
          </DialogDescription>
        </DialogHeader>

        {!result ? (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>{t('manager.personnel.email')}</Label>
              <Input value={driver.email} disabled />
            </div>

            <p className="text-sm text-muted-foreground flex items-start gap-2">
              <ShieldCheck className="h-4 w-4 mt-0.5 text-primary shrink-0" />
              De chauffeur krijgt een uitnodiging op dit e-mailadres en stelt daar zelf een wachtwoord in.
            </p>

            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={handleClose}>
                {t('common.cancel')}
              </Button>
              <Button onClick={handleGenerate} disabled={isGenerating}>
                {isGenerating ? t('manager.credentials.creating') : 'Uitnodiging versturen'}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="bg-primary/10 border border-primary/30 rounded-lg p-4 flex items-start gap-3">
              <Mail className="h-5 w-5 text-primary mt-0.5" />
              <div>
                {result === 'invited' && (
                  <>
                    <p className="font-medium">Uitnodiging verstuurd</p>
                    <p className="text-sm text-muted-foreground">
                      {driver.email} krijgt een mail om een wachtwoord in te stellen en kan daarna inloggen in de chauffeursapp.
                    </p>
                  </>
                )}
                {result === 'linked' && (
                  <>
                    <p className="font-medium">{t('manager.credentials.linkedExisting')}</p>
                    <p className="text-sm text-muted-foreground">
                      Het bestaande wachtwoord van dit account blijft geldig.
                    </p>
                  </>
                )}
                {result === 'linkedManager' && (
                  <>
                    <p className="font-medium">Chauffeur-rol toegevoegd aan bestaand manageraccount</p>
                    <p className="text-sm text-muted-foreground">
                      Het bestaande wachtwoord blijft geldig — gebruik dat om in te loggen.
                    </p>
                  </>
                )}
              </div>
            </div>
            <div className="flex justify-end">
              <Button onClick={handleClose}>{t('manager.credentials.close')}</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
