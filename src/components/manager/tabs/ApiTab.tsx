import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Plug, Eye, EyeOff, CheckCircle2, XCircle, Loader2, Copy, Plus, Trash2 } from 'lucide-react';
import { PricingPlanSelector } from '../PricingPlanSelector';
import { OnboardingStepCard } from '../OnboardingStepCard';

interface ApiTabProps {
  companyId: string;
  hasSelectedPlan?: boolean;
  onPlanSelected?: () => void;
  onStepComplete?: () => void;
  onNextStep?: () => void;
  showOnboardingCard?: boolean;
  steps?: Array<{ id: number; key: string; title: string; description: string; tab: string; isComplete: boolean; }>;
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

export function ApiTab({ companyId, hasSelectedPlan = false, onPlanSelected, onStepComplete, onNextStep, showOnboardingCard, steps }: ApiTabProps) {
  const isDevMode = companyId === 'DEV_MODE';
  const [credentials, setCredentials] = useState<ApiCredential[]>(isDevMode ? MOCK_CREDENTIALS : []);
  const [isLoading, setIsLoading] = useState(!isDevMode);
  const [showSecrets, setShowSecrets] = useState<Record<string, boolean>>({});
  const [testingConnection, setTestingConnection] = useState<string | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<Record<string, 'success' | 'error' | null>>({});

  // Form states for each provider
  const [chironForm, setChironForm] = useState({
    client_id: '',
    client_secret: '',
    environment: 'test' as 'test' | 'production',
  });

  const [uberForm, setUberForm] = useState({
    client_id: '',
    client_secret: '',
    webhook_url: '',
  });

  const [boltForm, setBoltForm] = useState({
    api_key: '',
    webhook_url: '',
  });

  const [otherForm, setOtherForm] = useState({
    display_name: '',
    api_key: '',
    webhook_url: '',
  });

  useEffect(() => {
    if (!isDevMode) {
      fetchCredentials();
    }
  }, [companyId, isDevMode]);

  useEffect(() => {
    // Populate forms with existing credentials
    const chiron = credentials.find(c => c.provider === 'chiron');
    if (chiron) {
      setChironForm({
        client_id: chiron.client_id || '',
        client_secret: chiron.client_secret || '',
        environment: chiron.environment,
      });
    }

    const uber = credentials.find(c => c.provider === 'uber');
    if (uber) {
      setUberForm({
        client_id: uber.client_id || '',
        client_secret: uber.client_secret || '',
        webhook_url: uber.webhook_url || '',
      });
    }

    const bolt = credentials.find(c => c.provider === 'bolt');
    if (bolt) {
      setBoltForm({
        api_key: bolt.api_key || '',
        webhook_url: bolt.webhook_url || '',
      });
    }
  }, [credentials]);

  const fetchCredentials = async () => {
    const { data, error } = await supabase
      .from('company_api_credentials')
      .select('*')
      .eq('company_id', companyId);

    if (error) {
      toast.error('Kon API credentials niet laden');
    } else {
      setCredentials(data || []);
    }
    setIsLoading(false);
  };

  const saveCredential = async (
    provider: 'chiron' | 'uber' | 'bolt' | 'other',
    data: Partial<ApiCredential>
  ) => {
    if (isDevMode) {
      toast.success(`${provider} credentials opgeslagen (dev mode)`);
      return;
    }

    const existing = credentials.find(c => c.provider === provider && c.display_name === data.display_name);

    try {
      if (existing) {
        const { error } = await supabase
          .from('company_api_credentials')
          .update({
            ...data,
            updated_at: new Date().toISOString(),
          })
          .eq('id', existing.id);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('company_api_credentials')
          .insert({
            company_id: companyId,
            provider,
            ...data,
          });

        if (error) throw error;
      }

      toast.success('API credentials opgeslagen');
      fetchCredentials();
    } catch (error) {
      console.error('Save error:', error);
      toast.error('Kon credentials niet opslaan');
    }
  };

  const deleteCredential = async (id: string) => {
    if (isDevMode) {
      toast.success('Credential verwijderd (dev mode)');
      return;
    }

    const { error } = await supabase
      .from('company_api_credentials')
      .delete()
      .eq('id', id);

    if (error) {
      toast.error('Kon credential niet verwijderen');
    } else {
      toast.success('Credential verwijderd');
      fetchCredentials();
    }
  };

  const testConnection = async (provider: string) => {
    setTestingConnection(provider);
    setConnectionStatus({ ...connectionStatus, [provider]: null });

    if (isDevMode) {
      // Simulate test in dev mode
      await new Promise(resolve => setTimeout(resolve, 1500));
      setConnectionStatus({ ...connectionStatus, [provider]: 'success' });
      setTestingConnection(null);
      toast.success('Verbinding succesvol (dev mode)');
      return;
    }

    try {
      const { data, error } = await supabase.functions.invoke('validate-api-credentials', {
        body: { provider, companyId },
      });

      if (error) throw error;

      if (data.success) {
        setConnectionStatus({ ...connectionStatus, [provider]: 'success' });
        toast.success('Verbinding succesvol!');
      } else {
        setConnectionStatus({ ...connectionStatus, [provider]: 'error' });
        toast.error(data.error || 'Verbinding mislukt');
      }
    } catch (error) {
      console.error('Test error:', error);
      setConnectionStatus({ ...connectionStatus, [provider]: 'error' });
      toast.error('Kon verbinding niet testen');
    } finally {
      setTestingConnection(null);
    }
  };

  const toggleActive = async (credential: ApiCredential) => {
    if (isDevMode) {
      toast.success(`${credential.provider} ${credential.is_active ? 'gedeactiveerd' : 'geactiveerd'} (dev mode)`);
      return;
    }

    const { error } = await supabase
      .from('company_api_credentials')
      .update({ is_active: !credential.is_active })
      .eq('id', credential.id);

    if (error) {
      toast.error('Kon status niet wijzigen');
    } else {
      fetchCredentials();
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success('Gekopieerd naar klembord');
  };

  const getWebhookUrl = (provider: string) => {
    const baseUrl = import.meta.env.VITE_SUPABASE_URL;
    return `${baseUrl}/functions/v1/webhook-${provider}`;
  };

  if (isLoading) {
    return <div className="text-center py-8">Laden...</div>;
  }

  const chironCredential = credentials.find(c => c.provider === 'chiron');
  const uberCredential = credentials.find(c => c.provider === 'uber');
  const boltCredential = credentials.find(c => c.provider === 'bolt');
  const otherCredentials = credentials.filter(c => c.provider === 'other');

  // Get the API and plan steps
  const apiStep = steps?.find(s => s.key === 'api');
  const planStep = steps?.find(s => s.key === 'plan');

  return (
    <div className="space-y-6">
      {/* Onboarding Step Card - API */}
      {showOnboardingCard && apiStep && !apiStep.isComplete && (
        <OnboardingStepCard
          stepNumber={apiStep.id}
          totalSteps={6}
          title={apiStep.title}
          description={apiStep.description}
          checklist={[
            { label: 'Chiron Client ID ingevuld', isComplete: !!chironForm.client_id || !!chironCredential?.client_id },
            { label: 'Chiron Client Secret ingevuld', isComplete: !!chironForm.client_secret || !!chironCredential?.client_secret },
            { label: 'Chiron verbinding actief', isComplete: !!chironCredential?.is_active },
          ]}
          isComplete={!!chironCredential?.is_active}
          tip="Vraag uw Chiron credentials aan via de Vlaamse overheid."
        />
      )}

      {/* Onboarding Step Card - Plan */}
      {showOnboardingCard && planStep && apiStep?.isComplete && !planStep.isComplete && (
        <OnboardingStepCard
          stepNumber={planStep.id}
          totalSteps={6}
          title={planStep.title}
          description={planStep.description}
          checklist={[
            { label: 'Abonnement gekozen', isComplete: hasSelectedPlan },
          ]}
          isComplete={hasSelectedPlan}
          onNextStep={onNextStep}
          nextStepLabel="Ga naar Voertuigen"
        />
      )}

      <div className="flex items-center gap-2">
        <Plug className="h-5 w-5" />
        <h2 className="text-xl font-semibold">API Integraties</h2>
      </div>

      <Tabs defaultValue="chiron" className="space-y-4">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="chiron">Chiron</TabsTrigger>
          <TabsTrigger value="uber">Uber</TabsTrigger>
          <TabsTrigger value="bolt">Bolt</TabsTrigger>
          <TabsTrigger value="other">Andere</TabsTrigger>
        </TabsList>

        {/* Chiron Tab */}
        <TabsContent value="chiron">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    Chiron API
                    {chironCredential?.is_active && (
                      <Badge className="bg-green-500/20 text-green-500">Actief</Badge>
                    )}
                  </CardTitle>
                  <CardDescription>
                    Vlaamse Overheid - Taxirit registratie
                  </CardDescription>
                </div>
                {connectionStatus['chiron'] === 'success' && (
                  <CheckCircle2 className="h-6 w-6 text-green-500" />
                )}
                {connectionStatus['chiron'] === 'error' && (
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
                      type={showSecrets['chiron'] ? 'text' : 'password'}
                      value={chironForm.client_secret}
                      onChange={(e) => setChironForm({ ...chironForm, client_secret: e.target.value })}
                      placeholder="Uw Chiron Client Secret"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-2 top-1/2 -translate-y-1/2"
                      onClick={() => setShowSecrets({ ...showSecrets, chiron: !showSecrets['chiron'] })}
                    >
                      {showSecrets['chiron'] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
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
                  onClick={() => testConnection('chiron')}
                  disabled={testingConnection === 'chiron' || !chironForm.client_id || !chironForm.client_secret}
                >
                  {testingConnection === 'chiron' ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Testen...
                    </>
                  ) : (
                    'Test Verbinding'
                  )}
                </Button>
                <Button
                  onClick={() => saveCredential('chiron', {
                    client_id: chironForm.client_id,
                    client_secret: chironForm.client_secret,
                    environment: chironForm.environment,
                    is_active: true,
                  })}
                  disabled={!chironForm.client_id || !chironForm.client_secret}
                >
                  Opslaan
                </Button>
              </div>

              {/* Show pricing selector after Chiron is connected */}
              {(connectionStatus['chiron'] === 'success' || chironCredential?.is_active) && !hasSelectedPlan && onPlanSelected && (
                <PricingPlanSelector 
                  companyId={companyId}
                  onPlanSelected={onPlanSelected}
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Uber Tab */}
        <TabsContent value="uber">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    Uber Integratie
                    {uberCredential?.is_active && (
                      <Badge className="bg-green-500/20 text-green-500">Actief</Badge>
                    )}
                  </CardTitle>
                  <CardDescription>
                    Koppel uw Uber voor Business account
                  </CardDescription>
                </div>
                {uberCredential && (
                  <Switch
                    checked={uberCredential.is_active}
                    onCheckedChange={() => toggleActive(uberCredential)}
                  />
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="uber-client-id">Client ID</Label>
                  <Input
                    id="uber-client-id"
                    value={uberForm.client_id}
                    onChange={(e) => setUberForm({ ...uberForm, client_id: e.target.value })}
                    placeholder="Uber Client ID"
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="uber-client-secret">Client Secret</Label>
                  <div className="relative">
                    <Input
                      id="uber-client-secret"
                      type={showSecrets['uber'] ? 'text' : 'password'}
                      value={uberForm.client_secret}
                      onChange={(e) => setUberForm({ ...uberForm, client_secret: e.target.value })}
                      placeholder="Uber Client Secret"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-2 top-1/2 -translate-y-1/2"
                      onClick={() => setShowSecrets({ ...showSecrets, uber: !showSecrets['uber'] })}
                    >
                      {showSecrets['uber'] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>

                <div className="grid gap-2">
                  <Label>Webhook URL (voor uw Uber dashboard)</Label>
                  <div className="flex gap-2">
                    <Input
                      value={getWebhookUrl('uber')}
                      readOnly
                      className="bg-muted"
                    />
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => copyToClipboard(getWebhookUrl('uber'))}
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>

              <div className="flex gap-2 pt-4">
                <Button
                  onClick={() => saveCredential('uber', {
                    client_id: uberForm.client_id,
                    client_secret: uberForm.client_secret,
                    webhook_url: uberForm.webhook_url,
                    is_active: true,
                  })}
                  disabled={!uberForm.client_id || !uberForm.client_secret}
                >
                  Opslaan
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Bolt Tab */}
        <TabsContent value="bolt">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    Bolt Integratie
                    {boltCredential?.is_active && (
                      <Badge className="bg-green-500/20 text-green-500">Actief</Badge>
                    )}
                  </CardTitle>
                  <CardDescription>
                    Koppel uw Bolt Fleet account
                  </CardDescription>
                </div>
                {boltCredential && (
                  <Switch
                    checked={boltCredential.is_active}
                    onCheckedChange={() => toggleActive(boltCredential)}
                  />
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="bolt-api-key">API Key</Label>
                  <div className="relative">
                    <Input
                      id="bolt-api-key"
                      type={showSecrets['bolt'] ? 'text' : 'password'}
                      value={boltForm.api_key}
                      onChange={(e) => setBoltForm({ ...boltForm, api_key: e.target.value })}
                      placeholder="Bolt API Key"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-2 top-1/2 -translate-y-1/2"
                      onClick={() => setShowSecrets({ ...showSecrets, bolt: !showSecrets['bolt'] })}
                    >
                      {showSecrets['bolt'] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>

                <div className="grid gap-2">
                  <Label>Webhook URL (voor uw Bolt dashboard)</Label>
                  <div className="flex gap-2">
                    <Input
                      value={getWebhookUrl('bolt')}
                      readOnly
                      className="bg-muted"
                    />
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => copyToClipboard(getWebhookUrl('bolt'))}
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>

              <div className="flex gap-2 pt-4">
                <Button
                  onClick={() => saveCredential('bolt', {
                    api_key: boltForm.api_key,
                    webhook_url: boltForm.webhook_url,
                    is_active: true,
                  })}
                  disabled={!boltForm.api_key}
                >
                  Opslaan
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Other Integrations Tab */}
        <TabsContent value="other">
          <Card>
            <CardHeader>
              <CardTitle>Andere Integraties</CardTitle>
              <CardDescription>
                Voeg andere platform integraties toe
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {otherCredentials.length > 0 && (
                <div className="space-y-3 mb-6">
                  {otherCredentials.map((cred) => (
                    <div key={cred.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div>
                        <p className="font-medium">{cred.display_name}</p>
                        <p className="text-sm text-muted-foreground">
                          API Key: ••••••••
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={cred.is_active}
                          onCheckedChange={() => toggleActive(cred)}
                        />
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => deleteCredential(cred.id)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="border-t pt-4">
                <h4 className="font-medium mb-4">Nieuwe integratie toevoegen</h4>
                <div className="grid gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="other-name">Platform Naam</Label>
                    <Input
                      id="other-name"
                      value={otherForm.display_name}
                      onChange={(e) => setOtherForm({ ...otherForm, display_name: e.target.value })}
                      placeholder="bv. Heetch, Free Now, etc."
                    />
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="other-api-key">API Key</Label>
                    <Input
                      id="other-api-key"
                      type="password"
                      value={otherForm.api_key}
                      onChange={(e) => setOtherForm({ ...otherForm, api_key: e.target.value })}
                      placeholder="API Key"
                    />
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="other-webhook">Webhook URL (optioneel)</Label>
                    <Input
                      id="other-webhook"
                      value={otherForm.webhook_url}
                      onChange={(e) => setOtherForm({ ...otherForm, webhook_url: e.target.value })}
                      placeholder="https://..."
                    />
                  </div>
                </div>

                <Button
                  className="mt-4"
                  onClick={() => {
                    saveCredential('other', {
                      display_name: otherForm.display_name,
                      api_key: otherForm.api_key,
                      webhook_url: otherForm.webhook_url || null,
                      is_active: true,
                    });
                    setOtherForm({ display_name: '', api_key: '', webhook_url: '' });
                  }}
                  disabled={!otherForm.display_name || !otherForm.api_key}
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Integratie Toevoegen
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
