import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { TestRideProgress } from './TestRideProgress';
import { ProductionCredentialsForm } from './ProductionCredentialsForm';
import { useChironTestPhase } from '@/hooks/useChironTestPhase';
import { EditCredentialsDialog } from '@/components/manager/dashboard/tabs/EditCredentialsDialog';
import { Loader2, Play, CheckCircle2, RotateCcw, AlertCircle, Rocket, ChevronDown, ChevronUp, FlaskConical, Settings } from 'lucide-react';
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
}

export function ChironTestPhase({ companyId, onProductionActivated }: ChironTestPhaseProps) {
  const { progress, isLoading, isSending, batchProgress, sendTestRide, resetTestPhase, runAutomaticTest, refetch } =
    useChironTestPhase(companyId);
  const [pendingRitnummer, setPendingRitnummer] = useState<string | null>(null);
  const [showManualControls, setShowManualControls] = useState(false);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [showEditCredentials, setShowEditCredentials] = useState(false);

  // Check if we're in demo mode (client_id starts with DEMO- or TEST-)
  useEffect(() => {
    async function checkDemoMode() {
      const { data } = await supabase
        .from('company_api_credentials')
        .select('client_id')
        .eq('company_id', companyId)
        .eq('provider', 'chiron')
        .eq('is_active', true)
        .single();

      if (data?.client_id?.startsWith('DEMO-') || data?.client_id?.startsWith('TEST-')) {
        setIsDemoMode(true);
      }
    }
    checkDemoMode();
  }, [companyId]);

  const handleCredentialsSaved = () => {
    setShowEditCredentials(false);
    // Re-check demo mode after credentials change
    supabase
      .from('company_api_credentials')
      .select('client_id')
      .eq('company_id', companyId)
      .eq('provider', 'chiron')
      .eq('is_active', true)
      .single()
      .then(({ data }) => {
        setIsDemoMode(data?.client_id?.startsWith('DEMO-') || data?.client_id?.startsWith('TEST-') || false);
      });
    refetch();
  };

  // Can edit credentials if test phase hasn't completed (less than 20 successful messages)
  const canEditCredentials = progress.successfulMessages < 20 && !progress.completedAt;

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

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  // Test phase completed
  if (progress.completedAt) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-green-600" />
            <CardTitle className="text-lg">Testfase Voltooid</CardTitle>
          </div>
          <CardDescription>
            De Chiron API is succesvol getest en productie is geactiveerd.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2">
            <Badge variant="default" className="bg-green-600">
              Productie Actief
            </Badge>
            <span className="text-sm text-muted-foreground">
              sinds {new Date(progress.completedAt).toLocaleDateString('nl-BE')}
            </span>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Ready for production - show production credentials form
  if (progress.successfulMessages >= 20) {
    return (
      <div className="space-y-4">
        {/* Test Phase Completed Summary */}
        <Card className="border-green-200 bg-green-50/50 dark:border-green-900 dark:bg-green-950/20">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-green-600" />
                <CardTitle className="text-lg">Stap 2: Testfase Voltooid!</CardTitle>
              </div>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground">
                    <RotateCcw className="h-3 w-3" />
                    Reset
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Testfase Resetten?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Dit verwijdert alle testritten en u moet opnieuw beginnen. Weet u dit zeker?
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Annuleren</AlertDialogCancel>
                    <AlertDialogAction onClick={resetTestPhase}>Reset</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
            <CardDescription>
              Alle 20 testberichten zijn succesvol verzonden naar de test-omgeving.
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

        {/* Production Credentials Form */}
        <ProductionCredentialsForm
          companyId={companyId}
          onProductionActivated={handleActivateProduction}
        />
      </div>
    );
  }

  // Active test phase
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">Chiron Testfase</CardTitle>
          {isDemoMode && (
            <Badge variant="outline" className="bg-amber-500/10 text-amber-600 border-amber-300">
              <FlaskConical className="h-3 w-3 mr-1" />
              Demo Mode
            </Badge>
          )}
        </div>
        <CardDescription>
          {isDemoMode ? (
            'Demo mode actief - responses worden gesimuleerd zonder echte Chiron API calls.'
          ) : (
            'Verstuur 20 testberichten (10 ritten met vertrek + aankomst) naar de Chiron TEST omgeving voordat u productie kunt activeren.'
          )}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <TestRideProgress
          successfulMessages={progress.successfulMessages}
          totalRequired={20}
          rides={progress.rides}
          batchProgress={batchProgress}
        />

        {/* Edit Credentials Button - shown when test phase not completed */}
        {canEditCredentials && (
          <div className="flex justify-center">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowEditCredentials(true)}
              className="gap-2"
            >
              <Settings className="h-4 w-4" />
              Credentials Aanpassen
            </Button>
          </div>
        )}

        {/* Primary: Automatic Test Button */}
        {progress.successfulMessages < 20 && !batchProgress.isRunning && (
          <Button
            onClick={runAutomaticTest}
            disabled={batchProgress.isRunning || progress.successfulMessages >= 20}
            size="lg"
            className="w-full gap-2"
          >
            <Rocket className="h-5 w-5" />
            Start Automatische Test (10 ritten)
          </Button>
        )}

        {batchProgress.isRunning && (
          <Alert className="border-primary/50 bg-primary/5">
            <Loader2 className="h-4 w-4 animate-spin" />
            <AlertTitle>Automatische Test Actief</AlertTitle>
            <AlertDescription>
              De 10 testritten worden nu automatisch verzonden. Dit duurt ongeveer 30 seconden...
            </AlertDescription>
          </Alert>
        )}

        {/* Collapsible Manual Controls */}
        {progress.totalMessages > 0 && progress.successfulMessages < 20 && !batchProgress.isRunning && (
          <Collapsible open={showManualControls} onOpenChange={setShowManualControls}>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground w-full justify-center">
                {showManualControls ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                Geavanceerd (handmatige controle)
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="space-y-4 pt-4">
              {pendingRitnummer && (
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertTitle>Wacht op aankomst</AlertTitle>
                  <AlertDescription>
                    Verstuur nu het aankomst bericht voor rit{' '}
                    <span className="font-mono">{pendingRitnummer}</span>
                  </AlertDescription>
                </Alert>
              )}

              {nextRideNeedingAankomst && !pendingRitnummer && (
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertTitle>Aankomst vereist</AlertTitle>
                  <AlertDescription>
                    Verstuur het aankomst bericht voor rit{' '}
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
                  Verstuur Test Vertrek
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
                  Verstuur Test Aankomst
                </Button>
              </div>

              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground">
                    <RotateCcw className="h-3 w-3" />
                    Reset testfase
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Testfase Resetten?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Dit verwijdert alle testritten en u moet opnieuw beginnen. Weet u dit zeker?
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Annuleren</AlertDialogCancel>
                    <AlertDialogAction onClick={resetTestPhase}>Reset</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </CollapsibleContent>
          </Collapsible>
        )}

        {/* Reset button when no messages yet */}
        {progress.totalMessages === 0 && (
          <div className="text-center text-sm text-muted-foreground">
            Klik op de knop hierboven om de testfase automatisch te doorlopen.
          </div>
        )}
      </CardContent>

      {/* Edit Credentials Dialog */}
      <EditCredentialsDialog
        open={showEditCredentials}
        onOpenChange={setShowEditCredentials}
        companyId={companyId}
        environment="test"
        onSaved={handleCredentialsSaved}
      />
    </Card>
  );
}
