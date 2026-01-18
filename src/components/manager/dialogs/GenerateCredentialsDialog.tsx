import { useState, useEffect, useCallback } from 'react';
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
import { toast } from 'sonner';
import { Copy, Check, Key, Mail, Eye, EyeOff } from 'lucide-react';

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

  const generatePassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
    let result = '';
    for (let i = 0; i < 12; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setPassword(result);
  };

  const handleGenerate = async () => {
    if (!driver || !password) {
      toast.error('Voer een wachtwoord in');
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

      if (data?.error) {
        throw new Error(data.error);
      }

      setCredentials({
        email: driver.email,
        password,
      });
      
      // Check if email was sent
      setEmailSent(data?.emailSent === true);

      toast.success('Login aangemaakt en email verzonden naar chauffeur');
    } catch (error: any) {
      console.error('Generate error:', error);
      toast.error(error.message || 'Kon login niet aanmaken');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = useCallback(async () => {
    if (!credentials) return;
    
    const text = `APEX Tracker Login\nE-mail: ${credentials.email}\nWachtwoord: ${credentials.password}`;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success('Gekopieerd naar klembord');
    
    // Security: Clear clipboard after 30 seconds
    if (clipboardTimeout) {
      clearTimeout(clipboardTimeout);
    }
    const timeout = setTimeout(async () => {
      try {
        await navigator.clipboard.writeText('');
        toast.info('Klembord gewist voor veiligheid');
      } catch {
        // Clipboard API might not be available
      }
    }, 30000);
    setClipboardTimeout(timeout);
  }, [credentials, clipboardTimeout]);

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
            Login Aanmaken
          </DialogTitle>
          <DialogDescription>
            Maak inloggegevens aan voor {driver.name}
          </DialogDescription>
        </DialogHeader>

        {!credentials ? (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>E-mail</Label>
              <Input value={driver.email} disabled />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Wachtwoord</Label>
              <div className="flex gap-2">
                <Input
                  id="password"
                  type="text"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Voer wachtwoord in"
                />
                <Button type="button" variant="outline" onClick={generatePassword}>
                  Genereer
                </Button>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={handleClose}>
                Annuleren
              </Button>
              <Button onClick={handleGenerate} disabled={isGenerating || !password}>
                {isGenerating ? 'Aanmaken...' : 'Login Aanmaken'}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {emailSent && (
              <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-4 flex items-start gap-3">
                <Mail className="h-5 w-5 text-green-600 mt-0.5" />
                <div>
                  <p className="font-medium text-green-600">Email verzonden!</p>
                  <p className="text-sm text-muted-foreground">
                    De inloggegevens zijn automatisch naar {credentials.email} gestuurd.
                  </p>
                </div>
              </div>
            )}
            
            <div className="bg-muted rounded-lg p-4 space-y-2">
              <p className="text-sm text-muted-foreground">E-mail:</p>
              <p className="font-mono">{credentials.email}</p>
              <p className="text-sm text-muted-foreground mt-2">Wachtwoord:</p>
              <div className="flex items-center gap-2">
                <p className="font-mono flex-1">
                  {showPassword ? credentials.password : '••••••••••••'}
                </p>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Verberg wachtwoord' : 'Toon wachtwoord'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>

            <p className="text-sm text-yellow-600 dark:text-yellow-500">
              ⚠️ Het wachtwoord wordt hier eenmalig getoond voor uw administratie.
            </p>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={handleCopy}>
                {copied ? (
                  <>
                    <Check className="h-4 w-4 mr-2" />
                    Gekopieerd
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 mr-2" />
                    Kopiëren
                  </>
                )}
              </Button>
              <Button onClick={handleClose}>Sluiten</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
