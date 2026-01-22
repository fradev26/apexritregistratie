import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Plus, Users, Edit, Key, Trash2, Loader2, CheckCircle2, Mail, ArrowRight } from 'lucide-react';
import { DriverFormDialog } from '../dialogs/DriverFormDialog';
import { GenerateCredentialsDialog } from '../dialogs/GenerateCredentialsDialog';
import { OnboardingStepCard } from '../OnboardingStepCard';
import { OnboardingStep } from '@/hooks/useOnboardingProgress';
import { useSubscription } from '@/hooks/useSubscription';

interface PersonnelTabProps {
  companyId: string;
  hasSelectedPlan?: boolean;
  onStepComplete?: () => void;
  onNextStep?: () => void;
  showOnboardingCard?: boolean;
  step?: OnboardingStep;
}

interface Driver {
  id: string;
  name: string;
  email: string;
  bestuurderspasnummer: string | null;
  status: string;
  user_id: string | null;
}

// Mock drivers for dev mode
const MOCK_DRIVERS: Driver[] = [
  { id: '1', name: 'Jan Janssen', email: 'jan@demo.be', bestuurderspasnummer: 'BP-001', status: 'active', user_id: 'u1' },
  { id: '2', name: 'Piet Pieters', email: 'piet@demo.be', bestuurderspasnummer: 'BP-002', status: 'active', user_id: null },
  { id: '3', name: 'Klaas Kansen', email: 'klaas@demo.be', bestuurderspasnummer: 'BP-003', status: 'draft', user_id: null },
];

