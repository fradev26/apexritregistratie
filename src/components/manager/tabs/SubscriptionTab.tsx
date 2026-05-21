import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { CreditCard, CheckCircle2, Settings, Loader2, Calendar, Car, Crown, Rocket, Gift, Clock, ShieldCheck, AlertTriangle, Mail } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import { OnboardingStepCard } from '../OnboardingStepCard';
import { useSubscription } from '@/hooks/useSubscription';
import { supabase } from '@/integrations/supabase/client';
import { format, differenceInDays } from 'date-fns';
import { nl, enGB, fr } from 'date-fns/locale';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { Check, Users } from 'lucide-react';
import { BillingDetailsDialog } from '@/components/manager/billing/BillingDetailsDialog';
import { useBillingDetails } from '@/hooks/useBillingDetails';

interface OnboardingStep {
  id: number;
  key: string;
  title: string;
  description: string;
  tab: string;
  isComplete: boolean;
}

interface PricingPlan {
  id: string;
  name: string;
  min_vehicles: number;
  max_vehicles: number | null;
  price_per_vehicle: number;
}

interface SubscriptionTabProps {
  companyId: string;
  hasSelectedPlan: boolean;
  onPlanSelected: () => void;
  onPlanReset?: () => void;
  onStepComplete?: () => void;
  onNextStep?: () => void;
  showOnboardingCard?: boolean;
  step?: OnboardingStep;
  isAdminPreview?: boolean;
}

// Mock pricing plans for dev mode — derived from central config
import { TIER_LIST, YEARLY_DISCOUNT as CONFIG_YEARLY_DISCOUNT } from '@/config/pricing';
const MOCK_PRICING_PLANS: PricingPlan[] = TIER_LIST.map((t, idx) => ({
  id: String(idx + 1),
  name: t.key.charAt(0).toUpperCase() + t.key.slice(1),
  min_vehicles: t.minVehicles,
  max_vehicles: t.maxVehicles,
  price_per_vehicle: t.monthly,
}));

const BTW_RATE = 0.21;
const YEARLY_DISCOUNT = CONFIG_YEARLY_DISCOUNT;

