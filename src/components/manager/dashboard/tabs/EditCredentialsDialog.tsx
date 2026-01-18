import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Loader2, Eye, EyeOff, CheckCircle2, XCircle, ExternalLink } from 'lucide-react';

interface EditCredentialsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  companyId: string;
  environment: 'test' | 'production';
  onSaved: () => void;
}

export function EditCredentialsDialog({
  open,
  onOpenChange,
  companyId,
  environment,
  onSaved,
}: EditCredentialsDialogProps) {
  const [showSecret, setShowSecret] = useState(false);
  const [testingConnection, setTestingConnection] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'success' | 'error' | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  
  const [form, setForm] = useState({
    client_id: '',
    client_secret: '',
  });

  const isTest = environment === 'test';
  const platformUrl = isTest ? 'https://chiron-acc.vlaanderen.be' : 'https://chiron.vlaanderen.be';
  const platformName = isTest ? 'Testplatform' : 'Productieplatform';

  const handleClose = () => {
    setForm({ client_id: '', client_secret: '' });
    setConnectionStatus(null);
    setShowSecret(false);
    onOpenChange(false);
  };

  const testConnection = async () => {
    if (!form.client_id || !form.client_secret) {
      toast.error('Vul Client ID en Secret in');
      return;
    }

    setTestingConnection(true);
    setConnectionStatus(null);

    try {
      const { data, error } = await supabase.functions.invoke('validate-api-credentials', {
        body: { 
          provider: 'chiron', 
          companyId,
          environment,
          clientId: form.client_id,
          clientSecret: form.client_secret,
        },
      });

      if (error) throw error;

      if (data.success) {
        setConnectionStatus('success');
        toast.success('Credentials zijn geldig!');
      } else {
        setConnectionStatus('error');
        toast.error(data.error || 'Credentials zijn ongeldig');
      }
    } catch (error) {
      console.error('Test error:', error);
      setConnectionStatus('error');
      toast.error('Kon verbinding niet testen');
    } finally {
      setTestingConnection(false);
    }
  };

  const saveCredentials = async () => {
    if (!form.client_id || !form.client_secret) {
      toast.error('Vul Client ID en Secret in');
      return;
    }

    if (connectionStatus !== 'success') {
      toast.error('Test eerst de verbinding');
      return;
    }

    setIsSaving(true);
    try {
      const { data: result, error } = await supabase.functions.invoke('encrypt-credentials', {
        body: {
          companyId,
          provider: 'chiron',
          displayName: null,
          clientId: form.client_id,
          clientSecret: form.client_secret,
          apiKey: null,
          webhookUrl: null,
          environment,
          isActive: true,
          testPhaseCompletedAt: environment === 'production' ? new Date().toISOString() : null,
        },
      });

      if (error) throw error;

      if (!result.success) {
        throw new Error(result.error || 'Failed to save credentials');
      }

      toast.success('Credentials succesvol bijgewerkt!');
      onSaved();
      handleClose();
    } catch (error) {
      console.error('Save error:', error);
      toast.error('Kon credentials niet opslaan');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {isTest ? 'Test' : 'Productie'} Credentials Bewerken
          </DialogTitle>
          <DialogDescription>
            Voer nieuwe credentials in voor de {isTest ? 'test' : 'productie'}-omgeving.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <Button
            variant="outline"
            className="gap-2 w-full justify-start"
            onClick={() => window.open(platformUrl, '_blank')}
          >
            <ExternalLink className="h-4 w-4" />
            Open Chiron {platformName}
          </Button>

          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="edit-client-id">Client ID</Label>
              <Input
                id="edit-client-id"
                value={form.client_id}
                onChange={(e) => {
                  setForm({ ...form, client_id: e.target.value });
                  setConnectionStatus(null);
                }}
                placeholder="Uw Client ID"
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="edit-client-secret">Client Secret</Label>
              <div className="relative">
                <Input
                  id="edit-client-secret"
                  type={showSecret ? 'text' : 'password'}
                  value={form.client_secret}
                  onChange={(e) => {
                    setForm({ ...form, client_secret: e.target.value });
                    setConnectionStatus(null);
                  }}
                  placeholder="Uw Client Secret"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-2 top-1/2 -translate-y-1/2"
                  onClick={() => setShowSecret(!showSecret)}
                >
                  {showSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>
          </div>

          {connectionStatus === 'success' && (
            <Alert className="border-green-300 bg-green-100/50 dark:border-green-800 dark:bg-green-900/20">
              <CheckCircle2 className="h-4 w-4 text-green-600" />
              <AlertDescription className="text-green-800 dark:text-green-200">
                Credentials zijn geverifieerd!
              </AlertDescription>
            </Alert>
          )}

          {connectionStatus === 'error' && (
            <Alert className="border-destructive bg-destructive/10">
              <XCircle className="h-4 w-4 text-destructive" />
              <AlertDescription className="text-destructive">
                Credentials zijn ongeldig. Controleer uw gegevens.
              </AlertDescription>
            </Alert>
          )}

          <div className="flex gap-2 pt-2">
            <Button
              variant="outline"
              onClick={testConnection}
              disabled={testingConnection || !form.client_id || !form.client_secret}
              className="flex-1"
            >
              {testingConnection ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Testen...
                </>
              ) : (
                'Test Verbinding'
              )}
            </Button>
            <Button
              onClick={saveCredentials}
              disabled={
                connectionStatus !== 'success' || 
                isSaving || 
                !form.client_id || 
                !form.client_secret
              }
              className="flex-1"
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Opslaan...
                </>
              ) : (
                'Opslaan'
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