export function PersonnelTab({ 
  companyId, 
  hasSelectedPlan = true, 
  onStepComplete, 
  onNextStep, 
  showOnboardingCard, 
  step 
}: PersonnelTabProps) {
  const { t } = useTranslation();
  const isDevMode = companyId === 'DEV_MODE';
  const [drivers, setDrivers] = useState<Driver[]>(isDevMode ? MOCK_DRIVERS : []);
  const [isLoading, setIsLoading] = useState(!isDevMode);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [editingDriver, setEditingDriver] = useState<Driver | null>(null);
  const [deletingDriver, setDeletingDriver] = useState<Driver | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [generatingFor, setGeneratingFor] = useState<Driver | null>(null);
  const [isInternal, setIsInternal] = useState(false);
  const [resendingEmailFor, setResendingEmailFor] = useState<string | null>(null);
  const [companyName, setCompanyName] = useState<string>('');

  const { subscribed } = useSubscription();

  useEffect(() => {
    if (!isDevMode) {
      fetchData();
    }
  }, [companyId, isDevMode]);

  const fetchData = async () => {
    const [driversResult, companyResult] = await Promise.all([
      supabase.from('drivers').select('*').eq('company_id', companyId).order('name'),
      supabase.from('companies').select('name, is_internal').eq('id', companyId).single(),
    ]);

    if (driversResult.error) {
      toast.error(t('manager.drivers.loadError'));
    } else {
      setDrivers(driversResult.data || []);
    }
    
    setCompanyName(companyResult.data?.name || '');
    setIsInternal(companyResult.data?.is_internal || false);
    setIsLoading(false);
  };

  const handleDriverAdded = () => {
    fetchData();
    setShowAddDialog(false);
    setEditingDriver(null);
    onStepComplete?.();
  };

  const handleCredentialsGenerated = () => {
    fetchData();
    setGeneratingFor(null);
    onStepComplete?.();
  };

  const handleDeleteDriver = async () => {
    if (!deletingDriver) return;

    if (isDevMode) {
      setDrivers(drivers.filter(d => d.id !== deletingDriver.id));
      toast.success(t('manager.drivers.deleted'));
      setDeletingDriver(null);
      return;
    }

    setIsDeleting(true);
    try {
      // First delete any assignments for this driver
      await supabase
        .from('assignments')
        .delete()
        .eq('driver_id', deletingDriver.id);

      // Then delete the driver
      const { error } = await supabase
        .from('drivers')
        .delete()
        .eq('id', deletingDriver.id);

      if (error) throw error;

      toast.success(t('manager.drivers.deleted'));
      fetchData();
    } catch (error) {
      console.error('Delete error:', error);
      toast.error(t('manager.drivers.deleteError'));
    } finally {
      setIsDeleting(false);
      setDeletingDriver(null);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-green-500/20 text-green-500';
      case 'pending_validation': return 'bg-yellow-500/20 text-yellow-500';
      case 'suspended': return 'bg-red-500/20 text-red-500';
      case 'expired': return 'bg-orange-500/20 text-orange-500';
      default: return 'bg-gray-500/20 text-gray-500';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'active': return t('manager.status.active');
      case 'pending_validation': return t('manager.status.pending');
      case 'suspended': return t('manager.status.suspended');
      case 'expired': return t('manager.status.expired');
      case 'draft': return t('manager.status.draft');
      default: return status;
    }
  };

  const canGenerateCredentials = (driver: Driver) => {
    return driver.status === 'active' && !driver.user_id;
  };

  const handleResendEmail = async (driver: Driver) => {
    if (isDevMode) {
      toast.success('Email verzonden (demo modus)');
      return;
    }

    setResendingEmailFor(driver.id);
    try {
      const { data, error } = await supabase.functions.invoke('resend-driver-credentials-email', {
        body: {
          email: driver.email,
          driverName: driver.name,
          companyName: companyName || 'Uw bedrijf',
        },
      });

      if (error) throw error;

      if (data?.success) {
        toast.success(`Email verzonden naar ${driver.email}`);
      } else {
        throw new Error(data?.error || 'Kon email niet verzenden');
      }
    } catch (error: any) {
      console.error('Resend email error:', error);
      toast.error(error.message || 'Kon email niet verzenden');
    } finally {
      setResendingEmailFor(null);
    }
  };

  // Check completion status
  const hasDrivers = drivers.length > 0;
  const hasDriverWithLogin = drivers.some(d => d.user_id !== null);

  if (isLoading) {
    return <div className="text-center py-8">{t('common.loading')}</div>;
  }

  if (!hasSelectedPlan && !isDevMode) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <Users className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
          <h3 className="text-lg font-semibold mb-2">{t('manager.vehicles.choosePlanFirst')}</h3>
          <p className="text-muted-foreground mb-4">
            {t('manager.vehicles.choosePlanFirstDesc')}
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Onboarding Step Card */}
      {showOnboardingCard && step && !step.isComplete && (
        <OnboardingStepCard
          stepNumber={step.id}
          totalSteps={4}
          title={step.title}
          description="Voeg chauffeurs toe en maak minstens 1 login aan om de onboarding te voltooien."
          checklist={[
            { label: t('manager.drivers.atLeast1Driver'), isComplete: hasDrivers },
            { label: t('manager.drivers.atLeast1Login'), isComplete: hasDriverWithLogin },
          ]}
          isComplete={hasDriverWithLogin}
          tip="Klik op 'Maak Login' bij een actieve chauffeur om een app-login te genereren."
        />
      )}

      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold flex items-center gap-2">
          <Users className="h-5 w-5" />
          {t('manager.drivers.title')} ({drivers.length})
        </h2>
        <Button onClick={() => setShowAddDialog(true)}>
          <Plus className="h-4 w-4 mr-2" />
          {t('manager.drivers.addDriver')}
        </Button>
      </div>

      {drivers.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            {t('manager.drivers.noDrivers')}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {drivers.map((driver) => (
            <Card key={driver.id}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold">{driver.name}</h3>
                    <p className="text-sm text-muted-foreground">{driver.email}</p>
                    {driver.bestuurderspasnummer && (
                      <p className="text-sm text-muted-foreground">
                        Pas: {driver.bestuurderspasnummer}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className={getStatusColor(driver.status)}>
                      {getStatusLabel(driver.status)}
                    </Badge>
                    {driver.user_id && (
                      <Badge variant="outline" className="text-primary">
                        {t('manager.drivers.hasLogin')}
                      </Badge>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setEditingDriver(driver)}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setDeletingDriver(driver)}
                      className="text-destructive hover:text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                    {canGenerateCredentials(driver) && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setGeneratingFor(driver)}
                      >
                        <Key className="h-4 w-4 mr-2" />
                        {t('manager.drivers.createLogin')}
                      </Button>
                    )}
                    {driver.user_id && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleResendEmail(driver)}
                        disabled={resendingEmailFor === driver.id}
                      >
                        {resendingEmailFor === driver.id ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <Mail className="h-4 w-4 mr-2" />
                        )}
                        {resendingEmailFor === driver.id ? 'Verzenden...' : 'Verstuur Email'}
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Onboarding Complete CTA */}
      {hasDriverWithLogin && onNextStep && (
        <Card className="border-green-500/30 bg-green-500/5">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-green-500" />
                <div>
                  <span className="font-medium">Onboarding bijna voltooid!</span>
                  <p className="text-sm text-muted-foreground">
                    De API koppeling is optioneel en kan later worden ingesteld.
                  </p>
                </div>
              </div>
              <Button variant="outline" onClick={onNextStep}>
                API Koppelen (optioneel)
                <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <DriverFormDialog
        open={showAddDialog || !!editingDriver}
        onClose={() => {
          setShowAddDialog(false);
          setEditingDriver(null);
        }}
        onSuccess={handleDriverAdded}
        companyId={companyId}
        driver={editingDriver}
      />

      <GenerateCredentialsDialog
        open={!!generatingFor}
        onClose={() => setGeneratingFor(null)}
        onSuccess={handleCredentialsGenerated}
        driver={generatingFor}
      />

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deletingDriver} onOpenChange={() => setDeletingDriver(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('manager.drivers.deleteDriver')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('manager.drivers.deleteDriverConfirm')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteDriver}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? t('common.loading') : t('common.delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
