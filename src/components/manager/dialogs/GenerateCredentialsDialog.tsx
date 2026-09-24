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
import { PasswordRequirements } from '@/components/ui/password-requirements';
import { supabase } from '@/integrations/supabase/client';
import { readFunctionError, normalizeCredentialErrorCode, generateSecurePassword } from '@/lib/functionError';
import { toast } from 'sonner';
import { Copy, Check, Key, Mail, Eye, EyeOff, ShieldCheck } from 'lucide-react';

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

export function GenerateCredentialsDialog({
  open,
  onClose,
  onSuccess,
  driver,
}: GenerateCredentialsDialogProps) {
  const { t } = useTranslation();
  const [password, setPassword] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [credentials, setCredentials] = useState<{ email: string; password: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [clipboardTimeout, setClipboardTimeout] = useState<NodeJS.Timeout | null>(null);

  // Clear clipboard timeout on unmount
  useEffect(() => {
    return () => {
      if (clipboardTimeout) {
        clearTimeout(clipboardTimeout);
      }
    };
  }, [clipboardTimeout]);

  const generatePassword = useCallback(() => {
    setPassword(generateSecurePassword(16));
  }, []);

  // Pre-fill a safe password when the dialog opens, reset when it closes.
  useEffect(() => {
    if (open) {
      setPassword(generateSecurePassword(16));
      setCredentials(null);
      setCopied(false);
      setEmailSent(false);
      setShowPassword(false);
    } else {
      setPassword('');
    }
  }, [open]);

  const handleGenerate = async () => {
    if (!driver || !password) {
      toast.error(t('manager.credentials.passwordRequired'));
      return;
    }

    setIsGenerating(true);

    try {
      // Create auth user via edge function (since we can't use admin API from client)
      const { data, error } = await supabase.functions.invoke('create-driver-user', {
        body: {
          driverId: driver.id,
          email: driver.email,
          password,
        },
      });

      if (error) throw error;

      // Check for specific error codes in the response
      if (data?.error) {
        const errorMessage = data.error;
        const errorCode = data.code;
        
        console.log('Create driver user response:', { errorMessage, errorCode, data });
        
        if (errorCode === 'email_linked') {
          toast.error(t('manager.credentials.emailLinkedToOther', { details: data.details }));
        } else if (errorCode === 'cross_company_conflict') {
          toast.error(data.details || t('manager.credentials.createError'));
        } else if (errorCode === 'email_exists' || errorMessage === 'email_already_exists' ||
            errorMessage?.includes('already been registered')) {
          toast.error(t('manager.credentials.emailAlreadyExists'));
        } else if (errorCode === 'pwned' || errorMessage === 'password_compromised') {
          toast.error(t('manager.credentials.passwordCompromised'));
        } else if (errorCode === 'weak' || errorMessage === 'password_weak') {
          toast.error(t('manager.credentials.passwordWeak'));
        } else if (errorCode === 'password_update_failed') {
          toast.error(t('manager.credentials.passwordUpdateFailed'));
        } else {
          toast.error(errorMessage || t('manager.credentials.createError'));
        }
        return;
      }

      // Handle linked existing user case
      if (data?.addedRoleToManager) {
        toast.success(
          'Chauffeur-rol toegevoegd aan bestaand manageraccount. Het bestaande wachtwoord blijft geldig — gebruik dat om in te loggen.',
          { duration: 8000 }
        );
      } else if (data?.linked) {
        toast.success(t('manager.credentials.linkedExisting'));
      } else {
        toast.success(t('manager.credentials.created'));
      }
      
      setCredentials({
        email: driver.email,
        password,
      });
      
      // Check if email was sent
      setEmailSent(data?.emailSent === true);
    } catch (error: any) {
      console.error('Generate error:', error);
      toast.error(t('manager.credentials.createError'));
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = useCallback(async () => {
    if (!credentials) return;
    
    const text = `APEX Tracker Login\n${t('manager.personnel.email')}: ${credentials.email}\n${t('manager.credentials.password')}: ${credentials.password}`;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success(t('manager.credentials.copied'));
    
    // Security: Clear clipboard after 30 seconds
    if (clipboardTimeout) {
      clearTimeout(clipboardTimeout);
    }
    const timeout = setTimeout(async () => {
      try {
        await navigator.clipboard.writeText('');
        toast.info(t('manager.credentials.clipboardCleared'));
      } catch {
        // Clipboard API might not be available
      }
    }, 30000);
    setClipboardTimeout(timeout);
  }, [credentials, clipboardTimeout, t]);

  const handleClose = useCallback(() => {
    setPassword('');
    setCredentials(null);
    setCopied(false);
    setEmailSent(false);
    setShowPassword(false);
    if (clipboardTimeout) {
      clearTimeout(clipboardTimeout);
      setClipboardTimeout(null);
    }
    if (credentials) {
      onSuccess();
    }
    onClose();
  }, [credentials, clipboardTimeout, onClose, onSuccess]);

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

        {!credentials ? (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>{t('manager.personnel.email')}</Label>
              <Input value={driver.email} disabled />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">{t('manager.credentials.password')}</Label>
              <div className="flex gap-2">
                <Input
                  id="password"
                  type="text"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t('manager.credentials.enterPassword')}
                />
                <Button type="button" variant="outline" onClick={generatePassword}>
                  {t('manager.credentials.generate')}
                </Button>
              </div>
              <PasswordRequirements password={password} className="mt-2" />
            </div>

            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={handleClose}>
                {t('common.cancel')}
              </Button>
              <Button onClick={handleGenerate} disabled={isGenerating || !password}>
                {isGenerating ? t('manager.credentials.creating') : t('manager.credentials.create')}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {emailSent && (
              <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-4 flex items-start gap-3">
                <Mail className="h-5 w-5 text-green-600 mt-0.5" />
                <div>
                  <p className="font-medium text-green-600">{t('manager.credentials.emailSent')}</p>
                  <p className="text-sm text-muted-foreground">
                    {t('manager.credentials.emailSentDesc', { email: credentials.email })}
                  </p>
                </div>
              </div>
            )}
            
            <div className="bg-muted rounded-lg p-4 space-y-2">
              <p className="text-sm text-muted-foreground">{t('manager.personnel.email')}:</p>
              <p className="font-mono">{credentials.email}</p>
              <p className="text-sm text-muted-foreground mt-2">{t('manager.credentials.password')}:</p>
              <div className="flex items-center gap-2">
                <p className="font-mono flex-1">
                  {showPassword ? credentials.password : '••••••••••••'}
                </p>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? t('manager.credentials.hidePassword') : t('manager.credentials.showPassword')}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>

            <p className="text-sm text-yellow-600 dark:text-yellow-500">
              ⚠️ {t('manager.credentials.passwordWarning')}
            </p>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={handleCopy}>
                {copied ? (
                  <>
                    <Check className="h-4 w-4 mr-2" />
                    {t('manager.credentials.copiedBtn')}
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 mr-2" />
                    {t('manager.credentials.copy')}
                  </>
                )}
              </Button>
              <Button onClick={handleClose}>{t('manager.credentials.close')}</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
