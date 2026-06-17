import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { ActivationConfirmDialog } from './ActivationConfirmDialog';
import {
  Loader2,
  Eye,
  EyeOff,
  CheckCircle2,
  XCircle,
  Rocket,
  ExternalLink,
  AlertTriangle,
  Pencil,
  KeyRound,
} from 'lucide-react';

interface ProductionCredentialsFormProps {
  companyId: string;
  onProductionActivated: () => void;
}

interface SavedCredentials {
  clientId: string;
  completedAt: string | null;
  authMethod: 'client_credentials' | 'jwt_assertion';
}

type AuthMethod = 'client_credentials' | 'jwt_assertion';

export function ProductionCredentialsForm({
  companyId,
  onProductionActivated,
}: ProductionCredentialsFormProps) {
  const { t, i18n } = useTranslation();
  const [showSecret, setShowSecret] = useState(false);
  const [testingConnection, setTestingConnection] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'success' | 'error' | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [savedCredentials, setSavedCredentials] = useState<SavedCredentials | null>(null);
  const [isLoadingExisting, setIsLoadingExisting] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [authMethod, setAuthMethod] = useState<AuthMethod>('client_credentials');
  const [confirmOpen, setConfirmOpen] = useState(false);

  const [form, setForm] = useState({
    client_id: '',
    client_secret: '',
    jwt_kid: '',
    jwt_private_key: '',
  });

  const getLocale = () => {
    switch (i18n.language) {
      case 'nl': return 'nl-BE';
      case 'fr': return 'fr-BE';
      case 'en': return 'en-GB';
      default: return 'nl-BE';
    }
  };

  useEffect(() => {
    async function loadExistingCredentials() {
      try {
        const { data, error } = await supabase
          .from('company_api_credentials')
          .select('client_id, test_phase_completed_at, auth_method')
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
            authMethod: (data.auth_method as AuthMethod) ?? 'client_credentials',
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

  const validateForm = (): string | null => {
    if (!form.client_id.trim()) return 'Client ID is verplicht';
    if (authMethod === 'client_credentials' && !form.client_secret.trim()) {
      return 'Client Secret is verplicht';
    }
    if (authMethod === 'jwt_assertion') {
      if (!form.jwt_kid.trim()) return 'JWT Key ID (kid) is verplicht';
      if (!form.jwt_private_key.trim()) return 'JWT Private Key (PEM) is verplicht';
      if (!/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(form.jwt_private_key)) {
        return 'Private key moet een geldig PEM-formaat zijn (BEGIN/END PRIVATE KEY)';
      }
    }
    return null;
  };

  /** Sprint 3.6 — eerste activatie vereist expliciete bevestiging (billing-moment). */
  const handleSubmit = () => {
    const validationError = validateForm();
    if (validationError) {
      toast.error(validationError);
      return;
    }
    // Bestaande prod-creds wijzigen = geen nieuwe activatie → sla bevestiging over.
    if (savedCredentials) {
      void testAndSaveConnection();
      return;
    }
    setConfirmOpen(true);
  };

  const testAndSaveConnection = async () => {
    setConfirmOpen(false);
    setTestingConnection(true);
    setConnectionStatus(null);
    setErrorMessage(null);

    try {
      const validateBody: Record<string, unknown> = {
        provider: 'chiron',
        companyId,
        environment: 'production',
        clientId: form.client_id,
        authMethod,
      };
      if (authMethod === 'client_credentials') {
        validateBody.clientSecret = form.client_secret;
      } else {
        validateBody.jwtKid = form.jwt_kid;
        validateBody.jwtPrivateKey = form.jwt_private_key;
      }

      const { data, error } = await supabase.functions.invoke('validate-api-credentials', {
        body: validateBody,
      });

      if (error) throw error;

      if (data.success) {
        const saveBody: Record<string, unknown> = {
          companyId,
          provider: 'chiron',
          displayName: null,
          clientId: form.client_id,
          clientSecret: authMethod === 'client_credentials' ? form.client_secret : null,
          apiKey: null,
          webhookUrl: null,
          environment: 'production',
          isActive: true,
          authMethod,
          testPhaseCompletedAt: new Date().toISOString(),
        };
        if (authMethod === 'jwt_assertion') {
          saveBody.jwtKid = form.jwt_kid;
          saveBody.jwtPrivateKey = form.jwt_private_key;
        }

        const { data: saveResult, error: saveError } = await supabase.functions.invoke('encrypt-credentials', {
          body: saveBody,
        });

        if (saveError) throw saveError;
        if (!saveResult.success) throw new Error(saveResult.error || 'Failed to save credentials');

        setConnectionStatus('success');
        setSavedCredentials({
          clientId: form.client_id,
          completedAt: new Date().toISOString(),
          authMethod,
        });
        setIsEditing(false);
        setForm({ client_id: '', client_secret: '', jwt_kid: '', jwt_private_key: '' });
        toast.success(t('manager.production.toasts.credentialsSavedAndValidated', 'Credentials gevalideerd en opgeslagen!'));

        onProductionActivated();
      } else {
        setConnectionStatus('error');
        setErrorMessage(data.error || null);
        toast.error(data.error || t('manager.production.toasts.credentialsInvalid'));
      }
    } catch (error) {
      console.error('Test/save error:', error);
      setConnectionStatus('error');
      const msg = error instanceof Error ? error.message : null;
      setErrorMessage(msg);
      toast.error(msg || t('manager.production.errors.testConnection'));
    } finally {
      setTestingConnection(false);
    }
  };

  if (isLoadingExisting) {
    return (
      <Card className="border-amber-200 bg-amber-50/50 dark:border-amber-900 dark:bg-amber-950/20">
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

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
                <p><strong>Auth-methode:</strong> {savedCredentials.authMethod === 'jwt_assertion' ? 'JWT Assertion (RS256)' : 'Client Credentials'}</p>
                {savedCredentials.authMethod === 'client_credentials' && (
                  <p><strong>Client Secret:</strong> ••••••••••••</p>
                )}
                {savedCredentials.authMethod === 'jwt_assertion' && (
                  <p><strong>Private Key:</strong> ••• PEM (versleuteld) •••</p>
                )}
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
              setAuthMethod(savedCredentials.authMethod);
            }}
          >
            <Pencil className="h-4 w-4" />
            {t('manager.production.changeCredentials', 'Credentials Wijzigen')}
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-amber-200 bg-amber-50/50 dark:border-amber-900 dark:bg-amber-950/20">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Rocket className="h-5 w-5 text-amber-600" />
          <CardTitle className="text-lg">
            {isEditing
              ? t('manager.production.titleEdit', 'Credentials Wijzigen')
              : t('manager.production.title')}
          </CardTitle>
        </div>
        <CardDescription>
          {isEditing
            ? t('manager.production.descriptionEdit', 'Voer nieuwe productie-credentials in.')
            : t('manager.production.description')}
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

        <Tabs value={authMethod} onValueChange={(v) => { setAuthMethod(v as AuthMethod); setConnectionStatus(null); }}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="client_credentials">Client Credentials</TabsTrigger>
            <TabsTrigger value="jwt_assertion" className="gap-1">
              <KeyRound className="h-3 w-3" /> JWT (RS256)
            </TabsTrigger>
          </TabsList>

          <TabsContent value="client_credentials" className="space-y-4 pt-4">
            <div className="grid gap-2">
              <Label htmlFor="prod-client-id">{t('manager.production.clientId')}</Label>
              <Input
                id="prod-client-id"
                value={form.client_id}
                onChange={(e) => { setForm({ ...form, client_id: e.target.value }); setConnectionStatus(null); }}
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
                  onChange={(e) => { setForm({ ...form, client_secret: e.target.value }); setConnectionStatus(null); }}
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
          </TabsContent>

          <TabsContent value="jwt_assertion" className="space-y-4 pt-4">
            <Alert className="border-blue-200 bg-blue-50/50 dark:border-blue-900 dark:bg-blue-950/20">
              <KeyRound className="h-4 w-4 text-blue-600" />
              <AlertDescription className="text-blue-800 dark:text-blue-200 text-xs">
                Gebruik deze methode als Chiron u een JWKS-publieke sleutel registratie heeft gegeven.
                Plak hieronder uw RS256 private key (PEM-formaat) en de bijbehorende key-ID (kid).
              </AlertDescription>
            </Alert>

            <div className="grid gap-2">
              <Label htmlFor="prod-client-id-jwt">Client ID</Label>
              <Input
                id="prod-client-id-jwt"
                value={form.client_id}
                onChange={(e) => { setForm({ ...form, client_id: e.target.value }); setConnectionStatus(null); }}
                placeholder="bv. chiron-prod-mybedrijf"
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="prod-jwt-kid">Key ID (kid)</Label>
              <Input
                id="prod-jwt-kid"
                value={form.jwt_kid}
                onChange={(e) => { setForm({ ...form, jwt_kid: e.target.value }); setConnectionStatus(null); }}
                placeholder="bv. mybedrijf-2026-01"
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="prod-jwt-pem">Private Key (PEM)</Label>
              <Textarea
                id="prod-jwt-pem"
                value={form.jwt_private_key}
                onChange={(e) => { setForm({ ...form, jwt_private_key: e.target.value }); setConnectionStatus(null); }}
                placeholder={'-----BEGIN PRIVATE KEY-----\nMIIEv...\n-----END PRIVATE KEY-----'}
                className="font-mono text-xs min-h-[160px]"
              />
              <p className="text-xs text-muted-foreground">
                Wordt versleuteld opgeslagen. RS256 / PKCS#8 PEM-formaat vereist.
              </p>
            </div>
          </TabsContent>
        </Tabs>

        {connectionStatus === 'error' && (
          <Alert className="border-destructive bg-destructive/10">
            <XCircle className="h-4 w-4 text-destructive" />
            <AlertDescription className="text-destructive">
              {errorMessage || t('manager.production.invalidCredentials')}
            </AlertDescription>
          </Alert>
        )}

        <div className="flex gap-2 pt-2">
          {isEditing && (
            <Button
              variant="outline"
              onClick={() => {
                setIsEditing(false);
                setForm({ client_id: '', client_secret: '', jwt_kid: '', jwt_private_key: '' });
                setConnectionStatus(null);
              }}
            >
              {t('common.cancel', 'Annuleren')}
            </Button>
          )}
          <Button
            onClick={handleSubmit}
            disabled={testingConnection}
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
                {savedCredentials
                  ? t('manager.production.validateAndSave', 'Valideer & opslaan')
                  : t('manager.production.reviewAndActivate', 'Bekijk activatie & start abonnement')}
              </>
            )}
          </Button>
        </div>

        <ActivationConfirmDialog
          open={confirmOpen}
          companyId={companyId}
          onConfirm={() => void testAndSaveConnection()}
          onCancel={() => setConfirmOpen(false)}
        />
      </CardContent>
    </Card>
  );
}