export function SubscriptionTab({
  companyId,
  hasSelectedPlan,
  onPlanSelected,
  onPlanReset,
  onStepComplete,
  onNextStep,
  showOnboardingCard,
  step,
  isAdminPreview = false,
}: SubscriptionTabProps) {
  const { t, i18n } = useTranslation();
  const isDevMode = companyId === 'DEV_MODE';
  const [plans, setPlans] = useState<PricingPlan[]>(isDevMode ? MOCK_PRICING_PLANS : []);
  const [vehicleCount, setVehicleCount] = useState(1);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('yearly');
  const [isLoadingPlans, setIsLoadingPlans] = useState(!isDevMode);
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [billingDialogOpen, setBillingDialogOpen] = useState(false);
  const [pendingCheckout, setPendingCheckout] = useState(false);
  const { data: billingDetails, isLoading: isLoadingBilling } = useBillingDetails(isDevMode ? null : companyId);
  const [companyFallback, setCompanyFallback] = useState<{ company_name?: string; vat_number?: string | null; billing_email?: string } | undefined>(undefined);

  useEffect(() => {
    if (isDevMode || !companyId) return;
    void supabase
      .from('companies')
      .select('name, btw_number, contact_email')
      .eq('id', companyId)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          setCompanyFallback({
            company_name: data.name ?? undefined,
            vat_number: data.btw_number ?? undefined,
            billing_email: data.contact_email ?? undefined,
          });
        }
      });
  }, [companyId, isDevMode]);

  const getDateLocale = () => {
    if (i18n.language === 'fr') return fr;
    if (i18n.language === 'en') return enGB;
    return nl;
  };

  const { 
    isLoading: isCheckingSubscription, 
    subscribed, 
    isTrialing,
    trialEnd,
    tierName, 
    vehicleCount: subVehicleCount, 
    subscriptionEnd,
    openCustomerPortal,
    checkSubscription,
    startPolling,
    isInternal,
    source,
    endsAt,
    cancelAtPeriodEnd,
    reason: manualReason,
    conflict,
  } = useSubscription(companyId);


  // Calculate trial days remaining
  const trialDaysRemaining = trialEnd 
    ? Math.max(0, differenceInDays(new Date(trialEnd), new Date()))
    : 0;

  useEffect(() => {
    if (!isDevMode) {
      fetchPlans();
      fetchCompanyVehicleCount();
    }
  }, [isDevMode, companyId]);

  const fetchPlans = async () => {
    const { data, error } = await supabase
      .from('pricing_plans')
      .select('*')
      .eq('is_active', true)
      .order('min_vehicles');

    if (!error && data) {
      setPlans(data);
    }
    setIsLoadingPlans(false);
  };

  const fetchCompanyVehicleCount = async () => {
    const { data } = await supabase
      .from('companies')
      .select('estimated_vehicles, selected_plan_id')
      .eq('id', companyId)
      .single();

    if (data?.estimated_vehicles) {
      setVehicleCount(data.estimated_vehicles);
    }
    if (data?.selected_plan_id) {
      setSelectedPlanId(data.selected_plan_id);
    }
  };

  const getSelectedPlan = (): PricingPlan | undefined => {
    return plans.find(plan => {
      if (plan.max_vehicles === null) {
        return vehicleCount >= plan.min_vehicles;
      }
      return vehicleCount >= plan.min_vehicles && vehicleCount <= plan.max_vehicles;
    });
  };

  const selectedPlan = getSelectedPlan();
  // Fallback to Starter plan price if no plan is selected yet
  const effectivePricePerVehicle = selectedPlan?.price_per_vehicle ?? TIER_LIST[0].monthly;
  const monthlyTotal = vehicleCount * effectivePricePerVehicle;
  const monthlyTotalWithBTW = monthlyTotal * (1 + BTW_RATE);
  const yearlyTotal = monthlyTotal * 12;
  const yearlyTotalWithDiscount = yearlyTotal * (1 - YEARLY_DISCOUNT);
  const yearlyTotalWithBTW = yearlyTotalWithDiscount * (1 + BTW_RATE);
  const yearlySavings = (yearlyTotal - yearlyTotalWithDiscount) * (1 + BTW_RATE);

  const proceedToCheckout = async () => {
    if (!selectedPlan) return;
    setIsProcessing(true);
    try {
      // Create checkout session FIRST — only mutate company on success
      const { data, error } = await supabase.functions.invoke('create-checkout', {
        body: { vehicleCount, companyId, billingCycle },
      });

      if (error) {
        // Edge function may return a structured error code
        const code = (error as { context?: { code?: string } })?.context?.code;
        if (code === 'MANUAL_SUBSCRIPTION_ACTIVE') {
          toast.error(t('manager.subscription.manualBlocksCheckout', { defaultValue: 'Een handmatig toegekend abonnement is reeds actief. Contacteer support.' }));
          return;
        }
        if (code === 'BILLING_DETAILS_REQUIRED' || /billing/i.test(error.message ?? '')) {
          toast.error(t('manager.billingDetails.errorMissing', { defaultValue: 'Vul eerst de facturatiegegevens aan.' }));
          setBillingDialogOpen(true);
          return;
        }
        throw new Error(error.message);
      }


      if (!data?.url) {
        throw new Error('No checkout URL received from server');
      }

      // Persist plan selection AFTER successful Stripe session creation (rollback on failure)
      const { error: updateError } = await supabase.from('companies').update({
        selected_plan_id: selectedPlan.id,
        estimated_vehicles: vehicleCount,
        plan_selected_at: new Date().toISOString(),
      }).eq('id', companyId);
      if (updateError) {
        console.error('[CHECKOUT] Failed to persist plan selection (Stripe session created)', updateError);
      }

      window.open(data.url, '_blank');
      toast.info(t('manager.subscription.checkoutOpened'));
      startPolling();
    } catch (err) {
      console.error('[CHECKOUT] Error:', err);
      const msg = err instanceof Error ? err.message : 'Unknown error';
      toast.error(t('manager.subscription.checkoutError') + `: ${msg}`);
    } finally {
      setIsProcessing(false);
      setPendingCheckout(false);
    }
  };

  const handleCheckout = async () => {
    if (!selectedPlan) {
      toast.error(t('manager.subscription.noPlanSelected', 'Selecteer eerst een plan'));
      return;
    }

    if (isDevMode) {
      toast.success(t('manager.subscription.activatedDemo'));
      onPlanSelected();
      onStepComplete?.();
      return;
    }

    // Gate: billing details required before any Stripe action (incl. trial)
    if (!billingDetails) {
      setPendingCheckout(true);
      setBillingDialogOpen(true);
      return;
    }

    await proceedToCheckout();
  };

  // When subscription status changes, refresh onboarding progress
  useEffect(() => {
    if (subscribed || isTrialing) {
      console.log('[SUBSCRIPTION] Subscription detected, refreshing onboarding progress');
      onStepComplete?.();
    }
  }, [subscribed, isTrialing, onStepComplete]);

  // Loading state
  if (isCheckingSubscription || isLoadingPlans) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-2">
          <CreditCard className="h-5 w-5" />
          <h2 className="text-xl font-semibold">{t('manager.subscription.title')}</h2>
        </div>
        <Card>
          <CardContent className="py-8 text-center">
            <Loader2 className="h-6 w-6 animate-spin mx-auto" />
            <p className="mt-2 text-muted-foreground">{t('common.loading')}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Onboarding Step Card */}
      {showOnboardingCard && step && !step.isComplete && !subscribed && !isInternal && (
        <OnboardingStepCard
          stepNumber={step.id}
          totalSteps={4}
          title={step.title}
          description={step.description}
          checklist={[
            { label: t('manager.subscription.checklistActivated'), isComplete: subscribed || hasSelectedPlan },
          ]}
          isComplete={subscribed || hasSelectedPlan}
          onNextStep={onNextStep}
          nextStepLabel={t('manager.subscription.goToVehicles')}
        />
      )}

      <div className="flex items-center gap-2">
        <CreditCard className="h-5 w-5" />
        <h2 className="text-xl font-semibold">{t('manager.subscription.title')}</h2>
      </div>

      {/* Conflict warning: manual + Stripe both active */}
      {conflict && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>{t('manager.subscription.conflictTitle', 'Dubbel abonnement gedetecteerd')}</AlertTitle>
          <AlertDescription>
            {t('manager.subscription.conflictWarning', 'Er is zowel een handmatig toegekend als een Stripe abonnement actief. Het handmatige abonnement heeft voorrang. Contacteer support om dit op te lossen.')}
          </AlertDescription>
        </Alert>
      )}

      {/* Expired manual subscription warning */}
      {!subscribed && source === 'manual' && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>{t('manager.subscription.manualExpiredTitle', 'Handmatig abonnement verlopen')}</AlertTitle>
          <AlertDescription>
            {endsAt
              ? t('manager.subscription.manualExpiredOn', { defaultValue: 'Uw handmatig toegekend abonnement is verlopen op {{date}}. Kies een nieuw abonnement of contacteer een admin.', date: format(new Date(endsAt), 'd MMMM yyyy', { locale: getDateLocale() }) })
              : t('manager.subscription.manualExpiredDescription', 'Uw handmatig toegekend abonnement is verlopen. Kies een nieuw abonnement of contacteer een admin.')}
          </AlertDescription>
        </Alert>
      )}


      {/* Internal Account */}
      {isInternal ? (
        <>
          <Card className="border-amber-500/30 bg-amber-500/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Crown className="h-5 w-5 text-amber-500" />
                {t('manager.subscription.internalAccount')}
                <Badge className="ml-2 bg-amber-500 text-amber-950">{t('manager.subscription.unlimited')}</Badge>
              </CardTitle>
              <CardDescription>
                {t('manager.subscription.internalDescription')}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="ghost" onClick={checkSubscription}>
                {t('manager.subscription.refreshStatus')}
              </Button>
            </CardContent>
          </Card>

          {/* Admin Preview: show chosen plan details for demo accounts */}
          {isAdminPreview && selectedPlanId && (() => {
            const chosenPlan = plans.find(p => p.id === selectedPlanId);
            const monthlyPreview = vehicleCount * (chosenPlan?.price_per_vehicle ?? 0);
            const monthlyPreviewBTW = monthlyPreview * (1 + BTW_RATE);
            return (
              <Card className="border-muted">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <CreditCard className="h-5 w-5 text-muted-foreground" />
                    {t('manager.subscription.chosenPlan', 'Gekozen pakket')}
                    {chosenPlan && <Badge variant="secondary">{chosenPlan.name}</Badge>}
                  </CardTitle>
                  <CardDescription>
                    {t('manager.subscription.demoSelectedPlan', 'Dit demo-account had oorspronkelijk dit pakket gekozen.')}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                      <Car className="h-5 w-5 text-primary" />
                      <div>
                        <p className="text-sm text-muted-foreground">{t('manager.subscription.vehicles')}</p>
                        <p className="font-semibold">{vehicleCount}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                      <CreditCard className="h-5 w-5 text-primary" />
                      <div>
                        <p className="text-sm text-muted-foreground">{t('manager.subscription.plan')}</p>
                        <p className="font-semibold">{chosenPlan?.name ?? '-'}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                      <CreditCard className="h-5 w-5 text-primary" />
                      <div>
                        <p className="text-sm text-muted-foreground">{t('manager.subscription.pricePerVehicle', 'Prijs/voertuig')}</p>
                        <p className="font-semibold">€{chosenPlan?.price_per_vehicle.toFixed(2) ?? '-'}</p>
                      </div>
                    </div>
                  </div>
                  {chosenPlan && (
                    <div className="rounded-lg p-4 bg-muted/50 space-y-2">
                      <div className="flex justify-between items-baseline">
                        <span className="text-sm text-muted-foreground">
                          {vehicleCount} × €{chosenPlan.price_per_vehicle.toFixed(2)} + {t('manager.subscription.vat')}
                        </span>
                        <span className="text-xl font-bold">
                          €{monthlyPreviewBTW.toFixed(2)}
                          <span className="text-sm font-normal text-muted-foreground ml-1">/{t('manager.subscription.monthShort')}</span>
                        </span>
                      </div>
                    </div>
                  )}
                  <Badge variant="outline" className="text-amber-600 border-amber-500/30">
                    <Crown className="h-3 w-3 mr-1" />
                    Demo Account
                  </Badge>
                </CardContent>
              </Card>
            );
          })()}
        </>
      ) : subscribed ? (
        source === 'manual' ? (
          /* Manual admin-granted subscription */
          <Card className="border-blue-500/30 bg-blue-500/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 flex-wrap">
                <ShieldCheck className="h-5 w-5 text-blue-500" />
                {t('manager.subscription.manualGrantedTitle', 'Admin toegekend abonnement')}
                {tierName && <Badge className="ml-2 bg-blue-500 text-white">{tierName}</Badge>}
                <Badge variant="outline" className="border-blue-500/30 text-blue-700">
                  {t('manager.subscription.sourceManual', 'Door admin toegekend')}
                </Badge>
              </CardTitle>
              <CardDescription>
                {t('manager.subscription.manualGrantedDescription', 'Een platform admin heeft dit abonnement handmatig geactiveerd voor uw bedrijf.')}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <Car className="h-5 w-5 text-primary" />
                  <div>
                    <p className="text-sm text-muted-foreground">{t('manager.subscription.vehicles')}</p>
                    <p className="font-semibold">{subVehicleCount ?? '-'}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <CreditCard className="h-5 w-5 text-primary" />
                  <div>
                    <p className="text-sm text-muted-foreground">{t('manager.subscription.plan')}</p>
                    <p className="font-semibold">{tierName ?? '-'}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <Calendar className="h-5 w-5 text-primary" />
                  <div>
                    <p className="text-sm text-muted-foreground">{t('manager.subscription.manualEndsAt', 'Geldig tot')}</p>
                    <p className="font-semibold">
                      {endsAt
                        ? format(new Date(endsAt), 'd MMMM yyyy', { locale: getDateLocale() })
                        : t('manager.subscription.indefinite', 'Onbepaald')}
                    </p>
                  </div>
                </div>
              </div>
              {manualReason && (
                <div className="text-sm text-muted-foreground bg-muted/40 rounded p-3">
                  <strong>{t('manager.subscription.reason', 'Reden')}:</strong> {manualReason}
                </div>
              )}
              <div className="flex gap-3 pt-2">
                <Button variant="outline" asChild>
                  <a href="mailto:support@apextracker.be">
                    <Mail className="h-4 w-4 mr-2" />
                    {t('manager.subscription.contactAdmin', 'Contacteer admin')}
                  </a>
                </Button>
                <Button variant="ghost" onClick={checkSubscription}>
                  {t('manager.subscription.refreshStatus')}
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : isTrialing ? (

          /* Trial Period Active */
          <Card className="border-amber-500/30 bg-amber-500/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Gift className="h-5 w-5 text-amber-500" />
                {t('manager.subscription.trialActive')}
                <Badge className="ml-2 bg-amber-500 text-amber-950">{tierName}</Badge>
              </CardTitle>
              <CardDescription>
                {t('manager.subscription.trialInfo')}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <Car className="h-5 w-5 text-primary" />
                  <div>
                    <p className="text-sm text-muted-foreground">{t('manager.subscription.vehicles')}</p>
                    <p className="font-semibold">{subVehicleCount}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <CreditCard className="h-5 w-5 text-primary" />
                  <div>
                    <p className="text-sm text-muted-foreground">{t('manager.subscription.plan')}</p>
                    <p className="font-semibold">{tierName}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
                  <Clock className="h-5 w-5 text-amber-600" />
                  <div>
                    <p className="text-sm text-muted-foreground">{t('manager.subscription.trialEnds')}</p>
                    <p className="font-semibold text-amber-700">
                      {trialEnd 
                        ? format(new Date(trialEnd), 'd MMMM yyyy', { locale: getDateLocale() })
                        : '-'
                      }
                    </p>
                  </div>
                </div>
              </div>

              {/* Trial days remaining badge */}
              <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-4 text-center">
                <p className="text-amber-700 font-medium">
                  {t('manager.subscription.trialDaysRemaining', { days: trialDaysRemaining })}
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  {t('manager.subscription.trialAutoConvert')}
                </p>
              </div>

              <div className="flex gap-3 pt-4">
                <Button variant="outline" onClick={openCustomerPortal}>
                  <Settings className="h-4 w-4 mr-2" />
                  {t('manager.subscription.manageSubscription')}
                </Button>
                <Button variant="ghost" onClick={checkSubscription}>
                  {t('manager.subscription.refreshStatus')}
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          /* Regular Active Subscription */
          <Card className="border-green-500/30 bg-green-500/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-green-500" />
                {t('manager.subscription.subscriptionActive')}
                <Badge className="ml-2 bg-green-500">{tierName}</Badge>
              </CardTitle>
              <CardDescription>
                {t('manager.subscription.activeDescription')}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <Car className="h-5 w-5 text-primary" />
                  <div>
                    <p className="text-sm text-muted-foreground">{t('manager.subscription.vehicles')}</p>
                    <p className="font-semibold">{subVehicleCount}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <CreditCard className="h-5 w-5 text-primary" />
                  <div>
                    <p className="text-sm text-muted-foreground">{t('manager.subscription.plan')}</p>
                    <p className="font-semibold">{tierName}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <Calendar className="h-5 w-5 text-primary" />
                  <div>
                    <p className="text-sm text-muted-foreground">{t('manager.subscription.nextBilling')}</p>
                    <p className="font-semibold">
                      {subscriptionEnd 
                        ? format(new Date(subscriptionEnd), 'd MMMM yyyy', { locale: getDateLocale() })
                        : '-'
                      }
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex gap-3 pt-4">
                <Button variant="outline" onClick={openCustomerPortal}>
                  <Settings className="h-4 w-4 mr-2" />
                  {t('manager.subscription.manageSubscription')}
                </Button>
                <Button variant="ghost" onClick={checkSubscription}>
                  {t('manager.subscription.refreshStatus')}
                </Button>
              </div>
            </CardContent>
          </Card>
        )
      ) : (
        /* Admin Preview - Read-only view of selected plan */
        isAdminPreview && selectedPlanId ? (
          (() => {
            const chosenPlan = plans.find(p => p.id === selectedPlanId);
            const monthlyPreview = vehicleCount * (chosenPlan?.price_per_vehicle ?? 0);
            const monthlyPreviewBTW = monthlyPreview * (1 + BTW_RATE);
            return (
              <Card className="border-muted">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <CreditCard className="h-5 w-5 text-muted-foreground" />
                    {t('manager.subscription.chosenPlan', 'Gekozen pakket')}
                    {chosenPlan && <Badge variant="secondary">{chosenPlan.name}</Badge>}
                  </CardTitle>
                  <CardDescription>
                    {t('manager.subscription.notYetActive', 'Dit bedrijf heeft een plan gekozen maar heeft nog geen actief abonnement.')}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                      <Car className="h-5 w-5 text-primary" />
                      <div>
                        <p className="text-sm text-muted-foreground">{t('manager.subscription.vehicles')}</p>
                        <p className="font-semibold">{vehicleCount}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                      <CreditCard className="h-5 w-5 text-primary" />
                      <div>
                        <p className="text-sm text-muted-foreground">{t('manager.subscription.plan')}</p>
                        <p className="font-semibold">{chosenPlan?.name ?? '-'}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                      <CreditCard className="h-5 w-5 text-primary" />
                      <div>
                        <p className="text-sm text-muted-foreground">{t('manager.subscription.pricePerVehicle', 'Prijs/voertuig')}</p>
                        <p className="font-semibold">€{chosenPlan?.price_per_vehicle.toFixed(2) ?? '-'}</p>
                      </div>
                    </div>
                  </div>
                  {chosenPlan && (
                    <div className="rounded-lg p-4 bg-muted/50 space-y-2">
                      <div className="flex justify-between items-baseline">
                        <span className="text-sm text-muted-foreground">
                          {vehicleCount} × €{chosenPlan.price_per_vehicle.toFixed(2)} + {t('manager.subscription.vat')}
                        </span>
                        <span className="text-xl font-bold">
                          €{monthlyPreviewBTW.toFixed(2)}
                          <span className="text-sm font-normal text-muted-foreground ml-1">/{t('manager.subscription.monthShort')}</span>
                        </span>
                      </div>
                    </div>
                  )}
                  <Badge variant="outline" className="text-muted-foreground">
                    <Clock className="h-3 w-3 mr-1" />
                    {t('manager.subscription.awaitingPayment', 'Wacht op betaling')}
                  </Badge>
                </CardContent>
              </Card>
            );
          })()
        ) : isAdminPreview && !selectedPlanId ? (
          <Card className="border-muted">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-muted-foreground" />
                {t('manager.subscription.chooseSubscription')}
              </CardTitle>
              <CardDescription>
                {t('manager.subscription.noPlanChosen', 'Dit bedrijf heeft nog geen plan gekozen.')}
              </CardDescription>
            </CardHeader>
          </Card>
        ) : (
        /* Pricing Selector with Integrated Checkout */
        <Card className="border-primary/30 bg-primary/5">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Rocket className="h-5 w-5 text-primary" />
              <CardTitle>{t('manager.subscription.chooseSubscription')}</CardTitle>
            </div>
            <CardDescription>
              {t('manager.subscription.selectDescription')}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Billing Cycle Toggle */}
            <div className="flex items-center justify-center gap-4 p-4 rounded-lg bg-muted/50">
              <span className={cn("text-sm font-medium", billingCycle === 'monthly' && "text-primary")}>
                {t('manager.subscription.monthly')}
              </span>
              <Switch
                checked={billingCycle === 'yearly'}
                onCheckedChange={(checked) => setBillingCycle(checked ? 'yearly' : 'monthly')}
              />
              <span className={cn("text-sm font-medium", billingCycle === 'yearly' && "text-primary")}>
                {t('manager.subscription.yearly')}
                <Badge className="ml-2 bg-green-500 text-white">-10%</Badge>
              </span>
            </div>

            {/* Vehicle Slider */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium flex items-center gap-2">
                  <Car className="h-4 w-4" />
                  {t('manager.pricing.howManyVehicles')}
                </label>
                <span className="text-2xl font-bold text-primary">
                  {t('manager.pricing.vehicleCount', { count: vehicleCount })}
                </span>
              </div>
              <Slider
                value={[vehicleCount]}
                onValueChange={(value) => setVehicleCount(value[0])}
                min={1}
                max={100}
                step={1}
                className="py-4"
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>1</span>
                <span>25</span>
                <span>50</span>
                <span>75</span>
                <span>100</span>
              </div>
            </div>

            {/* Pricing Tiers */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {plans.map((plan) => {
                const isSelected = selectedPlan?.id === plan.id;
                const tierLabel = plan.max_vehicles 
                  ? plan.min_vehicles === plan.max_vehicles 
                    ? t('manager.pricing.vehiclesSingular', { count: plan.min_vehicles })
                    : t('manager.pricing.vehiclesRange', { min: plan.min_vehicles, max: plan.max_vehicles })
                  : t('manager.pricing.vehiclesPlus', { min: plan.min_vehicles });

                return (
                  <div
                    key={plan.id}
                    className={cn(
                      "relative rounded-lg border-2 p-4 transition-all",
                      isSelected
                        ? "border-primary bg-primary/10 shadow-lg"
                        : "border-border bg-card opacity-60"
                    )}
                  >
                    {isSelected && (
                      <Badge className="absolute -top-2 -right-2 bg-primary">
                        <Check className="h-3 w-3 mr-1" />
                        {t('manager.pricing.active')}
                      </Badge>
                    )}
                    <h4 className="font-semibold text-sm">{plan.name}</h4>
                    <p className="text-xs text-muted-foreground mt-1">{tierLabel}</p>
                    <p className="text-lg font-bold mt-2">
                      €{plan.price_per_vehicle.toFixed(2)}
                      <span className="text-xs font-normal text-muted-foreground">/{t('manager.pricing.perVehicle')}</span>
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Cost Calculation */}
            {selectedPlan && (
              <div className={cn(
                "rounded-lg p-4 space-y-3",
                billingCycle === 'yearly' ? "bg-green-500/10 border border-green-500/20" : "bg-muted/50"
              )}>
                <h4 className="font-medium">{t('manager.subscription.yourCosts')}</h4>
                
                {billingCycle === 'monthly' ? (
                  <div className="flex justify-between items-baseline">
                    <span className="text-sm text-muted-foreground">
                      {vehicleCount} × €{selectedPlan.price_per_vehicle.toFixed(2)} + {t('manager.subscription.vat')}
                    </span>
                    <span className="text-2xl font-bold">
                      €{monthlyTotalWithBTW.toFixed(2)}
                      <span className="text-sm font-normal text-muted-foreground ml-1">/{t('manager.subscription.monthShort')}</span>
                    </span>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-between items-baseline">
                      <span className="text-sm text-muted-foreground">
                        {vehicleCount} × €{selectedPlan.price_per_vehicle.toFixed(2)} × 12 {t('manager.subscription.months')}
                      </span>
                      <span className="text-sm line-through text-muted-foreground">
                        €{(yearlyTotal * (1 + BTW_RATE)).toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between items-baseline">
                      <span className="text-sm text-green-600 font-medium">
                        {t('manager.subscription.yearlyDiscountSaving')}
                      </span>
                      <span className="text-sm text-green-600 font-medium">
                        -€{yearlySavings.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between items-baseline border-t pt-2">
                      <span className="font-medium">{t('manager.subscription.totalPerYear')}</span>
                      <span className="text-2xl font-bold text-primary">
                        €{yearlyTotalWithBTW.toFixed(2)}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground text-center">
                      = €{(yearlyTotalWithBTW / 12).toFixed(2)}/{t('manager.subscription.monthShort')}
                    </p>
                  </>
                )}
              </div>
            )}

            {/* Info Note */}
            <div className="flex items-start gap-2 text-sm text-muted-foreground bg-muted/30 rounded-lg p-3">
              <Users className="h-4 w-4 mt-0.5 shrink-0" />
              <p>
                <strong>{t('manager.pricing.tipLabel')}</strong> {t('manager.pricing.tipText')}
              </p>
            </div>

            {/* Checkout Button */}
            <Button
              onClick={handleCheckout}
              disabled={!selectedPlan || isProcessing}
              className="w-full"
              size="lg"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  {t('manager.subscription.preparingCheckout')}
                </>
              ) : (
                <>
                  <CreditCard className="h-4 w-4 mr-2" />
                  {t('manager.subscription.activateSubscription')} - €{billingCycle === 'monthly' 
                    ? monthlyTotalWithBTW.toFixed(2) + '/' + t('manager.subscription.monthShort')
                    : yearlyTotalWithBTW.toFixed(2) + '/' + t('manager.subscription.yearShort')
                  }
                </>
              )}
            </Button>

            <p className="text-xs text-center text-muted-foreground">
              {t('manager.subscription.securePayment')}
            </p>
          </CardContent>
        </Card>
        )
      )}
      {!isDevMode && companyId && (
        <BillingDetailsDialog
          open={billingDialogOpen}
          onOpenChange={(open) => {
            setBillingDialogOpen(open);
            if (!open) setPendingCheckout(false);
          }}
          companyId={companyId}
          fallback={companyFallback}
          onSaved={async () => {
            if (pendingCheckout) {
              await proceedToCheckout();
            }
          }}
        />
      )}
    </div>
  );
}
