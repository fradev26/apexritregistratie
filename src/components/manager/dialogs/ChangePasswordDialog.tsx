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
import { Checkbox } from '@/components/ui/checkbox';
import { PasswordRequirements } from '@/components/ui/password-requirements';
import { supabase } from '@/integrations/supabase/client';
import { readFunctionError, normalizeCredentialErrorCode } from '@/lib/functionError';
import { toast } from 'sonner';
import { KeyRound, Eye, EyeOff, RefreshCw, Mail, CheckCircle2 } from 'lucide-react';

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

export function ChangePasswordDialog({
  open,
  onClose,
  onSuccess,
  driver,
}: ChangePasswordDialogProps) {
  const { t } = useTranslation();
  const [password, setPassword] = useState('');
  const [isChanging, setIsChanging] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [sendEmail, setSendEmail] = useState(false);
  const [success, setSuccess] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  // Reset state when dialog opens/closes
  useEffect(() => {
    if (!open) {
      setPassword('');
      setShowPassword(false);
      setSendEmail(false);
      setSuccess(false);
      setEmailSent(false);
    }
  }, [open]);

  const generatePassword = () => {
    // Include special characters to reduce chance of pwned passwords
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$%&*';
    let result = '';
    for (let i = 0; i < 14; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setPassword(result);
  };

  const isPasswordValid = useCallback(() => {
    return /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/.test(password);
  }, [password]);

  const handleSubmit = async () => {
    if (!driver || !password) {
      toast.error(t('manager.credentials.passwordRequired'));
      return;
    }

    if (!isPasswordValid()) {
      toast.error(t('manager.changePassword.invalidPassword'));
      return;
    }

    setIsChanging(true);

    // Maps a structured edge-function failure to a human message.
    const showError = (payload: { error?: string; code?: string } | null) => {
      const code = normalizeCredentialErrorCode(payload);
      if (code === 'pwned') {
        toast.error(t('manager.changePassword.passwordCompromised'), { duration: 8000 });
      } else if (code === 'weak') {
        toast.error(t('manager.changePassword.passwordTooWeak'), { duration: 8000 });
      } else {
        toast.error(payload?.error || t('manager.changePassword.error'));
      }
    };

    try {
      const { data, error } = await supabase.functions.invoke('update-driver-password', {
        body: {
          driverId: driver.id,
          newPassword: password,
          sendEmail,
        },
      });

      // A non-2xx status puts the structured body inside error.context, not data.
      if (error) {
        const payload = await readFunctionError(error);
        showError(payload);
        return;
      }

      // Some paths return 200 with an error field in the body
      if (data?.error) {
        showError(data);
        return;
      }

      setSuccess(true);
      setEmailSent(data?.emailSent === true);
      toast.success(t('manager.personnel.passwordChanged'));
    } catch (error: any) {
      console.error('Change password error:', error);
      showError(await readFunctionError(error));
    } finally {
      setIsChanging(false);
    }
  };

  const handleClose = useCallback(() => {
    if (success) {
      onSuccess();
    }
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
          <DialogDescription>
            {t('manager.changePassword.description', { name: driver.name })}
          </DialogDescription>
        </DialogHeader>

        {!success ? (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>{t('manager.personnel.email')}</Label>
              <Input value={driver.email} disabled className="bg-muted" />
            </div>

            <div className="space-y-2">
              <Label htmlFor="newPassword">{t('manager.changePassword.newPassword')}</Label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Input
                    id="newPassword"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t('manager.credentials.enterPassword')}
                    className="pr-10"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-0 top-0 h-full"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </div>
                <Button type="button" variant="outline" onClick={generatePassword}>
                  <RefreshCw className="h-4 w-4 mr-2" />
                  {t('manager.credentials.generate')}
                </Button>
              </div>
              <PasswordRequirements password={password} className="mt-2" />
            </div>

            <div className="flex items-center space-x-2 pt-2">
              <Checkbox
                id="sendEmail"
                checked={sendEmail}
                onCheckedChange={(checked) => setSendEmail(checked === true)}
              />
              <Label htmlFor="sendEmail" className="text-sm text-muted-foreground cursor-pointer">
                {t('manager.changePassword.sendEmail')}
              </Label>
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t">
              <Button variant="outline" onClick={handleClose}>
                {t('common.cancel')}
              </Button>
              <Button 
                onClick={handleSubmit} 
                disabled={isChanging || !isPasswordValid()}
              >
                {isChanging ? t('manager.changePassword.changing') : t('manager.changePassword.change')}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center gap-3 p-4 bg-green-500/10 border border-green-500/30 rounded-lg">
              <CheckCircle2 className="h-6 w-6 text-green-600" />
              <div>
                <p className="font-medium text-green-600">{t('manager.personnel.passwordChanged')}</p>
                {emailSent && (
                  <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1">
                    <Mail className="h-3 w-3" />
                    {t('manager.changePassword.emailSentTo', { email: driver.email })}
                  </p>
                )}
              </div>
            </div>

            <div className="bg-muted rounded-lg p-4 space-y-2">
              <p className="text-sm text-muted-foreground">{t('manager.personnel.email')}:</p>
              <p className="font-mono">{driver.email}</p>
              <p className="text-sm text-muted-foreground mt-2">{t('manager.credentials.password')}:</p>
              <div className="flex items-center gap-2">
                <p className="font-mono flex-1">
                  {showPassword ? password : '••••••••••••'}
                </p>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>

            {!emailSent && (
              <p className="text-sm text-yellow-600 dark:text-yellow-500">
                ⚠️ {t('manager.credentials.passwordWarning')}
              </p>
            )}

            <div className="flex justify-end pt-2">
              <Button onClick={handleClose}>{t('manager.credentials.close')}</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
