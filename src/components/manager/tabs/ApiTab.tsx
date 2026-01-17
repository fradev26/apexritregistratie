import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Plug, Eye, EyeOff, CheckCircle2, XCircle, Loader2 } from 'lucide-react';
import { OnboardingStepCard } from '../OnboardingStepCard';

interface ApiTabProps {
  companyId: string;
  onStepComplete?: () => void;
  onNextStep?: () => void;
  showOnboardingCard?: boolean;
  step?: { id: number; key: string; title: string; description: string; tab: string; isComplete: boolean; };
}

interface ApiCredential {
  id: string;
  provider: 'chiron' | 'uber' | 'bolt' | 'other';
  display_name: string | null;
  client_id: string | null;
  client_secret: string | null;
  api_key: string | null;
  webhook_url: string | null;
  is_active: boolean;
  environment: 'test' | 'production';
}

// Mock credentials for dev mode
const MOCK_CREDENTIALS: ApiCredential[] = [
  {
    id: '1',
    provider: 'chiron',
    display_name: null,
    client_id: 'demo-client-id',
    client_secret: '••••••••',
    api_key: null,
    webhook_url: null,
    is_active: true,
    environment: 'test',
  },
];

export function ApiTab({ companyId, onStepComplete, onNextStep, showOnboardingCard, step }: ApiTabProps) {
  const isDevMode = companyId === 'DEV_MODE';
  const [credentials, setCredentials] = useState<ApiCredential[]>(isDevMode ? MOCK_CREDENTIALS : []);
  const [isLoading, setIsLoading] = useState(!isDevMode);
  const [showSecret, setShowSecret] = useState(false);
  const [testingConnection, setTestingConnection] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'success' | 'error' | null>(null);

  // Form state for Chiron
  const [chironForm, setChironForm] = useState({
    client_id: '',
    client_secret: '',
    environment: 'test' as 'test' | 'production',
  });

  useEffect(() => {
    if (!isDevMode) {
      fetchCredentials();
    }
  }, [companyId, isDevMode]);

  useEffect(() => {
    // Populate form with existing credentials
    const chiron = credentials.find(c => c.provider === 'chiron');
    if (chiron) {
      setChironForm({
        client_id: chiron.client_id || '',
        client_secret: chiron.client_secret || '',
        environment: chiron.environment,
      });
    }
  }, [credentials]);

  const fetchCredentials = async () => {
    const { data, error } = await supabase
      .from('company_api_credentials')
      .select('*')
      .eq('company_id', companyId)
      .eq('provider', 'chiron');

    if (error) {
      toast.error('Kon API credentials niet laden');
    } else {
      setCredentials(data || []);
    }
    setIsLoading(false);
  };

  const saveCredential = async () => {
    if (isDevMode) {
      toast.success('Chiron credentials opgeslagen (dev mode)');
      return;
    }

    try {
      // Use the encrypt-credentials edge function to securely save credentials
      const { data: result, error } = await supabase.functions.invoke('encrypt-credentials', {
        body: {
          companyId,
          provider: 'chiron',
          displayName: null,
          clientId: chironForm.client_id,
          clientSecret: chironForm.client_secret,
          apiKey: null,
          webhookUrl: null,
          environment: chironForm.environment,
          isActive: true,
        },
      });

      if (error) throw error;

      if (!result.success) {
        throw new Error(result.error || 'Failed to save credentials');
      }

      toast.success('Chiron credentials versleuteld en opgeslagen');
      fetchCredentials();
      onStepComplete?.();
    } catch (error) {
      console.error('Save error:', error);
      toast.error('Kon credentials niet opslaan');
    }
  };

  const testConnection = async () => {
    setTestingConnection(true);
    setConnectionStatus(null);

    if (isDevMode) {
      // Simulate test in dev mode
      await new Promise(resolve => setTimeout(resolve, 1500));
      setConnectionStatus('success');
      setTestingConnection(false);
      toast.success('Verbinding succesvol (dev mode)');
      return;
    }

    try {
      const { data, error } = await supabase.functions.invoke('validate-api-credentials', {
        body: { provider: 'chiron', companyId },
      });

      if (error) throw error;

      if (data.success) {
        setConnectionStatus('success');
        toast.success('Verbinding succesvol!');
      } else {
        setConnectionStatus('error');
        toast.error(data.error || 'Verbinding mislukt');
      }
    } catch (error) {
      console.error('Test error:', error);
      setConnectionStatus('error');
      toast.error('Kon verbinding niet testen');
    } finally {
      setTestingConnection(false);
    }
  };

  if (isLoading) {
    return <div className="text-center py-8">Laden...</div>;
  }

  const chironCredential = credentials.find(c => c.provider === 'chiron');

  return (
    <div className="space-y-6">
      {/* Onboarding Step Card - API */}
      {showOnboardingCard && step && !step.isComplete && (
        <OnboardingStepCard
          stepNumber={step.id}
          totalSteps={6}
          title={step.title}
          description={step.description}
          checklist={[
            { label: 'Chiron Client ID ingevuld', isComplete: !!chironForm.client_id || !!chironCredential?.client_id },
            { label: 'Chiron Client Secret ingevuld', isComplete: !!chironForm.client_secret || !!chironCredential?.client_secret },
            { label: 'Chiron verbinding actief', isComplete: !!chironCredential?.is_active },
          ]}
          isComplete={!!chironCredential?.is_active}
          tip="Vraag uw Chiron credentials aan via de Vlaamse overheid."
          onNextStep={onNextStep}
          nextStepLabel="Ga naar Abonnement"
        />
      )}

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Plug className="h-5 w-5" />
                Chiron API
                {chironCredential?.is_active && (
                  <Badge className="bg-green-500/20 text-green-500">Actief</Badge>
                )}
              </CardTitle>
              <CardDescription>
                Vlaamse Overheid - Taxirit registratie
              </CardDescription>
            </div>
            {connectionStatus === 'success' && (
              <CheckCircle2 className="h-6 w-6 text-green-500" />
            )}
            {connectionStatus === 'error' && (
              <XCircle className="h-6 w-6 text-destructive" />
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="chiron-client-id">Client ID</Label>
              <Input
                id="chiron-client-id"
                value={chironForm.client_id}
                onChange={(e) => setChironForm({ ...chironForm, client_id: e.target.value })}
                placeholder="Uw Chiron Client ID"
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="chiron-client-secret">Client Secret</Label>
              <div className="relative">
                <Input
                  id="chiron-client-secret"
                  type={showSecret ? 'text' : 'password'}
                  value={chironForm.client_secret}
                  onChange={(e) => setChironForm({ ...chironForm, client_secret: e.target.value })}
                  placeholder="Uw Chiron Client Secret"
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

            <div className="grid gap-2">
              <Label>Omgeving</Label>
              <div className="flex gap-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="chiron-env"
                    checked={chironForm.environment === 'test'}
                    onChange={() => setChironForm({ ...chironForm, environment: 'test' })}
                    className="w-4 h-4"
                  />
                  <span>Test (ACC)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="chiron-env"
                    checked={chironForm.environment === 'production'}
                    onChange={() => setChironForm({ ...chironForm, environment: 'production' })}
                    className="w-4 h-4"
                  />
                  <span>Productie</span>
                </label>
              </div>
            </div>
          </div>

          <div className="flex gap-2 pt-4">
            <Button
              variant="outline"
              onClick={testConnection}
              disabled={testingConnection || !chironForm.client_id || !chironForm.client_secret}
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
              onClick={saveCredential}
              disabled={!chironForm.client_id || !chironForm.client_secret}
            >
              Opslaan
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
