import { formatPrice } from '@/lib/signupPlan';
import { useState, useEffect, useCallback, useRef } from 'react';
import { subscriptionCardState, formatBelgianDate } from '@/lib/subscriptionDisplay';
import { useTranslation } from 'react-i18next';
import {
  CreditCard,
  CheckCircle2,
  Loader2,
  Car,
  Crown,
  Rocket,
  FileText,
  Check,
  Pencil,
  XCircle,
  PauseCircle,
  Play,
  AlertTriangle,
  Clock,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
// AlertDialog imports removed — replaced by CancelSubscriptionWizard
import { OnboardingStepCard } from '../OnboardingStepCard';
import { useSubscription } from '@/hooks/useSubscription';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { BillingDetailsDialog } from '@/components/manager/billing/BillingDetailsDialog';
import { useBillingDetails } from '@/hooks/useBillingDetails';
import { TIER_LIST, YEARLY_DISCOUNT as CONFIG_YEARLY_DISCOUNT } from '@/config/pricing';
import { CancelSubscriptionWizard } from '@/components/manager/subscription/CancelSubscriptionWizard';
import { TrialBanner } from '@/components/manager/subscription/TrialBanner';
import { PaymentOverdueBanner } from '@/components/manager/subscription/PaymentOverdueBanner';
import { StripeInvoicesList } from '@/components/manager/subscription/StripeInvoicesList';
import { useLifecycleState } from '@/hooks/useLifecycleState';
import { useBillingProvider } from '@/hooks/useBillingProvider';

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
  onStepComplete,
  onNextStep,
  showOnboardingCard,
  step,
  isAdminPreview = false,
}: SubscriptionTabProps) {
  const { t, i18n } = useTranslation();
  const isDevMode = companyId === 'DEV_MODE';
  const [plans, setPlans] = useState<PricingPlan[]>(isDevMode ? MOCK_PRICING_PLANS : []);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [vehicleCount, setVehicleCount] = useState(1);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('yearly');
  const [isLoadingPlans, setIsLoadingPlans] = useState(!isDevMode);
  const [isProcessing, setIsProcessing] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [billingDialogOpen, setBillingDialogOpen] = useState(false);
  const [isEditingPlan, setIsEditingPlan] = useState(false);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [trialCancelOpen, setTrialCancelOpen] = useState(false);
  // Stripe cancellation scheduled at period end (set by cancel-subscription via the Stripe sync).
  const [scheduledEnd, setScheduledEnd] = useState<string | null>(null);
  const [isStripeBilled, setIsStripeBilled] = useState(false);
  const [subStatus, setSubStatus] = useState<string | null>(null);
  const [trialEndsAt, setTrialEndsAt] = useState<string | null>(null);
  const [termsError, setTermsError] = useState(false);
  const termsRef = useRef<HTMLButtonElement>(null);
  const loadCancellationState = useCallback(async () => {
    if (!companyId || companyId === 'DEV_MODE') return;
    const { data } = await supabase
      .from('companies')
      .select('cancel_at_period_end, current_period_end, trial_ends_at, subscription_status, stripe_subscription_id')
      .eq('id', companyId)
      .maybeSingle();
    setIsStripeBilled(Boolean(data?.stripe_subscription_id));
    setSubStatus((data?.subscription_status as string | null | undefined) ?? null);
    setTrialEndsAt((data?.trial_ends_at as string | null | undefined) ?? null);
    if (data?.cancel_at_period_end) {
      setScheduledEnd(
        (data.subscription_status === 'trialing' ? (data.trial_ends_at as string | null) : (data.current_period_end as string | null)) ?? null,
      );
    } else {
      setScheduledEnd(null);
    }
  }, [companyId]);
  useEffect(() => {
    void loadCancellationState();
  }, [loadCancellationState]);
  const formatEndDate = (iso: string) => formatBelgianDate(iso, i18n.language);
  const cardState = subscriptionCardState({
    status: subStatus,
    cancelAtPeriodEnd: Boolean(scheduledEnd),
    isStripeBilled,
  });
  const isTrialCard = cardState === 'trial' || cardState === 'trialStopped';
  const [requiresPaymentMethod, setRequiresPaymentMethod] = useState<boolean>(true);

  const { data: billingDetails } = useBillingDetails(isDevMode ? null : companyId);

  const {
    isLoading: isCheckingSubscription,
    subscribed,
    tierName,
    vehicleCount: subVehicleCount,
    billingCycle: subCycle,
    isInternal,
    checkSubscription,
  } = useSubscription(companyId);

  const lifecycle = useLifecycleState(isDevMode ? null : companyId);
  const { provider: billingProvider } = useBillingProvider();
  const billitMode = billingProvider === 'billit';
  const isPaused = lifecycle.userFacingState === 'paused';
  const isCancelled = lifecycle.userFacingState === 'cancelled';
  const hasUnpaidInvoice =
    lifecycle.paymentStatus === 'past_due' || lifecycle.paymentStatus === 'failed';

  const [resuming, setResuming] = useState(false);
  const handleResume = async () => {
    setResuming(true);
    const { data, error } = await supabase.rpc('resume_my_subscription', { _company_id: companyId });
    setResuming(false);
    const result = data as { ok: boolean; reason?: string } | null;
    if (error || !result?.ok) {
      toast.error(
        t('manager.subscription.resumeFailed', 'Hervatten mislukt: {{reason}}', {
          reason: result?.reason ?? error?.message ?? '',
        }),
      );
      return;
    }
    toast.success(t('manager.subscription.resumeSuccess', 'Abonnement hervat.'));
    void lifecycle.refetch();
    void checkSubscription();
  };

  const fmtDate = (iso: string | null) =>
    iso ? new Date(iso).toLocaleDateString('nl-BE', { day: '2-digit', month: '2-digit', year: 'numeric' }) : null;

  useEffect(() => {
    if (isDevMode) return;
    void supabase
      .from('pricing_plans')
      .select('*')
      .eq('is_active', true)
      .order('min_vehicles')
      .then(({ data }) => {
        if (data) setPlans(data);
        setIsLoadingPlans(false);
      });
    // Load requires_payment_method to decide between Stripe vs manual flow
    void supabase
      .from('companies')
      .select('requires_payment_method, selected_plan_id, estimated_vehicles, billing_cycle')
      .eq('id', companyId)
      .maybeSingle()
      .then(({ data }) => {
        const v = (data as { requires_payment_method?: boolean } | null)?.requires_payment_method;
        if (typeof v === 'boolean') setRequiresPaymentMethod(v);
        if (data?.selected_plan_id) {
          setSelectedPlanId(data.selected_plan_id);
          setVehicleCount(Math.max(1, data.estimated_vehicles ?? 1));
          if (data.billing_cycle === 'monthly' || data.billing_cycle === 'yearly') setBillingCycle(data.billing_cycle);
        }
      });
  }, [isDevMode, companyId]);

  const getSelectedPlan = (): PricingPlan | undefined =>
    plans.find((p) => p.id === selectedPlanId);

  const selectedPlan = getSelectedPlan();
  const monthlyTotal = (selectedPlan?.price_per_vehicle ?? TIER_LIST[0].monthly) * vehicleCount;
  const monthlyTotalWithBTW = monthlyTotal * (1 + BTW_RATE);
  const yearlyTotal = monthlyTotal * 12 * (1 - YEARLY_DISCOUNT);
  const yearlyTotalWithBTW = yearlyTotal * (1 + BTW_RATE);

  useEffect(() => {
    if (subscribed) onStepComplete?.();
  }, [subscribed, onStepComplete]);

  const handleActivate = async () => {
    if (!selectedPlan) {
      toast.error(t('manager.subscription.noPlanSelected', 'Selecteer eerst een plan'));
      return;
    }
    if (!termsAccepted) {
      setTermsError(true);
      termsRef.current?.focus();
      return;
    }

    if (isDevMode) {
      toast.success(t('manager.subscription.activatedDemo', 'Abonnement geactiveerd (demo)'));
      onPlanSelected();
      onStepComplete?.();
      return;
    }

    if (!billingDetails?.has_address || !billingDetails?.vat_number) {
      toast.info(
        t(
          'manager.billingDetails.fillFirstFull',
          'Vul eerst alle facturatiegegevens aan (BTW-nummer + adres).',
        ),
      );
      setBillingDialogOpen(true);
      return;
    }

    setIsProcessing(true);

    // Nieuwe klanten (requires_payment_method=true) → Stripe Checkout, abonnement start meteen (geen proef)
    if (requiresPaymentMethod) {
      const tierKey = selectedPlan.name.toLowerCase().replace(/^apex\s+/, '') as
        | 'starter'
        | 'team'
        | 'professional'
        | 'enterprise';
      const { data, error } = await supabase.functions.invoke('create-trial-checkout', {
        body: {
          company_id: companyId,
          tier: tierKey,
          vehicle_count: vehicleCount,
          billing_cycle: billingCycle,
        },
      });
      setIsProcessing(false);

      if (error || !data?.url) {
        const errBody = (error as { context?: { body?: string } } | null)?.context?.body;
        let parsed: { error?: string; missing?: string[] } | null = null;
        try {
          parsed = errBody ? JSON.parse(errBody) : null;
        } catch {
          // ignore
        }
        if (parsed?.error === 'missing_billing_details') {
          toast.error(
            t(
              'manager.billingDetails.errorMissingFields',
              'Ontbrekende facturatievelden: {{fields}}',
              { fields: (parsed.missing ?? []).join(', ') },
            ),
          );
          setBillingDialogOpen(true);
          return;
        }
        toast.error(
          parsed?.error ?? error?.message ?? t('manager.subscription.checkoutFailed', 'Checkout mislukt'),
        );
        return;
      }

      // Redirect naar Stripe Checkout (zelfde tab voor B2B = beste conversie)
      window.location.href = data.url;
      return;
    }

    // Grandfathered klanten → handmatige facturatie (RPC)
    const { error } = await supabase.rpc('activate_manual_subscription', {
      _company_id: companyId,
      _plan_id: selectedPlan.id,
      _vehicle_count: vehicleCount,
      _billing_cycle: billingCycle,
      _terms_version: 'v1',
    });
    setIsProcessing(false);

    if (error) {
      console.error('[ACTIVATE] error', error);
      const msg = error.message?.includes('billing_details_required')
        ? t('manager.billingDetails.errorMissing', 'Vul eerst de facturatiegegevens aan.')
        : error.message;
      toast.error(msg);
      if (error.message?.includes('billing_details_required')) setBillingDialogOpen(true);
      return;
    }

    toast.success(
      t(
        'manager.subscription.activatedManual',
        'Abonnement actief — de factuur wordt manueel verstuurd door ons team.',
      ),
    );
    setIsEditingPlan(false);
    setSelectedPlanId(null);
    setTermsAccepted(false);
    void checkSubscription();
    onPlanSelected();
    onStepComplete?.();
  };

  // Cancellation is now handled by CancelSubscriptionWizard (Sprint 1 retention flow).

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
      {showOnboardingCard && step && !step.isComplete && !subscribed && !isInternal && (
        <OnboardingStepCard
          stepNumber={step.id}
          totalSteps={4}
          title={step.title}
          description={step.description}
          checklist={[
            {
              label: t('manager.subscription.checklistActivated'),
              isComplete: subscribed || hasSelectedPlan,
            },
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

      {!isDevMode && <PaymentOverdueBanner companyId={companyId} />}
      {!isDevMode && cardState !== 'trialStopped' && (
        <TrialBanner companyId={companyId} onStopTrial={() => setTrialCancelOpen(true)} cancelScheduledFor={scheduledEnd} />
      )}


      {isInternal ? (
        <Card className="border-amber-500/30 bg-amber-500/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Crown className="h-5 w-5 text-amber-500" />
              {t('manager.subscription.internalAccount')}
              <Badge className="ml-2 bg-amber-500 text-amber-950">
                {t('manager.subscription.unlimited')}
              </Badge>
            </CardTitle>
            <CardDescription>{t('manager.subscription.internalDescription')}</CardDescription>
          </CardHeader>
        </Card>
      ) : isPaused && !isEditingPlan ? (
        <Card className="border-orange-500/30 bg-orange-500/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <PauseCircle className="h-5 w-5 text-orange-500" />
              {t('manager.subscription.pausedTitle', 'Abonnement gepauzeerd')}
              <Badge className="ml-2 bg-orange-500 text-white">
                {t('manager.subscription.pausedBadge', 'Pauze')}
              </Badge>
            </CardTitle>
            <CardDescription>
              {t(
                'manager.subscription.pausedDescription',
                'Je facturatie staat tijdelijk stil en chauffeurs kunnen geen nieuwe ritten registreren. Je gegevens en instellingen blijven volledig bewaard.',
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {lifecycle.currentPeriodEnd ? (
              <div className="p-3 rounded-lg bg-muted/50 text-sm">
                <span className="text-muted-foreground">
                  {t('manager.subscription.pausedUntil', 'Automatisch hervat op')}{' '}
                </span>
                <span className="font-semibold">{fmtDate(lifecycle.currentPeriodEnd)}</span>
              </div>
            ) : (
              <div className="p-3 rounded-lg bg-muted/50 text-sm text-muted-foreground">
                {t('manager.subscription.pausedNoDate', 'Er staat geen automatische hervatdatum gepland. Hervat handmatig via onderstaande knop wanneer je weer wil starten.')}
              </div>
            )}
            {!isAdminPreview && (
              <Button className="w-full" onClick={handleResume} disabled={resuming}>
                {resuming ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Play className="h-4 w-4 mr-2" />
                )}
                {t('manager.subscription.resumeNow', 'Hervat abonnement nu')}
              </Button>
            )}
          </CardContent>
        </Card>
      ) : isCancelled && !isEditingPlan ? (
        <Card className="border-destructive/30 bg-destructive/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <XCircle className="h-5 w-5 text-destructive" />
              {t('manager.subscription.cancelledTitle', 'Abonnement opgezegd')}
            </CardTitle>
            <CardDescription>
              {t(
                'manager.subscription.cancelledDescription',
                'Je behoudt toegang tot het einde van de lopende facturatieperiode. Daarna stopt de ritregistratie en bewaren we je gegevens 12 maanden voor compliance-doeleinden.',
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {lifecycle.currentPeriodEnd ? (
              <div className="p-3 rounded-lg bg-muted/50 text-sm">
                <span className="text-muted-foreground">
                  {t('manager.subscription.accessUntil', 'Toegang tot')}{' '}
                </span>
                <span className="font-semibold">{fmtDate(lifecycle.currentPeriodEnd)}</span>
              </div>
            ) : (
              <div className="p-3 rounded-lg bg-muted/50 text-sm text-muted-foreground">
                {t('manager.subscription.accessUnknown', 'De exacte einddatum van je toegang is niet bekend. Ons team neemt contact op om alles correct af te ronden.')}
              </div>
            )}
            {!isAdminPreview && (
              <Button
                variant="outline"
                className="w-full"
                onClick={() => {
                  setIsEditingPlan(true);
                  setSelectedPlanId(null);
                  setTermsAccepted(false);
                }}
              >
                <Rocket className="h-4 w-4 mr-2" />
                {t('manager.subscription.reactivate', 'Opnieuw activeren')}
              </Button>
            )}
          </CardContent>
        </Card>
      ) : subscribed && !isEditingPlan ? (
        <Card className={isTrialCard ? 'border-amber-500/40 bg-amber-500/5' : 'border-green-500/30 bg-green-500/5'} data-testid="subscription-card" data-state={cardState}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {isTrialCard ? <Clock className="h-5 w-5 text-amber-600" /> : <CheckCircle2 className="h-5 w-5 text-green-500" />}
              {cardState === 'trial'
                ? t('manager.subscription.trialSubscriptionTitle', 'Proefabonnement')
                : cardState === 'trialStopped'
                  ? t('manager.subscription.trialStoppedTitle', 'Proef gestopt')
                  : t('manager.subscription.subscriptionActive')}
              {tierName && <Badge className={`ml-2 ${isTrialCard ? 'bg-amber-500' : 'bg-green-500'}`}>{tierName}</Badge>}
            </CardTitle>
            <CardDescription>
              {cardState === 'trial'
                ? trialEndsAt
                  ? t('manager.subscription.trialSubscriptionText', 'Uw gratis proef loopt tot {{date}}. Op die dag volgt de eerste afschrijving via uw geregistreerde betaalmethode.', { date: formatEndDate(trialEndsAt) })
                  : t('manager.subscription.trialSubscriptionTextNoDate', 'Uw gratis proef loopt. Na de proef volgt de eerste afschrijving via uw geregistreerde betaalmethode.')
                : cardState === 'trialStopped'
                  ? t('manager.subscription.trialStoppedText', 'Uw proef eindigt op {{date}}. Er wordt niets afgeschreven.', { date: formatEndDate(scheduledEnd as string) })
                  : cardState === 'activeCancelling'
                    ? t('manager.subscription.cancellingDescription', 'U heeft opgezegd. Er volgt geen nieuwe afschrijving meer.')
                    : isStripeBilled
                ? t(
                    'manager.subscription.activeStripeDescription',
                    'Uw abonnement is actief. U betaalt automatisch via uw geregistreerde betaalmethode en ontvangt elke factuur per e-mail.',
                  )
                : t(
                    'manager.subscription.activeManualDescription',
                    'Uw abonnement is actief. Facturatie verloopt manueel via ons team — u ontvangt de factuur per e-mail.',
                  )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                <Car className="h-5 w-5 text-primary" />
                <div>
                  <p className="text-sm text-muted-foreground">
                    {t('manager.subscription.vehicles')}
                  </p>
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
                <FileText className="h-5 w-5 text-primary" />
                <div>
                  <p className="text-sm text-muted-foreground">
                    {t('manager.subscription.billingCycle', 'Facturatie')}
                  </p>
                  <p className="font-semibold capitalize">
                    {subCycle === 'yearly'
                      ? t('manager.subscription.yearly')
                      : t('manager.subscription.monthly')}
                  </p>
                </div>
              </div>
            </div>
            {scheduledEnd && cardState !== 'trialStopped' && (
              <Alert data-testid="cancel-scheduled">
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>{t('manager.subscription.cancelScheduledTitle', 'Opgezegd')}</AlertTitle>
                <AlertDescription>
                  {t('manager.subscription.cancelScheduledText', 'Uw abonnement loopt tot {{date}}. Daarna wordt niets meer afgeschreven.', { date: formatEndDate(scheduledEnd) })}
                </AlertDescription>
              </Alert>
            )}
            {!isAdminPreview && !scheduledEnd && (
              <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => {
                    setIsEditingPlan(true);
                    setSelectedPlanId(null);
                    setTermsAccepted(false);
                    if (subCycle === 'monthly' || subCycle === 'yearly') {
                      setBillingCycle(subCycle);
                    }
                  }}
                >
                  <Pencil className="h-4 w-4 mr-2" />
                  {t('manager.subscription.changePlan', 'Plan wijzigen')}
                </Button>
                <Button
                  variant="outline"
                  className="flex-1 text-destructive hover:text-destructive"
                  onClick={() => {
                    if (hasUnpaidInvoice) {
                      toast.error(
                        t(
                          'manager.subscription.cancelBlockedUnpaid',
                          'Je kan niet opzeggen zolang er een openstaande factuur is. Voer eerst de betaling uit.',
                        ),
                      );
                      return;
                    }
                    setCancelDialogOpen(true);
                  }}
                  disabled={hasUnpaidInvoice}
                  title={hasUnpaidInvoice ? t('manager.subscription.cancelBlockedUnpaidTooltip', 'Eerst openstaande factuur betalen') : undefined}
                >
                  <XCircle className="h-4 w-4 mr-2" />
                  {t('manager.subscription.cancelSubscription', 'Abonnement annuleren')}
                </Button>
              </div>
            )}
            {hasUnpaidInvoice && (
              <Alert variant="destructive" className="mt-3">
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>
                  {t('manager.subscription.unpaidInvoiceTitle', 'Openstaande factuur')}
                </AlertTitle>
                <AlertDescription>
                  {t(
                    'manager.subscription.unpaidInvoiceDescription',
                    'Er staat nog een factuur open. Werk je betaling bij voor je kan pauzeren of opzeggen.',
                  )}
                </AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>

      ) : isAdminPreview ? (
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
        <Card className="border-primary/30 bg-primary/5">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Rocket className="h-5 w-5 text-primary" />
                <CardTitle>
                  {isEditingPlan
                    ? t('manager.subscription.changePlan', 'Plan wijzigen')
                    : t('manager.subscription.chooseSubscription')}
                </CardTitle>
              </div>
              {isEditingPlan && (
                <Button variant="ghost" size="sm" onClick={() => setIsEditingPlan(false)}>
                  {t('common.cancel', 'Annuleren')}
                </Button>
              )}
            </div>
            <CardDescription>
              {billitMode
                ? t(
                    'manager.subscription.billitTrialNotice',
                    'Onboarding via Billit. Contacteer support om uw abonnement te activeren — facturatie volgt via Billit-Peppol.',
                  )
                : requiresPaymentMethod
                ? t(
                    'manager.subscription.stripeTrialNotice',
                    'Voeg uw betaalmethode toe (SEPA-domiciliëring of kaart). Uw abonnement start meteen; de eerste afschrijving gebeurt bij de start.',
                  )
                : t(
                    'manager.subscription.manualBillingNotice',
                    'Geen online betaling — u activeert direct en wij sturen u manueel een factuur.',
                  )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <Alert>
              <FileText className="h-4 w-4" />
              <AlertTitle>
                {billitMode
                  ? t('manager.subscription.billitTrialTitle', 'Activatie via Billit')
                  : requiresPaymentMethod
                  ? t('manager.subscription.stripeTrialTitle', 'Automatische betaling')
                  : t('manager.subscription.manualBillingTitle', 'Manuele facturatie')}
              </AlertTitle>
              <AlertDescription>
                {billitMode
                  ? t(
                      'manager.subscription.billitTrialExplain',
                      'Online checkout is uitgeschakeld. Contacteer support — uw eerste factuur wordt aangemaakt en via Billit-Peppol verstuurd naar uw facturatieadres.',
                    )
                  : requiresPaymentMethod
                  ? t(
                      'manager.subscription.stripeTrialExplain',
                      'U registreert een SEPA-domiciliëring of kredietkaart via een beveiligde betaalpagina. De eerste periode wordt meteen afgeschreven; daarna ontvangt u automatisch elke factuur per e-mail (PDF).',
                    )
                  : t(
                      'manager.subscription.manualBillingExplain',
                      'U start meteen. Onze administratie maakt een factuur op en stuurt die per e-mail of Peppol naar de facturatiegegevens die u hebt opgegeven.',
                    )}
              </AlertDescription>
            </Alert>



            <div className="flex items-center justify-center gap-4 p-4 rounded-lg bg-muted/50">
              <span className={cn('text-sm font-medium', billingCycle === 'monthly' && 'text-primary')}>
                {t('manager.subscription.monthly')}
              </span>
              <Switch
                checked={billingCycle === 'yearly'}
                onCheckedChange={(c) => setBillingCycle(c ? 'yearly' : 'monthly')}
              />
              <span className={cn('text-sm font-medium', billingCycle === 'yearly' && 'text-primary')}>
                {t('manager.subscription.yearly')}
                <Badge className="ml-2 bg-green-500 text-white">-10%</Badge>
              </span>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {plans.map((plan) => {
                const isSelected = selectedPlan?.id === plan.id;
                const tierLabel = plan.max_vehicles
                  ? plan.min_vehicles === plan.max_vehicles
                    ? t('manager.pricing.vehiclesSingular', { count: plan.min_vehicles })
                    : t('manager.pricing.vehiclesRange', {
                        min: plan.min_vehicles,
                        max: plan.max_vehicles,
                      })
                  : t('manager.pricing.vehiclesPlus', { min: plan.min_vehicles });

                return (
                  <button
                    type="button"
                    key={plan.id}
                    onClick={() => {
                      setSelectedPlanId(plan.id);
                      setVehicleCount(plan.min_vehicles);
                    }}
                    className={cn(
                      'relative rounded-lg border-2 p-4 transition-all text-left cursor-pointer hover:border-primary/60',
                      isSelected
                        ? 'border-primary bg-primary/10 shadow-lg'
                        : 'border-border bg-card opacity-70 hover:opacity-100',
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
                      €{formatPrice(plan.price_per_vehicle, i18n.language)}
                      <span className="text-xs font-normal text-muted-foreground">
                        /{t('manager.pricing.perVehicle')}
                      </span>
                    </p>
                  </button>
                );
              })}
            </div>


            {selectedPlan && (
              <div className="rounded-lg p-4 bg-muted/50 space-y-2">
                <div className="flex justify-between items-baseline">
                  <span className="text-sm text-muted-foreground">
                    {billingCycle === 'yearly'
                      ? t('manager.subscription.yearlyTotal', 'Jaarlijks totaal (incl. BTW)')
                      : t('manager.subscription.monthlyTotal', 'Maandelijks totaal (incl. BTW)')}
                  </span>
                  <span className="text-2xl font-bold">
                    €
                    {billingCycle === 'yearly'
                      ? formatPrice(yearlyTotalWithBTW, i18n.language)
                      : formatPrice(monthlyTotalWithBTW, i18n.language)}
                  </span>
                </div>
              </div>
            )}

            <div className={`flex items-start gap-3 p-4 rounded-lg border bg-card ${termsError ? 'border-destructive' : ''}`}>
              <Checkbox
                id="terms"
                ref={termsRef}
                checked={termsAccepted}
                aria-invalid={termsError || undefined}
                aria-describedby={termsError ? 'terms-error' : undefined}
                onCheckedChange={(c) => {
                  setTermsAccepted(c === true);
                  if (c === true) setTermsError(false);
                }}
              />
              <label htmlFor="terms" className="text-sm cursor-pointer">
                {requiresPaymentMethod
                  ? t(
                      'manager.subscription.acceptTermsStripe',
                      'Ik ga akkoord met de voorwaarden en bevestig dat de facturatiegegevens (BTW-nummer + adres) correct zijn. Bij de start wordt de eerste periode afgeschreven en ontvang ik een Peppol-factuur.',
                    )
                  : t(
                      'manager.subscription.acceptTerms',
                      'Ik ga akkoord met de voorwaarden en bevestig dat de facturatiegegevens correct zijn. Ik weet dat de factuur manueel verstuurd wordt.',
                    )}
              </label>
            </div>
            {termsError && (
              <p id="terms-error" role="alert" className="-mt-2 text-sm text-destructive" data-testid="terms-error">
                {t('manager.subscription.termsRequiredHint', 'Vink eerst de voorwaarden aan.')}
              </p>
            )}

            {billitMode && !subscribed && (
              <Alert variant="destructive" className="mb-2">
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>Online checkout tijdelijk niet beschikbaar</AlertTitle>
                <AlertDescription>
                  Facturatie loopt momenteel via Billit. Contacteer support om je abonnement te activeren.
                </AlertDescription>
              </Alert>
            )}

            <Button
              onClick={handleActivate}
              disabled={!selectedPlan || isProcessing || (billitMode && !subscribed)}
              className="w-full"
              size="lg"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  {requiresPaymentMethod
                    ? t('manager.subscription.redirectingStripe', 'Doorsturen naar Stripe…')
                    : t('common.saving')}
                </>
              ) : (
                <>
                  <Check className="h-4 w-4 mr-2" />
                  {requiresPaymentMethod
                    ? t('manager.subscription.startTrialNow', 'Abonnement starten')
                    : t('manager.subscription.activateNow', 'Activeer abonnement')}
                </>
              )}
            </Button>
            {requiresPaymentMethod && !billitMode && (
              <p className="text-center text-sm text-muted-foreground" data-testid="trial-reassurance">
                {t('manager.subscription.chargeToday', 'De eerste afschrijving gebeurt vandaag via uw betaalmethode. Opzeggen kan altijd via Abonnement; de opzegging gaat in op het einde van de betaalde periode.')}
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {!isDevMode && subscribed && requiresPaymentMethod && (
        <StripeInvoicesList companyId={companyId} />
      )}



      <BillingDetailsDialog
        open={billingDialogOpen}
        onOpenChange={setBillingDialogOpen}
        companyId={companyId}
        onSaved={() => {
          setBillingDialogOpen(false);
        }}
      />

      <CancelSubscriptionWizard
        open={cancelDialogOpen}
        onOpenChange={setCancelDialogOpen}
        companyId={companyId}
        isDevMode={isDevMode}
        onCancelled={() => {
          setIsEditingPlan(false);
          void loadCancellationState();
          void checkSubscription();
        }}
      />
      <CancelSubscriptionWizard
        open={trialCancelOpen}
        onOpenChange={setTrialCancelOpen}
        companyId={companyId}
        isDevMode={isDevMode}
        mode="trial"
        onCancelled={() => {
          void loadCancellationState();
          void checkSubscription();
        }}
      />
    </div>

  );
}
