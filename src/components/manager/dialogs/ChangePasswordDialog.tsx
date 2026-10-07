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
import { readFunctionError } from '@/lib/functionError';
import { toast } from 'sonner';
import { KeyRound, Mail, ShieldCheck } from 'lucide-react';

interface ChangePasswordDialogProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  driver: {
    id: string;
    name: string;
    email: string;
    user_id: string | null;
  } | null;
}

/**
 * De manager kiest geen wachtwoord meer: de chauffeur krijgt een herstellink
 * op het eigen e-mailadres en kiest daar zelf een nieuw wachtwoord.
 */
export function ChangePasswordDialog({ open, onClose, onSuccess, driver }: ChangePasswordDialogProps) {
  const { t } = useTranslation();
  const [isSending, setIsSending] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (!open) setSuccess(false);
  }, [open]);

  const handleSubmit = async () => {
    if (!driver) return;
    setIsSending(true);
    try {
      const { data, error } = await supabase.functions.invoke('update-driver-password', {
        body: { driverId: driver.id },
      });
      if (error) {
        const payload = await readFunctionError(error);
        toast.error(payload?.error || t('manager.changePassword.error'));
        return;
      }
      if (data?.error) {
        toast.error(data.error);
        return;
      }
      setSuccess(true);
    } catch (error: unknown) {
      const payload = await readFunctionError(error);
      toast.error(payload?.error || t('manager.changePassword.error'));
    } finally {
      setIsSending(false);
    }
  };

  const handleClose = useCallback(() => {
    if (success) onSuccess();
    onClose();
  }, [success, onClose, onSuccess]);

  if (!driver) return null;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound className="h-5 w-5" />
            {t('manager.changePassword.title')}
          </DialogTitle>
          <DialogDescription>{driver.name}</DialogDescription>
        </DialogHeader>

        {!success ? (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>{t('manager.personnel.email')}</Label>
              <Input value={driver.email} disabled className="bg-muted" />
            </div>
            <p className="text-sm text-muted-foreground flex items-start gap-2">
              <ShieldCheck className="h-4 w-4 mt-0.5 text-primary shrink-0" />
              De chauffeur krijgt een link op dit e-mailadres en kiest daar zelf een nieuw wachtwoord. Het huidige wachtwoord blijft geldig tot dan.
            </p>
            <div className="flex justify-end gap-2 pt-4 border-t">
              <Button variant="outline" onClick={handleClose}>{t('common.cancel')}</Button>
              <Button onClick={handleSubmit} disabled={isSending}>
                {isSending ? 'Bezig…' : 'Herstellink versturen'}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="bg-primary/10 border border-primary/30 rounded-lg p-4 flex items-start gap-3">
              <Mail className="h-5 w-5 text-primary mt-0.5" />
              <div>
                <p className="font-medium">Herstellink verstuurd</p>
                <p className="text-sm text-muted-foreground">
                  {driver.email} kan via de link in de mail een nieuw wachtwoord instellen.
                </p>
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
