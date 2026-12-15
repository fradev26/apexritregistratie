import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Plug, Eye, EyeOff, CheckCircle2, XCircle, Loader2, ExternalLink, FileText, FileSpreadsheet, LifeBuoy, Clock, X, RotateCcw } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { OnboardingStepCard } from '../OnboardingStepCard';
import { ChironTestPhase } from './api/ChironTestPhase';
import { ApiWizardStepper, WizardStep } from './api/ApiWizardStepper';
import { downloadVervoersbewijs, downloadRittenstaat, getDienstnummer, getMissingDocumentFields, type CompanyDocumentInfo, type RideForDocument } from '@/lib/rideDocuments';
import { loadCompanyDocumentInfo, mapArchivedTestRides } from '@/lib/documentData';
import { RequestApiHelpDialog } from '../dialogs/RequestApiHelpDialog';
import { DocumentFieldsDialog } from '../dialogs/DocumentFieldsDialog';
import { useApiSetupRequest } from '@/hooks/useApiSetupRequest';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
interface ApiTabProps {
  companyId: string;
  onStepComplete?: () => void;
  onNextStep?: () => void;
  showOnboardingCard?: boolean;
  step?: { id: number; key: string; title: string; description: string; tab: string; isComplete: boolean; };
  isAdminPreview?: boolean;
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
  test_phase_completed_at: string | null;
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
    test_phase_completed_at: null,
  },
];

type ConfigPhase = 'credentials' | 'testing' | 'production';

