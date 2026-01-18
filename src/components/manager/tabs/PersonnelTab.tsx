import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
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
import { Plus, Users, Edit, Key, Trash2, CreditCard, Loader2, Rocket, CheckCircle2, Mail } from 'lucide-react';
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
  steps?: OnboardingStep[];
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
  steps 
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
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [estimatedVehicles, setEstimatedVehicles] = useState<number | null>(null);
  const [pricePerVehicle, setPricePerVehicle] = useState<number | null>(null);
  const [isInternal, setIsInternal] = useState(false);
  const [driversSetupComplete, setDriversSetupComplete] = useState(false);
  const [isSavingSetup, setIsSavingSetup] = useState(false);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('yearly');
  const [resendingEmailFor, setResendingEmailFor] = useState<string | null>(null);
  const [companyName, setCompanyName] = useState<string>('');

  const { subscribed, checkSubscription } = useSubscription();

  // Get the personnel and activate steps
  const personnelStep = steps?.find(s => s.key === 'personnel');
  const activateStep = steps?.find(s => s.key === 'activate');

  useEffect(() => {
    if (!isDevMode) {
      fetchData();
    }
  }, [companyId, isDevMode]);

  const fetchData = async () => {
    const [driversResult, companyResult] = await Promise.all([
      supabase.from('drivers').select('*').eq('company_id', companyId).order('name'),
      supabase.from('companies').select('name, estimated_vehicles, selected_plan_id, is_internal, drivers_setup_complete').eq('id', companyId).single(),
    ]);

    if (driversResult.error) {
      toast.error(t('manager.drivers.loadError'));
    } else {
      setDrivers(driversResult.data || []);
    }
    
    setCompanyName(companyResult.data?.name || '');
    setEstimatedVehicles(companyResult.data?.estimated_vehicles || null);
    setIsInternal(companyResult.data?.is_internal || false);
    setDriversSetupComplete(companyResult.data?.drivers_setup_complete || false);

    // Get price per vehicle from selected plan
    if (companyResult.data?.selected_plan_id) {
      const { data: planData } = await supabase
        .from('pricing_plans')
        .select('price_per_vehicle')
        .eq('id', companyResult.data.selected_plan_id)
        .single();
      setPricePerVehicle(planData?.price_per_vehicle || null);
    }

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

  const handleSetupCompleteChange = async (checked: boolean) => {
    if (isDevMode) {
      setDriversSetupComplete(checked);
      toast.success(checked ? t('manager.drivers.setupCompleted') : t('manager.drivers.setupUpdated'));
      return;
    }

    setIsSavingSetup(true);
    try {
      const { error } = await supabase
        .from('companies')
        .update({ drivers_setup_complete: checked })
        .eq('id', companyId);

      if (error) throw error;

      setDriversSetupComplete(checked);
      toast.success(checked ? t('manager.drivers.setupCompleted') : t('manager.drivers.setupUpdated'));
      onStepComplete?.();
    } catch (error) {
      console.error('Error updating setup status:', error);
      toast.error(t('errors.generic'));
    } finally {
      setIsSavingSetup(false);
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

  // Calculate monthly and yearly totals for payment
  const monthlyTotal = estimatedVehicles && pricePerVehicle 
    ? estimatedVehicles * pricePerVehicle 
    : 0;
  const BTW_RATE = 0.21;
  const YEARLY_DISCOUNT = 0.17; // 17% korting voor jaarlijkse betaling
  const monthlyTotalWithBTW = monthlyTotal * (1 + BTW_RATE);
  const yearlyTotal = monthlyTotal * 12;
  const yearlyTotalWithDiscount = yearlyTotal * (1 - YEARLY_DISCOUNT);
  const yearlyTotalWithBTW = yearlyTotalWithDiscount * (1 + BTW_RATE);
  const yearlySavings = (yearlyTotal - yearlyTotalWithDiscount) * (1 + BTW_RATE);

  // Handle payment checkout
  const handlePaymentCheckout = async () => {
    if (isDevMode) {
      toast.success('Betaling voltooid (demo modus)');
      return;
    }

    setIsProcessingPayment(true);
    
    try {
      const { data, error } = await supabase.functions.invoke('create-checkout', {
        body: { vehicleCount: estimatedVehicles, companyId, billingCycle },
      });

      if (error) {
        throw new Error(error.message);
      }

      if (data?.url) {
        window.open(data.url, '_blank');
        toast.info(t('manager.payment.checkoutOpened'));
        // Refresh subscription status after a delay
        setTimeout(() => {
          checkSubscription();
        }, 2000);
      }
    } catch (error) {
      console.error('Checkout error:', error);
      toast.error(t('manager.payment.checkoutError'));
    } finally {
      setIsProcessingPayment(false);
    }
  };

  // Show payment card only when driver has login and not yet subscribed
  const showPaymentCard = hasDriverWithLogin && !subscribed && !isInternal && estimatedVehicles;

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
      {/* Onboarding Step Card - Personnel */}
      {showOnboardingCard && personnelStep && !personnelStep.isComplete && (
        <OnboardingStepCard
          stepNumber={personnelStep.id}
          totalSteps={6}
          title={personnelStep.title}
          description={personnelStep.description}
          checklist={[
            { label: t('manager.drivers.atLeast1Driver'), isComplete: hasDrivers },
            { label: t('manager.drivers.confirmAllDrivers'), isComplete: driversSetupComplete },
          ]}
          isComplete={driversSetupComplete}
        />
      )}

      {/* Onboarding Step Card - Activate */}
      {showOnboardingCard && activateStep && personnelStep?.isComplete && !activateStep.isComplete && (
        <OnboardingStepCard
          stepNumber={activateStep.id}
          totalSteps={6}
          title={activateStep.title}
          description={activateStep.description}
          checklist={[
            { label: t('manager.drivers.atLeast1Login'), isComplete: hasDriverWithLogin },
            { label: t('manager.drivers.subscriptionActivated'), isComplete: subscribed || isInternal },
          ]}
          isComplete={hasDriverWithLogin && (subscribed || isInternal)}
          tip={t('manager.drivers.createLogin')}
        />
      )}

      {/* Payment Card - Final Step */}
      {showPaymentCard && (
        <Card className="border-primary/30 bg-primary/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Rocket className="h-5 w-5 text-primary" />
              {t('manager.payment.readyToStart')}
            </CardTitle>
            <CardDescription>
              {t('manager.payment.readyToStartDesc')}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Billing Cycle Toggle */}
            <div className="grid grid-cols-2 gap-2 p-1 bg-muted rounded-lg">
              <button
                type="button"
                onClick={() => setBillingCycle('monthly')}
                className={`py-2.5 px-4 rounded-md text-sm font-medium transition-all ${
                  billingCycle === 'monthly'
                    ? 'bg-background shadow-sm text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {t('manager.payment.monthly')}
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle('yearly')}
                className={`py-2.5 px-4 rounded-md text-sm font-medium transition-all ${
                  billingCycle === 'yearly'
                    ? 'bg-background shadow-sm text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {t('manager.payment.yearly')}
                <span className="ml-1.5 text-xs text-green-600 font-semibold">-17%</span>
              </button>
            </div>

            {/* Price Display */}
            <div className={`rounded-lg p-4 text-center ${billingCycle === 'yearly' ? 'bg-primary/10 border border-primary/20' : 'bg-muted/50'}`}>
              {billingCycle === 'monthly' ? (
                <>
                  <p className="text-3xl font-bold">€{monthlyTotalWithBTW.toFixed(2)}</p>
                  <p className="text-sm text-muted-foreground">{t('manager.payment.perMonth')}</p>
                </>
              ) : (
                <>
                  <p className="text-3xl font-bold text-primary">€{(yearlyTotalWithBTW / 12).toFixed(2)}</p>
                  <p className="text-sm text-muted-foreground">{t('manager.payment.perMonth')}</p>
                  <p className="text-sm text-green-600 font-medium mt-1">
                    {t('manager.payment.savePerYear', { amount: yearlySavings.toFixed(2) })}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    €{yearlyTotalWithBTW.toFixed(2)} {t('manager.payment.billedYearly')}
                  </p>
                </>
              )}
            </div>

            {/* Price Breakdown */}
            <div className="rounded-lg bg-muted/30 p-3 text-sm space-y-1">
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  {estimatedVehicles} {estimatedVehicles === 1 ? t('manager.payment.vehicle') : t('manager.payment.vehicles')} × €{pricePerVehicle?.toFixed(2)}
                </span>
                <span>€{monthlyTotal.toFixed(2)} {t('manager.payment.exclBTW')}</span>
              </div>
              {billingCycle === 'yearly' && (
                <div className="flex justify-between text-green-600">
                  <span>{t('manager.payment.yearlyDiscount')}</span>
                  <span>-€{((yearlyTotal - yearlyTotalWithDiscount) * (1 + BTW_RATE)).toFixed(2)}</span>
                </div>
              )}
            </div>

            <Button
              onClick={handlePaymentCheckout}
              disabled={isProcessingPayment}
              className="w-full"
              size="lg"
            >
              {isProcessingPayment ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  {t('manager.payment.preparing')}
                </>
              ) : (
                <>
                  <CreditCard className="h-4 w-4 mr-2" />
                  {t('manager.payment.activate')} €{billingCycle === 'monthly' 
                    ? monthlyTotalWithBTW.toFixed(2)
                    : yearlyTotalWithBTW.toFixed(2)
                  }/{billingCycle === 'monthly' ? t('manager.payment.monthly').toLowerCase() : t('manager.payment.yearly').toLowerCase()}
                </>
              )}
            </Button>
          </CardContent>
        </Card>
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

      {/* Setup Complete Confirmation */}
      {hasDrivers && (
        <Card className={driversSetupComplete ? 'border-green-500/30 bg-green-500/5' : 'border-primary/30 bg-primary/5'}>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <Checkbox 
                id="drivers-complete"
                checked={driversSetupComplete}
                onCheckedChange={handleSetupCompleteChange}
                disabled={isSavingSetup}
              />
              <label 
                htmlFor="drivers-complete" 
                className="flex items-center gap-2 cursor-pointer text-sm font-medium"
              >
                {driversSetupComplete && <CheckCircle2 className="h-4 w-4 text-green-500" />}
                {t('manager.drivers.setupComplete')}
              </label>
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
