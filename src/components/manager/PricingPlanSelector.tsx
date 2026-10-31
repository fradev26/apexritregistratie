import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Check, Car, Users, CreditCard, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PricingPlanSelectorProps {
  companyId: string;
  onPlanSelected: () => void;
  billingRemediation?: boolean;
}

interface PricingPlan {
  id: string;
  name: string;
  min_vehicles: number;
  max_vehicles: number | null;
  price_per_vehicle: number;
}

// Mock pricing plans for dev mode — derived from central config
import { TIER_LIST } from '@/config/pricing';
const MOCK_PRICING_PLANS: PricingPlan[] = TIER_LIST.map((t, idx) => ({
  id: String(idx + 1),
  name: t.key.charAt(0).toUpperCase() + t.key.slice(1),
  min_vehicles: t.minVehicles,
  max_vehicles: t.maxVehicles,
  price_per_vehicle: t.monthly,
}));

const BTW_RATE = 0.21;

export function PricingPlanSelector({ companyId, onPlanSelected, billingRemediation = false }: PricingPlanSelectorProps) {
  const { t } = useTranslation();
  const isDevMode = companyId === 'DEV_MODE';
  const [plans, setPlans] = useState<PricingPlan[]>(isDevMode ? MOCK_PRICING_PLANS : []);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [vehicleCount, setVehicleCount] = useState(1);
  const [isLoading, setIsLoading] = useState(!isDevMode);
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    if (!isDevMode) {
      fetchPlans();
    }
  }, [isDevMode]);

  const fetchPlans = async () => {
    const { data, error } = await supabase
      .from('pricing_plans')
      .select('*')
      .eq('is_active', true)
      .order('min_vehicles');

    if (error) {
      toast.error(t('manager.pricing.loadError'));
    } else {
      setPlans(data || []);
      if (billingRemediation) {
        const [{ data: company }, { count }] = await Promise.all([
          supabase.from('companies').select('selected_plan_id, manual_plan_id, billing_plan_name').eq('id', companyId).maybeSingle(),
          supabase.from('vehicles').select('id', { count: 'exact', head: true }).eq('company_id', companyId).eq('status', 'active'),
        ]);
        const quantity = Math.max(1, count ?? 0);
        const current = (data || []).find(p => p.id === company?.selected_plan_id || p.id === company?.manual_plan_id || p.name === company?.billing_plan_name);
        const fallback = (data || []).find(p => quantity >= p.min_vehicles && (p.max_vehicles == null || quantity <= p.max_vehicles));
        setSelectedPlanId(current?.id ?? fallback?.id ?? data?.[0]?.id ?? null);
        setVehicleCount(quantity);
      }
    }
    setIsLoading(false);
  };

  const getSelectedPlan = (): PricingPlan | undefined =>
    plans.find((p) => p.id === selectedPlanId);

  const selectedPlan = getSelectedPlan();
  const monthlyTotal = selectedPlan ? vehicleCount * selectedPlan.price_per_vehicle : 0;
  const monthlyTotalWithBTW = monthlyTotal * (1 + BTW_RATE);

  const handleConfirm = async () => {
    if (!selectedPlan) return;

    if (isDevMode) {
      toast.success(t('manager.pricing.planSelectedDemo'));
      onPlanSelected();
      return;
    }

    setIsProcessing(true);
    try {
      if (billingRemediation) {
        const tier = selectedPlan.name.toLowerCase().replace(/^apex\s+/, '');
        const { data, error } = await supabase.functions.invoke('create-trial-checkout', { body: { company_id: companyId, tier, vehicle_count: vehicleCount, billing_cycle: 'monthly', without_trial: true } });
        if (error || !data?.url) { toast.error(t('billingGate.checkoutError')); return; }
        window.location.assign(data.url);
        return;
      }
      // Save plan selection to database (no Stripe checkout yet)
      // Beschermd veld: enkel via de servercontrole (select_plan)
      const { error } = await (supabase.rpc as any)('select_plan', {
        p_company_id: companyId,
        p_plan_id: selectedPlan.id,
        p_vehicle_count: vehicleCount,
      });

      if (error) {
        throw new Error(error.message);
      }

      toast.success(t('manager.pricing.planSelected'));
      onPlanSelected();
    } catch (error) {
      console.error('Plan selection error:', error);
      toast.error(t('manager.pricing.saveError'));
    } finally {
      setIsProcessing(false);
    }
  };

  if (isLoading) {
    return (
      <Card className="mt-6">
        <CardContent className="py-8 text-center">
          <Loader2 className="h-6 w-6 animate-spin mx-auto" />
          <p className="mt-2">{t('common.loading')}</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="mt-6 border-primary/30 bg-primary/5">
      <CardHeader>
        <div className="flex items-center gap-2">
          <CreditCard className="h-5 w-5 text-primary" />
          <CardTitle>{t('manager.pricing.title')}</CardTitle>
        </div>
        <CardDescription>
          {t(billingRemediation ? 'billingGate.noTrial' : 'manager.pricing.description')}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Pricing Tiers (clickable) */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {plans.map((plan) => {
            const isSelected = selectedPlan?.id === plan.id;
            const tierLabel = plan.max_vehicles 
              ? plan.min_vehicles === plan.max_vehicles 
                ? t('manager.pricing.vehiclesSingular', { count: plan.min_vehicles })
                : t('manager.pricing.vehiclesRange', { min: plan.min_vehicles, max: plan.max_vehicles })
              : t('manager.pricing.vehiclesPlus', { min: plan.min_vehicles });

            return (
              <Button
                type="button"
                key={plan.id}
                onClick={() => {
                  setSelectedPlanId(plan.id);
                  setVehicleCount(plan.min_vehicles);
                }}
                variant="outline"
                className={cn(
                  "relative h-auto block rounded-lg border-2 p-4 transition-all text-left cursor-pointer hover:border-primary/60",
                  isSelected
                    ? "border-primary bg-primary/10 shadow-lg"
                    : "border-border bg-card opacity-70 hover:opacity-100"
                )}
              >
                {isSelected && (
                  <Badge className="absolute -top-2 -right-2 bg-primary">
                    <Check className="h-3 w-3 mr-1" />
                    {t(billingRemediation ? 'common.selected' : 'manager.pricing.active', '✓')}
                  </Badge>
                )}
                <h4 className="font-semibold text-sm">{plan.name}</h4>
                <p className="text-xs text-muted-foreground mt-1">{tierLabel}</p>
                <p className="text-lg font-bold mt-2">
                  €{plan.price_per_vehicle.toFixed(2)}
                  <span className="text-xs font-normal text-muted-foreground">/{t('manager.pricing.perVehicle')}</span>
                </p>
              </Button>
            );
          })}
        </div>


        {billingRemediation && <Input type="number" min={1} max={999} value={vehicleCount} aria-label={t('billingGate.vehicleCount')} onChange={event => setVehicleCount(Math.max(1, Math.min(999, Number(event.target.value) || 1)))} />}

        {/* Cost Calculation */}
        {selectedPlan && (
          <div className="rounded-lg bg-muted/50 p-4 space-y-2">
            <h4 className="font-medium">{t('manager.pricing.estimatedCosts')}</h4>
            <div className="flex justify-between items-baseline">
              <span className="text-sm text-muted-foreground">
                {t('manager.pricing.vehicleCount', { count: vehicleCount })} × €{selectedPlan.price_per_vehicle.toFixed(2)}
              </span>
              <span className="text-xl font-bold">
                €{monthlyTotal.toFixed(2)}
                <span className="text-sm font-normal text-muted-foreground ml-1">{t('manager.pricing.exclVat')}</span>
              </span>
            </div>
            <div className="flex justify-between items-baseline border-t pt-2 mt-2">
              <span className="text-sm text-muted-foreground">{t('manager.pricing.inclVat')}</span>
              <span className="text-lg font-semibold text-muted-foreground">
                €{monthlyTotalWithBTW.toFixed(2)}
              </span>
            </div>
          </div>
        )}

        {/* Info Note */}
        <div className="flex items-start gap-2 text-sm text-muted-foreground bg-muted/30 rounded-lg p-3">
          <Users className="h-4 w-4 mt-0.5 shrink-0" />
          <p>
            {billingRemediation ? t('billingGate.noTrial') : <><strong>{t('manager.pricing.tipLabel')}</strong> {t('manager.pricing.tipText')}</>}
          </p>
        </div>

        {/* Confirm Button */}
        <Button
          onClick={handleConfirm}
          disabled={!selectedPlan || isProcessing}
          className="w-full"
          size="lg"
        >
          {isProcessing ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              {t('common.saving')}
            </>
          ) : (
            <>
              <Check className="h-4 w-4 mr-2" />
              {t(billingRemediation ? 'billingGate.checkout' : 'manager.pricing.selectPlan')}
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}