export function ApiTab({ companyId, onStepComplete, onNextStep, showOnboardingCard, step, isAdminPreview = false }: ApiTabProps) {
  const { t } = useTranslation();
  const isDevMode = companyId === 'DEV_MODE';
  const [credentials, setCredentials] = useState<ApiCredential[]>(isDevMode ? MOCK_CREDENTIALS : []);
  const [companyInfo, setCompanyInfo] = useState<CompanyDocumentInfo | null>(null);
  const [askComplaintForApplication, setAskComplaintForApplication] = useState(false);
  const [isLoading, setIsLoading] = useState(!isDevMode);
  const [showSecret, setShowSecret] = useState(false);
  const [testingConnection, setTestingConnection] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'success' | 'error' | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [credentialsVersion, setCredentialsVersion] = useState(0);
  const [activeStep, setActiveStep] = useState<WizardStep | null>(null);
  const [helpDialogOpen, setHelpDialogOpen] = useState(false);
  const { activeRequest: helpRequest, refresh: refreshHelp, cancel: cancelHelp } = useApiSetupRequest(isDevMode ? undefined : companyId);
  // Form state for Chiron
  const [chironForm, setChironForm] = useState({
    client_id: '',
    client_secret: '',
  });

  // Real ride data for documents
  const [latestRide, setLatestRide] = useState<RideForDocument | null>(null);
  const [recentRides, setRecentRides] = useState<RideForDocument[]>([]);

  // Determine current phase — prefer production credential if both exist
  const activeChironCreds = credentials.filter(c => c.provider === 'chiron' && c.is_active);
  const chironCredential =
    activeChironCreds.find(c => c.environment === 'production') ??
    activeChironCreds.find(c => c.environment === 'test') ??
    credentials.find(c => c.provider === 'chiron');
  
  const getCurrentPhase = (): ConfigPhase => {
    if (!chironCredential?.is_active) return 'credentials';
    if (chironCredential.test_phase_completed_at) return 'production';
    return 'testing';
  };

  const currentPhase = getCurrentPhase();
  
  // Allow editing credentials until test phase is complete (20 successful messages).
  // In admin onboarding preview, admins must be able to complete this step for the customer.
  const canEditCredentials = currentPhase === 'credentials' || currentPhase === 'testing';

  useEffect(() => {
    if (!isDevMode) {
      fetchCredentials();
      // Fetch company info for document generation
      const fetchCompany = async () => {
        const data = await loadCompanyDocumentInfo(companyId);
        if (data) setCompanyInfo(data);
      };
      fetchCompany();
    } else {
      setCompanyInfo({ name: 'Demo Taxi Co', kbo_number: '0123456789', btw_number: 'BE0123456789', contact_email: 'info@demo.taxi', contact_phone: '+32 123 456 789', address_line1: 'Voorbeeldstraat 1', postal_code: '1000', city: 'Brussel', exploitatievergunning_nummer: 'DEV-001', vat_rate_passenger: 6, complaint_authority: 'Demo klachtenloket', complaint_phone: '+32 2 000 00 00' });
    }
  }, [companyId, isDevMode]);

  useEffect(() => {
    // Populate form with existing credentials
    const chiron = credentials.find(c => c.provider === 'chiron');
    if (chiron) {
      setChironForm({
        client_id: chiron.client_id || '',
        client_secret: chiron.client_secret || '',
      });
    }
  }, [credentials]);

  // Fetch test ride data for permit-application document generation.
  // Source is the immutable `chiron_test_ride_archive` snapshot so the
  // documents stay generatable even after a future test-phase reset.
  useEffect(() => {
    if (isDevMode) {
      setLatestRide(null);
      setRecentRides([]);
      return;
    }

    const fetchRideData = async () => {
      const { data: archive } = await supabase
        .from('chiron_test_ride_archive')
        .select('*')
        .eq('company_id', companyId)
        .order('vertrek_sent_at', { ascending: true });

      if (!archive || archive.length === 0) {
        setLatestRide(null);
        setRecentRides([]);
        return;
      }

      const mapped = await mapArchivedTestRides(archive as any, companyId);

      setLatestRide(mapped[mapped.length - 1]);
      setRecentRides(mapped);
    };
    fetchRideData();
  }, [companyId, isDevMode, credentials]);


  const fetchCredentials = async () => {
    const { data, error } = await supabase
      .from('company_api_credentials')
      .select('*')
      .eq('company_id', companyId)
      .eq('provider', 'chiron');

    if (error) {
      toast.error(t('manager.api.errors.loadCredentials'));
    } else {
      setCredentials((data as ApiCredential[]) || []);
    }
    setIsLoading(false);
  };

  const saveCredential = async () => {
    if (isDevMode) {
      toast.success(t('manager.api.toasts.savedDevMode'));
      return;
    }

    setIsSaving(true);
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
          environment: 'test', // Always start in test environment
          isActive: true,
        },
      });

      if (error) throw error;

      if (!result.success) {
        throw new Error(result.error || 'Failed to save credentials');
      }

      toast.success(t('manager.api.toasts.savedStartTest'));
      await fetchCredentials();
      setCredentialsVersion(v => v + 1);
      setActiveStep('testing');

      // Note: documents for the permit application are generated from the
      // Chiron test rides (10 completed test rides during the test phase).
      // No need to generate sample rides here.

    } catch (error) {
      console.error('Save error:', error);
      toast.error(t('manager.api.errors.saveCredentials'));
    } finally {
      setIsSaving(false);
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
      toast.success(t('manager.api.toasts.connectionSuccessDevMode'));
      return;
    }

    try {
      const { data, error } = await supabase.functions.invoke('validate-api-credentials', {
        body: { provider: 'chiron', companyId },
      });

      if (error) throw error;

      if (data.success) {
        setConnectionStatus('success');
        toast.success(t('manager.api.toasts.connectionSuccess'));
      } else {
        setConnectionStatus('error');
        toast.error(data.error || t('manager.api.toasts.connectionFailed'));
      }
    } catch (error) {
      console.error('Test error:', error);
      setConnectionStatus('error');
      toast.error(t('manager.api.errors.testConnection'));
    } finally {
      setTestingConnection(false);
    }
  };

  const handleProductionActivated = () => {
    fetchCredentials();
    onStepComplete?.();
  };

  const [isResettingPhase, setIsResettingPhase] = useState(false);
  const handleResetTestPhase = async () => {
    if (isDevMode) {
      toast.success('Testfase gereset (dev mode)');
      return;
    }
    setIsResettingPhase(true);
    try {
      const { error: resetError } = await supabase.rpc('reset_chiron_test_phase', { _company_id: companyId });
      if (resetError) throw resetError;

      toast.success(t('manager.testPhase.reset') + ' ✓');
      await fetchCredentials();
      setCredentialsVersion(v => v + 1);
      setActiveStep('testing');
    } catch (err) {
      console.error('Reset test phase error:', err);
      toast.error('Kon testfase niet resetten');
    } finally {
      setIsResettingPhase(false);
    }
  };

  // Nieuwe testritten voor de vergunningsdocumenten, ZONDER de testfase te resetten:
  // chiron-test-batch gebruikt enkel de testsleutel en vervangt het archief pas bij 10/10 geslaagd.
  const [isRegenerating, setIsRegenerating] = useState(false);

  // Vervoersbewijs voor de vergunningsaanvraag: met klachtvermelding, zonder vergunningsnummer/km-stand.
  const downloadApplicationVervoersbewijs = (info: CompanyDocumentInfo) => {
    if (!latestRide) return;
    const missing = getMissingDocumentFields(info, 'vervoersbewijs', 'application');
    const blocking = missing.filter((field) => field !== 'klachteninstantie');
    if (blocking.length) { toast.error(`Vul eerst aan bij Bedrijf-instellingen: ${blocking.join(', ')}`); return; }
    if (missing.includes('klachteninstantie')) { setAskComplaintForApplication(true); return; }
    downloadVervoersbewijs(info, latestRide, { mode: 'application' });
    toast.success('Vervoersbewijs gedownload');
  };
  const handleRegenerateTestRides = async () => {
    setIsRegenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke('chiron-test-batch', { body: { companyId } });
      if (error) throw error;
      if (!data?.success) {
        toast.error(data?.error || `${data?.successfulRides ?? 0}/10 testritten geslaagd. De vorige documenten blijven beschikbaar.`);
        return;
      }
      toast.success('Nieuwe testritten klaar. U kunt de documenten nu downloaden.');
      await fetchCredentials(); // nieuwe credentials-array → testritten worden opnieuw geladen
    } catch (err) {
      console.error('Regenerate test rides error:', err);
      toast.error('Kon geen nieuwe testritten maken.');
    } finally {
      setIsRegenerating(false);
    }
  };

  if (isLoading) {
    return <div className="text-center py-8">{t('common.loading')}</div>;
  }

  const isCredentialsSaved = !!chironCredential?.is_active;
  const isTestPhaseComplete = !!chironCredential?.test_phase_completed_at;
  const canRegenerateTestRides = !isDevMode && isTestPhaseComplete && credentials.some(c => c.provider === 'chiron' && c.environment === 'test');
  const hasProductionCredentials = isTestPhaseComplete && chironCredential?.environment === 'production';

  // Compute completed steps for stepper
  const completedSteps: WizardStep[] = [];
  if (isCredentialsSaved) completedSteps.push('credentials');
  if (isTestPhaseComplete) completedSteps.push('testing');
  if (hasProductionCredentials) completedSteps.push('production');

  // The displayed step defaults to the current phase
  const displayedStep: WizardStep = activeStep ?? currentPhase;

  return (
    <div className="space-y-6">
      {/* Onboarding Step Card - API */}
      {showOnboardingCard && step && !step.isComplete && (
        <OnboardingStepCard
          stepNumber={step.id}
          totalSteps={4}
          title={step.title}
          description={step.description}
          checklist={[
            { label: t('manager.api.checklist.credentialsSaved'), isComplete: isCredentialsSaved },
            { label: t('manager.api.checklist.testPhaseComplete'), isComplete: isTestPhaseComplete },
            { label: t('manager.api.checklist.productionCredentials'), isComplete: hasProductionCredentials },
          ]}
          isComplete={hasProductionCredentials}
          tip={t('manager.api.tip')}
          onNextStep={onNextStep}
          nextStepLabel={t('manager.api.nextStep')}
        />
      )}

      {/* Wizard Stepper */}
      <Card>
        <CardContent className="pt-6 pb-4">
          <ApiWizardStepper
            currentPhase={currentPhase}
            completedSteps={completedSteps}
            activeStep={displayedStep}
            onStepClick={(step) => setActiveStep(step)}
          />
        </CardContent>
      </Card>

      {/* Always-visible test phase status + reset (also for admin preview) */}
      {isTestPhaseComplete && (
        <Card className="border-green-200 bg-green-50/50 dark:border-green-900 dark:bg-green-950/20">
          <CardContent className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-5 w-5 text-green-600 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-medium">{t('manager.testPhase.step2Completed')}</p>
                <p className="text-xs text-muted-foreground">
                  {t('manager.testPhase.allMessagesSuccess')}
                </p>
              </div>
            </div>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" size="sm" className="gap-2 shrink-0" disabled={isResettingPhase}>
                  {isResettingPhase ? <Loader2 className="h-3 w-3 animate-spin" /> : <RotateCcw className="h-3 w-3" />}
                  {t('manager.testPhase.resetTestPhase', { defaultValue: t('manager.testPhase.reset') })}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{t('manager.testPhase.resetTitle')}</AlertDialogTitle>
                  <AlertDialogDescription>{t('manager.testPhase.resetDescription')}</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
                  <AlertDialogAction onClick={handleResetTestPhase}>{t('manager.testPhase.reset')}</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </CardContent>
        </Card>
      )}



      {/* Step 1: Credentials Input */}
      {displayedStep === 'credentials' && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Plug className="h-5 w-5" />
                  {t('manager.api.step1Title')}
                  {isCredentialsSaved && (
                    <Badge className="bg-green-500/20 text-green-500">
                      <CheckCircle2 className="h-3 w-3 mr-1" />
                      {t('manager.api.saved')}
                    </Badge>
                  )}
                </CardTitle>
                <CardDescription>
                  {t('manager.api.step1Description')}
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
            <Button
              variant="outline"
              className="gap-2 w-full justify-start border-blue-200 bg-blue-50/50 hover:bg-blue-100/50 text-blue-700 dark:border-blue-900 dark:bg-blue-950/20 dark:text-blue-300 dark:hover:bg-blue-900/30"
              onClick={() => window.open('https://chiron-acc.vlaanderen.be', '_blank')}
            >
              <ExternalLink className="h-4 w-4" />
              {t('manager.api.openTestPlatform')}
            </Button>

            <div className="grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="chiron-client-id">{t('manager.api.clientId')}</Label>
                <Input
                  id="chiron-client-id"
                  value={chironForm.client_id}
                  onChange={(e) => setChironForm({ ...chironForm, client_id: e.target.value })}
                  placeholder={t('manager.api.clientIdPlaceholder')}
                  disabled={!canEditCredentials}
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="chiron-client-secret">{t('manager.api.clientSecret')}</Label>
                <div className="relative">
                  <Input
                    id="chiron-client-secret"
                    type={showSecret ? 'text' : 'password'}
                    value={chironForm.client_secret}
                    onChange={(e) => setChironForm({ ...chironForm, client_secret: e.target.value })}
                    placeholder={t('manager.api.clientSecretPlaceholder')}
                    disabled={!canEditCredentials}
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

            {canEditCredentials && (
              <div className="flex gap-2 pt-4">
                <Button
                  variant="outline"
                  onClick={testConnection}
                  disabled={testingConnection || !chironForm.client_id || !chironForm.client_secret}
                >
                  {testingConnection ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      {t('manager.api.testing')}
                    </>
                  ) : (
                    t('manager.api.testConnection')
                  )}
                </Button>
                <Button
                  onClick={saveCredential}
                  disabled={!chironForm.client_id || !chironForm.client_secret || isSaving}
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      {t('common.saving')}
                    </>
                  ) : currentPhase === 'testing' ? (
                    t('manager.api.updateCredentials')
                  ) : (
                    t('manager.api.saveAndStartTest')
                  )}
                </Button>
              </div>
            )}

            {currentPhase === 'production' && (
              <p className="text-sm text-muted-foreground">
                {t('manager.api.testPhaseCompletedLocked')}
              </p>
            )}

            {/* Hulp aanvragen — escape hatch */}
            {!isAdminPreview && !isDevMode && currentPhase === 'credentials' && (
              <div className="mt-6 rounded-lg border border-dashed border-border bg-muted/40 p-4">
                {helpRequest ? (
                  <Alert>
                    <Clock className="h-4 w-4" />
                    <AlertTitle>Hulp aangevraagd</AlertTitle>
                    <AlertDescription className="space-y-2">
                      <p>
                        Wij hebben uw aanvraag van{' '}
                        {new Date(helpRequest.created_at).toLocaleDateString('nl-BE')} ontvangen
                        {helpRequest.status === 'in_progress' ? ' en zijn ermee aan de slag.' : ' en nemen contact op.'}
                      </p>
                      {helpRequest.status === 'pending' && (
                        <Button size="sm" variant="ghost" onClick={cancelHelp} className="gap-1">
                          <X className="h-3 w-3" /> Aanvraag annuleren
                        </Button>
                      )}
                    </AlertDescription>
                  </Alert>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <LifeBuoy className="h-5 w-5 text-primary mt-0.5 shrink-0" />
                      <div>
                        <p className="font-medium text-sm">Loopt het vast? Laat ons het voor u doen.</p>
                        <p className="text-xs text-muted-foreground">
                          Wij koppelen Chiron voor u — gratis ondersteuning binnen 1 werkdag.
                        </p>
                      </div>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => setHelpDialogOpen(true)} className="gap-2 shrink-0">
                      <LifeBuoy className="h-4 w-4" />
                      Hulp aanvragen
                    </Button>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {companyInfo && askComplaintForApplication && (
        <DocumentFieldsDialog
          open
          onOpenChange={(open) => { if (!open) setAskComplaintForApplication(false); }}
          companyId={companyId}
          company={companyInfo}
          fields={['klachteninstantie']}
          documentLabel="het vervoersbewijs"
          onSaved={(patch) => {
            const updated = { ...companyInfo, ...patch };
            setCompanyInfo(updated);
            setAskComplaintForApplication(false);
            downloadApplicationVervoersbewijs(updated);
          }}
        />
      )}
      <RequestApiHelpDialog
        open={helpDialogOpen}
        onOpenChange={setHelpDialogOpen}
        onSubmitted={refreshHelp}
        defaultPhone={companyInfo?.contact_phone}
      />

      {/* Step 2: Test Phase & Step 3: Production */}
      {displayedStep === 'testing' || displayedStep === 'production' ? (
        isCredentialsSaved ? (
          <ChironTestPhase
            companyId={companyId}
            onProductionActivated={handleProductionActivated}
            credentialsVersion={credentialsVersion}
          />
        ) : (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground">
              <p>{t('manager.api.wizard.completeStep1First', 'Voltooi eerst Stap 1 om verder te gaan.')}</p>
            </CardContent>
          </Card>
        )
      ) : null}

      {/* Document Downloads - visible zodra credentials opgeslagen zijn; knoppen worden actief na geslaagde testbatch */}
      {isCredentialsSaved && companyInfo && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Documenten voor vergunningsaanvraag
            </CardTitle>
            <CardDescription>
              {recentRides.length > 0
                ? 'Download de documenten op basis van uw voltooide testritten. Dien deze in bij MOW Vlaanderen voor uw Chiron-vergunning.'
                : 'Voltooi eerst de testfase (10 geslaagde ritten) — daarna kunt u hier het Vervoersbewijs en de Rittenstaat downloaden om uw vergunningsaanvraag bij MOW Vlaanderen in te dienen.'}
            </CardDescription>
          </CardHeader>

          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2">
              <Button
                variant="outline"
                className="justify-start gap-2 h-auto py-3"
                disabled={!latestRide || isRegenerating}
                onClick={() => downloadApplicationVervoersbewijs(companyInfo)}
              >
                <FileText className="h-5 w-5 text-primary" />
                <div className="text-left">
                  <div className="font-medium">Vervoersbewijs</div>
                  <div className="text-xs text-muted-foreground">
                    {latestRide ? `Laatste rit: ${latestRide.ritnummer}` : 'Geen ritten beschikbaar'}
                  </div>
                </div>
              </Button>
              <Button
                variant="outline"
                className="justify-start gap-2 h-auto py-3"
                disabled={recentRides.length === 0 || isRegenerating}
                onClick={() => {
                  if (recentRides.length === 0) return;
                  const missing = getMissingDocumentFields(companyInfo, 'rittenstaat', 'application');
                  if (missing.length) { toast.error(`Vul eerst aan bij Bedrijf-instellingen: ${missing.join(', ')}`); return; }
                  const dienstnummer = getDienstnummer(recentRides[0]);
                  downloadRittenstaat(companyInfo, recentRides, dienstnummer, { mode: 'application' });
                  toast.success('Rittenstaat gedownload');
                }}
              >
                <FileSpreadsheet className="h-5 w-5 text-primary" />
                <div className="text-left">
                  <div className="font-medium">Rittenstaat</div>
                  <div className="text-xs text-muted-foreground">
                    {recentRides.length > 0 ? `${recentRides.length} recente ritten` : 'Geen ritten beschikbaar'}
                  </div>
                </div>
              </Button>
            </div>
            {canRegenerateTestRides && (
              <div className="mt-4 space-y-2">
                <Button variant="secondary" className="gap-2" onClick={handleRegenerateTestRides} disabled={isRegenerating}>
                  {isRegenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
                  Nieuwe testritten genereren
                </Button>
                <p className="text-xs text-muted-foreground">
                  Bijvoorbeeld na het vervangen van een voertuig. Verstuurt 10 ritten naar de Chiron-testomgeving; uw actieve koppeling blijft gewoon werken.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
