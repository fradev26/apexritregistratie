import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { 
  Loader2, 
  Eye, 
  EyeOff, 
  CheckCircle2, 
  XCircle, 
  Rocket, 
  ExternalLink,
  AlertTriangle
} from 'lucide-react';

interface ProductionCredentialsFormProps {
  companyId: string;
  onProductionActivated: () => void;
}

export function ProductionCredentialsForm({ 
  companyId, 
  onProductionActivated 
}: ProductionCredentialsFormProps) {
  const [showSecret, setShowSecret] = useState(false);
  const [testingConnection, setTestingConnection] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'success' | 'error' | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  
  const [form, setForm] = useState({
    client_id: '',
    client_secret: '',
  });

  const testConnection = async () => {
    if (!form.client_id || !form.client_secret) {
      toast.error('Vul Client ID en Secret in');
      return;
    }

    setTestingConnection(true);
    setConnectionStatus(null);

    try {
      // Validate against PRODUCTION environment
      const { data, error } = await supabase.functions.invoke('validate-api-credentials', {
        body: { 
          provider: 'chiron', 
          companyId,
          environment: 'production',
          clientId: form.client_id,
          clientSecret: form.client_secret,
        },
      });

      if (error) throw error;

      if (data.success) {
        setConnectionStatus('success');
        toast.success('Productie credentials zijn geldig!');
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

  const activateProduction = async () => {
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
      // Save new production credentials using the encrypt-credentials function
      const { data: result, error } = await supabase.functions.invoke('encrypt-credentials', {
        body: {
          companyId,
          provider: 'chiron',
          displayName: null,
          clientId: form.client_id,
          clientSecret: form.client_secret,
          apiKey: null,
          webhookUrl: null,
          environment: 'production',
          isActive: true,
          testPhaseCompletedAt: new Date().toISOString(),
        },
      });

      if (error) throw error;

      if (!result.success) {
        throw new Error(result.error || 'Failed to save credentials');
      }

      toast.success('Productie geactiveerd! Uw ritten worden nu naar Chiron verzonden.');
      onProductionActivated();
    } catch (error) {
      console.error('Save error:', error);
      toast.error('Kon productie niet activeren');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card className="border-amber-200 bg-amber-50/50 dark:border-amber-900 dark:bg-amber-950/20">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Rocket className="h-5 w-5 text-amber-600" />
          <CardTitle className="text-lg">Stap 3: Productie Credentials</CardTitle>
        </div>
        <CardDescription>
          Voer uw productie-credentials in om over te schakelen naar de productie-omgeving.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Alert className="border-amber-300 bg-amber-100/50 dark:border-amber-800 dark:bg-amber-900/20">
          <AlertTriangle className="h-4 w-4 text-amber-600" />
          <AlertDescription className="text-amber-800 dark:text-amber-200">
            <strong>Let op:</strong> U heeft NIEUWE credentials nodig voor de productie-omgeving. 
            Uw test-credentials werken NIET in productie!
          </AlertDescription>
        </Alert>

        <Button
          variant="outline"
          className="gap-2 w-full justify-start"
          onClick={() => window.open('https://chiron.vlaanderen.be', '_blank')}
        >
          <ExternalLink className="h-4 w-4" />
          Open Chiron Productieplatform (chiron.vlaanderen.be)
        </Button>

        <div className="grid gap-4 pt-2">
          <div className="grid gap-2">
            <Label htmlFor="prod-client-id">Productie Client ID</Label>
            <Input
              id="prod-client-id"
              value={form.client_id}
              onChange={(e) => {
                setForm({ ...form, client_id: e.target.value });
                setConnectionStatus(null);
              }}
              placeholder="Uw productie Client ID"
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="prod-client-secret">Productie Client Secret</Label>
            <div className="relative">
              <Input
                id="prod-client-secret"
                type={showSecret ? 'text' : 'password'}
                value={form.client_secret}
                onChange={(e) => {
                  setForm({ ...form, client_secret: e.target.value });
                  setConnectionStatus(null);
                }}
                placeholder="Uw productie Client Secret"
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
              Productie credentials zijn geverifieerd!
            </AlertDescription>
          </Alert>
        )}

        {connectionStatus === 'error' && (
          <Alert className="border-destructive bg-destructive/10">
            <XCircle className="h-4 w-4 text-destructive" />
            <AlertDescription className="text-destructive">
              Credentials zijn ongeldig. Controleer of u de juiste productie-credentials gebruikt.
            </AlertDescription>
          </Alert>
        )}

        <div className="flex gap-2 pt-2">
          <Button
            variant="outline"
            onClick={testConnection}
            disabled={testingConnection || !form.client_id || !form.client_secret}
          >
            {testingConnection ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Testen...
              </>
            ) : (
              'Test Productie Verbinding'
            )}
          </Button>
          <Button
            onClick={activateProduction}
            disabled={
              connectionStatus !== 'success' || 
              isSaving || 
              !form.client_id || 
              !form.client_secret
            }
            className="gap-2"
          >
            {isSaving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Activeren...
              </>
            ) : (
              <>
                <Rocket className="h-4 w-4" />
                Activeer Productie
              </>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
