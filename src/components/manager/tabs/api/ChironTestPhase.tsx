import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { TestRideProgress } from './TestRideProgress';
import { TestDataPreview } from './TestDataPreview';
import { ProductionCredentialsForm } from './ProductionCredentialsForm';
import { PermitSubmissionGate } from './PermitSubmissionGate';
import { useChironTestPhase } from '@/hooks/useChironTestPhase';

import { Loader2, Play, CheckCircle2, RotateCcw, AlertCircle, Rocket, ChevronDown, ChevronUp, FlaskConical } from 'lucide-react';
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
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { supabase } from '@/integrations/supabase/client';

interface ChironTestPhaseProps {
  companyId: string;
  onProductionActivated?: () => void;
  credentialsVersion?: number;
}

export function ChironTestPhase({ companyId, onProductionActivated, credentialsVersion = 0 }: ChironTestPhaseProps) {
  const { t, i18n } = useTranslation();
  const { progress, isLoading, isSending, batchProgress, testAssets, sendTestRide, resetTestPhase, runAutomaticTest, refetch } =
    useChironTestPhase(companyId);
  const [pendingRitnummer, setPendingRitnummer] = useState<string | null>(null);
  const [showManualControls, setShowManualControls] = useState(false);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [permitSubmittedAt, setPermitSubmittedAt] = useState<string | null>(null);
  const [loadingPermit, setLoadingPermit] = useState(true);


  // Get locale for date formatting
  const getLocale = () => {
    switch (i18n.language) {
      case 'nl': return 'nl-BE';
      case 'fr': return 'fr-BE';
      case 'en': return 'en-GB';
      default: return 'nl-BE';
    }
  };

  // Check if we're in demo mode (client_id starts with DEMO- or TEST-)
  useEffect(() => {
    async function checkDemoMode() {
      const { data } = await supabase
        .from('company_api_credentials')
        .select('client_id')
        .eq('company_id', companyId)
        .eq('provider', 'chiron')
        .eq('is_active', true)
        .maybeSingle();

      const isDemo = data?.client_id?.startsWith('DEMO-') || data?.client_id?.startsWith('TEST-');
      setIsDemoMode(!!isDemo);
    }
    checkDemoMode();
  }, [companyId, credentialsVersion]);

  // Load permit submission status
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoadingPermit(true);
      const { data } = await supabase
        .from('companies')
        .select('permit_documents_submitted_at')
        .eq('id', companyId)
        .maybeSingle();
      if (cancelled) return;
      setPermitSubmittedAt((data as any)?.permit_documents_submitted_at ?? null);
      setLoadingPermit(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [companyId, progress.completedAt, progress.successfulMessages]);


  const handleSendVertrek = async () => {
    const result = await sendTestRide('vertrek');
    if (result.success && result.ritnummer) {
      setPendingRitnummer(result.ritnummer);
    }
  };

  const handleSendAankomst = async () => {
    if (!pendingRitnummer) return;
    await sendTestRide('aankomst', pendingRitnummer);
    setPendingRitnummer(null);
  };

  const handleActivateProduction = () => {
    // This is now called from ProductionCredentialsForm after saving new credentials
    refetch();
    onProductionActivated?.();
  };

  // Find the next ride that needs an aankomst
  const nextRideNeedingAankomst = progress.rides.find(
    (r) => r.vertrekSuccess === true && r.aankomstSuccess === null
  );

  // Determine if we can send more vertrek messages (max 10 complete rides = 20 messages)
  const completeRides = progress.rides.filter(
    (r) => r.vertrekSuccess === true && r.aankomstSuccess === true
  ).length;
  const canSendMoreVertrek = completeRides < 10 && !pendingRitnummer && !nextRideNeedingAankomst;

  if (isLoading || loadingPermit) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  // Test phase completed - permit gating before production credentials
  if (progress.completedAt) {
    if (!permitSubmittedAt) {
      return (
        <PermitSubmissionGate
          companyId={companyId}
          onSubmitted={() => setPermitSubmittedAt(new Date().toISOString())}
        />
      );
    }
    return (
      <ProductionCredentialsForm
        companyId={companyId}
        onProductionActivated={handleActivateProduction}
      />
    );
  }

  // Ready for production - permit gating before production credentials form
  if (progress.successfulMessages >= 20) {
    return (
      <div className="space-y-4">
        {/* Test Phase Completed Summary */}
        <Card className="border-green-200 bg-green-50/50 dark:border-green-900 dark:bg-green-950/20">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-green-600" />
                <CardTitle className="text-lg">{t('manager.testPhase.step2Completed')}</CardTitle>
              </div>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground">
                    <RotateCcw className="h-3 w-3" />
                    {t('manager.testPhase.reset')}
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>{t('manager.testPhase.resetTitle')}</AlertDialogTitle>
                    <AlertDialogDescription>
                      {t('manager.testPhase.resetDescription')}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
                    <AlertDialogAction onClick={resetTestPhase}>{t('manager.testPhase.reset')}</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
            <CardDescription>
              {t('manager.testPhase.allMessagesSuccess')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <TestRideProgress
              successfulMessages={progress.successfulMessages}
              totalRequired={20}
              rides={progress.rides}
            />
          </CardContent>
        </Card>

        {!permitSubmittedAt ? (
          <PermitSubmissionGate
            companyId={companyId}
            onSubmitted={() => setPermitSubmittedAt(new Date().toISOString())}
          />
        ) : (
          <ProductionCredentialsForm
            companyId={companyId}
            onProductionActivated={handleActivateProduction}
          />
        )}
      </div>
    );
  }


  // Active test phase
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CardTitle className="text-lg">{t('manager.testPhase.title')}</CardTitle>
            {progress.successfulMessages >= 20 && !progress.hasLegacyData && (
              <Badge variant="outline" className="bg-green-500/10 text-green-700 border-green-300">
                <CheckCircle2 className="h-3 w-3 mr-1" />
                Conform Chiron r3.0
              </Badge>
            )}
          </div>
          {isDemoMode && (
            <Badge variant="outline" className="bg-amber-500/10 text-amber-600 border-amber-300">
              <FlaskConical className="h-3 w-3 mr-1" />
              {t('manager.testPhase.demoMode')}
            </Badge>
          )}
        </div>
        <CardDescription>
          {isDemoMode
            ? t('manager.testPhase.demoModeDescription')
            : t('manager.testPhase.description')
          }
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {progress.totalMessages === 0 && !progress.hasLegacyData && (
          <Alert className="border-blue-200 bg-blue-50/50 dark:border-blue-900 dark:bg-blue-950/20">
            <AlertCircle className="h-4 w-4 text-blue-600" />
            <AlertTitle>Chiron r3.0 vereisten</AlertTitle>
            <AlertDescription className="text-xs">
              Minstens <strong>10 testritten</strong> (20 succesvolle berichten — vertrek + aankomst per rit) zonder fouten.
              De automatische test voltooit dit in één klik.
            </AlertDescription>
          </Alert>
        )}

        {progress.hasLegacyData && (
          <Alert variant="destructive" className="border-amber-300 bg-amber-50 dark:bg-amber-950/20">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Eerdere testfase mogelijk niet geldig</AlertTitle>
            <AlertDescription className="space-y-2">
              <p>
                Uw testritten zijn geregistreerd vóór de Chiron r3.0-conformiteit-update.
                Reset en herstart om volledige conformiteit te garanderen.
              </p>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="outline" size="sm" className="gap-2">
                    <RotateCcw className="h-3 w-3" />
                    Reset testfase nu
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>{t('manager.testPhase.resetTitle')}</AlertDialogTitle>
                    <AlertDialogDescription>{t('manager.testPhase.resetDescription')}</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
                    <AlertDialogAction onClick={resetTestPhase}>{t('manager.testPhase.reset')}</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </AlertDescription>
          </Alert>
        )}

        {/* Test Data Preview */}
        <TestDataPreview
          vehiclePlate={testAssets.vehiclePlate}
          driverLicense={testAssets.driverLicense}
          vehicleError={testAssets.vehicleError}
        />

        <TestRideProgress
          successfulMessages={progress.successfulMessages}
          totalRequired={20}
          rides={progress.rides}
          batchProgress={batchProgress}
        />

        {/* Primary: Automatic Test Button */}
        {progress.successfulMessages < 20 && !batchProgress.isRunning && (
          <Button
            onClick={runAutomaticTest}
            disabled={batchProgress.isRunning || progress.successfulMessages >= 20}
            size="lg"
            className="w-full gap-2"
          >
            <Rocket className="h-5 w-5" />
            {t('manager.testPhase.startAutoTest')}
          </Button>
        )}

        {batchProgress.isRunning && (
          <Alert className="border-primary/50 bg-primary/5">
            <Loader2 className="h-4 w-4 animate-spin" />
            <AlertTitle>{t('manager.testPhase.autoTestActive')}</AlertTitle>
            <AlertDescription>
              {t('manager.testPhase.autoTestRunning')}
            </AlertDescription>
          </Alert>
        )}

        {/* Collapsible Manual Controls */}
        {progress.totalMessages > 0 && progress.successfulMessages < 20 && !batchProgress.isRunning && (
          <Collapsible open={showManualControls} onOpenChange={setShowManualControls}>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground w-full justify-center">
                {showManualControls ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                {t('manager.testPhase.advanced')}
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="space-y-4 pt-4">
              {pendingRitnummer && (
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertTitle>{t('manager.testPhase.waitingArrival')}</AlertTitle>
                  <AlertDescription>
                    {t('manager.testPhase.sendArrivalFor')}{' '}
                    <span className="font-mono">{pendingRitnummer}</span>
                  </AlertDescription>
                </Alert>
              )}

              {nextRideNeedingAankomst && !pendingRitnummer && (
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertTitle>{t('manager.testPhase.arrivalRequired')}</AlertTitle>
                  <AlertDescription>
                    {t('manager.testPhase.sendArrivalFor')}{' '}
                    <span className="font-mono">{nextRideNeedingAankomst.ritnummer}</span>
                  </AlertDescription>
                </Alert>
              )}

              <div className="flex gap-2">
                <Button
                  onClick={handleSendVertrek}
                  disabled={!canSendMoreVertrek || isSending}
                  variant="outline"
                  className="gap-2"
                >
                  {isSending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Play className="h-4 w-4" />
                  )}
                  {t('manager.testPhase.sendDeparture')}
                </Button>
                <Button
                  onClick={handleSendAankomst}
                  disabled={(!pendingRitnummer && !nextRideNeedingAankomst) || isSending}
                  className="gap-2"
                >
                  {isSending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  {t('manager.testPhase.sendArrival')}
                </Button>
              </div>

              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground">
                    <RotateCcw className="h-3 w-3" />
                    {t('manager.testPhase.resetTestPhase')}
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>{t('manager.testPhase.resetTitle')}</AlertDialogTitle>
                    <AlertDialogDescription>
                      {t('manager.testPhase.resetDescription')}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
                    <AlertDialogAction onClick={resetTestPhase}>{t('manager.testPhase.reset')}</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </CollapsibleContent>
          </Collapsible>
        )}

        {/* Reset button when no messages yet */}
        {progress.totalMessages === 0 && (
          <div className="text-center text-sm text-muted-foreground">
            {t('manager.testPhase.clickToStart')}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
