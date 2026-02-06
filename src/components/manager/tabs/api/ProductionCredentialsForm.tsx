import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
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
  AlertTriangle,
  Pencil
} from 'lucide-react';

interface ProductionCredentialsFormProps {
  companyId: string;
  onProductionActivated: () => void;
}

interface SavedCredentials {
  clientId: string;
  completedAt: string | null;
}

export function ProductionCredentialsForm({ 
  companyId, 
  onProductionActivated 
}: ProductionCredentialsFormProps) {
  const { t, i18n } = useTranslation();
  const [showSecret, setShowSecret] = useState(false);
  const [testingConnection, setTestingConnection] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'success' | 'error' | null>(null);
  const [savedCredentials, setSavedCredentials] = useState<SavedCredentials | null>(null);
  const [isLoadingExisting, setIsLoadingExisting] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  
  const [form, setForm] = useState({
    client_id: '',
    client_secret: '',
  });

  // Get locale for date formatting
  const getLocale = () => {
    switch (i18n.language) {
      case 'nl': return 'nl-BE';
      case 'fr': return 'fr-BE';
      case 'en': return 'en-GB';
      default: return 'nl-BE';
    }
  };

  // Load existing production credentials on mount
  useEffect(() => {
    async function loadExistingCredentials() {
      try {
        const { data, error } = await supabase
          .from('company_api_credentials')
          .select('client_id, test_phase_completed_at')
          .eq('company_id', companyId)
          .eq('provider', 'chiron')
          .eq('environment', 'production')
          .eq('is_active', true)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (error) {
          console.error('Error loading credentials:', error);
        } else if (data?.client_id) {
          setSavedCredentials({
            clientId: data.client_id,
            completedAt: data.test_phase_completed_at,
          });
        }
      } catch (err) {
        console.error('Error loading credentials:', err);
      } finally {
        setIsLoadingExisting(false);
      }
    }

    loadExistingCredentials();
  }, [companyId]);

  const testAndSaveConnection = async () => {
    if (!form.client_id || !form.client_secret) {
      toast.error(t('manager.production.errors.fillBoth'));
      return;
    }

    setTestingConnection(true);
    setConnectionStatus(null);

    try {
      // Step 1: Validate against PRODUCTION environment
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
        // Step 2: Auto-save credentials after successful validation
        const { data: saveResult, error: saveError } = await supabase.functions.invoke('encrypt-credentials', {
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

        if (saveError) throw saveError;

        if (!saveResult.success) {
          throw new Error(saveResult.error || 'Failed to save credentials');
        }

        setConnectionStatus('success');
        setSavedCredentials({ 
          clientId: form.client_id,
          completedAt: new Date().toISOString(),
        });
        setIsEditing(false);
        setForm({ client_id: '', client_secret: '' });
        toast.success(t('manager.production.toasts.credentialsSavedAndValidated', 'Credentials gevalideerd en opgeslagen!'));
        
        // Notify parent that production is activated
        onProductionActivated();
      } else {
        setConnectionStatus('error');
        toast.error(data.error || t('manager.production.toasts.credentialsInvalid'));
      }
    } catch (error) {
      console.error('Test/save error:', error);
      setConnectionStatus('error');
      toast.error(t('manager.production.errors.testConnection'));
    } finally {
      setTestingConnection(false);
    }
  };

  // Loading state
  if (isLoadingExisting) {
    return (
      <Card className="border-amber-200 bg-amber-50/50 dark:border-amber-900 dark:bg-amber-950/20">
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  // Show saved state if credentials were validated and saved (and not editing)
  if (savedCredentials && !isEditing) {
    return (
      <Card className="border-green-200 bg-green-50/50 dark:border-green-900 dark:bg-green-950/20">
        <CardHeader>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-green-600" />
            <CardTitle className="text-lg">{t('manager.production.titleActive', 'Productie Actief')}</CardTitle>
          </div>
          <CardDescription>
            {t('manager.production.descriptionActive', 'Uw productie-credentials zijn gevalideerd en opgeslagen.')}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert className="border-green-300 bg-green-100/50 dark:border-green-800 dark:bg-green-900/20">
            <CheckCircle2 className="h-4 w-4 text-green-600" />
            <AlertDescription className="text-green-800 dark:text-green-200">
              <div className="space-y-1">
                <p><strong>Client ID:</strong> {savedCredentials.clientId}</p>
                <p><strong>Client Secret:</strong> ••••••••••••</p>
                <p><strong>{t('manager.production.environment', 'Omgeving')}:</strong> Productie (mow.api.vlaanderen.be)</p>
                {savedCredentials.completedAt && (
                  <p><strong>{t('manager.production.activatedOn', 'Geactiveerd op')}:</strong> {new Date(savedCredentials.completedAt).toLocaleDateString(getLocale())}</p>
                )}
              </div>
            </AlertDescription>
          </Alert>

          <Button
            variant="outline"
            className="gap-2"
            onClick={() => {
              setIsEditing(true);
              setConnectionStatus(null);
            }}
          >
            <Pencil className="h-4 w-4" />
            {t('manager.production.changeCredentials', 'Credentials Wijzigen')}
          </Button>
        </CardContent>
      </Card>
    );
  }

  // Show input form for new credentials or when editing
  return (
    <Card className="border-amber-200 bg-amber-50/50 dark:border-amber-900 dark:bg-amber-950/20">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Rocket className="h-5 w-5 text-amber-600" />
          <CardTitle className="text-lg">
            {isEditing 
              ? t('manager.production.titleEdit', 'Credentials Wijzigen')
              : t('manager.production.title')
            }
          </CardTitle>
        </div>
        <CardDescription>
          {isEditing
            ? t('manager.production.descriptionEdit', 'Voer nieuwe productie-credentials in.')
            : t('manager.production.description')
          }
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Alert className="border-amber-300 bg-amber-100/50 dark:border-amber-800 dark:bg-amber-900/20">
          <AlertTriangle className="h-4 w-4 text-amber-600" />
          <AlertDescription className="text-amber-800 dark:text-amber-200">
            <strong>{t('manager.production.warning.title')}</strong> {t('manager.production.warning.message')}
          </AlertDescription>
        </Alert>

        <Button
          variant="outline"
          className="gap-2 w-full justify-start"
          onClick={() => window.open('https://chiron.vlaanderen.be', '_blank')}
        >
          <ExternalLink className="h-4 w-4" />
          {t('manager.production.openPlatform')}
        </Button>

        <div className="grid gap-4 pt-2">
          <div className="grid gap-2">
            <Label htmlFor="prod-client-id">{t('manager.production.clientId')}</Label>
            <Input
              id="prod-client-id"
              value={form.client_id}
              onChange={(e) => {
                setForm({ ...form, client_id: e.target.value });
                setConnectionStatus(null);
              }}
              placeholder={t('manager.production.clientIdPlaceholder')}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="prod-client-secret">{t('manager.production.clientSecret')}</Label>
            <div className="relative">
              <Input
                id="prod-client-secret"
                type={showSecret ? 'text' : 'password'}
                value={form.client_secret}
                onChange={(e) => {
                  setForm({ ...form, client_secret: e.target.value });
                  setConnectionStatus(null);
                }}
                placeholder={t('manager.production.clientSecretPlaceholder')}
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

        {connectionStatus === 'error' && (
          <Alert className="border-destructive bg-destructive/10">
            <XCircle className="h-4 w-4 text-destructive" />
            <AlertDescription className="text-destructive">
              {t('manager.production.invalidCredentials')}
            </AlertDescription>
          </Alert>
        )}

        <div className="flex gap-2 pt-2">
          {isEditing && (
            <Button
              variant="outline"
              onClick={() => {
                setIsEditing(false);
                setForm({ client_id: '', client_secret: '' });
                setConnectionStatus(null);
              }}
            >
              {t('common.cancel', 'Annuleren')}
            </Button>
          )}
          <Button
            onClick={testAndSaveConnection}
            disabled={testingConnection || !form.client_id || !form.client_secret}
            className="gap-2"
          >
            {testingConnection ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {t('manager.production.validatingAndSaving', 'Valideren & opslaan...')}
              </>
            ) : (
              <>
                <Rocket className="h-4 w-4" />
                {t('manager.production.validateAndActivate', 'Valideer & Activeer')}
              </>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
