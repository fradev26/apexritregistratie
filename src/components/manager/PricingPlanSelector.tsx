import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Check, Car, Users, CreditCard, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PricingPlanSelectorProps {
  companyId: string;
  onPlanSelected: () => void;
}

interface PricingPlan {
  id: string;
  name: string;
  min_vehicles: number;
  max_vehicles: number | null;
  price_per_vehicle: number;
}

// Mock pricing plans for dev mode
const MOCK_PRICING_PLANS: PricingPlan[] = [
  { id: '1', name: 'Starter', min_vehicles: 1, max_vehicles: 1, price_per_vehicle: 69.95 },
  { id: '2', name: 'Team', min_vehicles: 2, max_vehicles: 5, price_per_vehicle: 59.95 },
  { id: '3', name: 'Professional', min_vehicles: 6, max_vehicles: 10, price_per_vehicle: 49.95 },
  { id: '4', name: 'Enterprise', min_vehicles: 11, max_vehicles: null, price_per_vehicle: 39.95 },
];

const BTW_RATE = 0.21;

export function PricingPlanSelector({ companyId, onPlanSelected }: PricingPlanSelectorProps) {
  const { t } = useTranslation();
  const isDevMode = companyId === 'DEV_MODE';
  const [plans, setPlans] = useState<PricingPlan[]>(isDevMode ? MOCK_PRICING_PLANS : []);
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
    }
    setIsLoading(false);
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
      // Save plan selection to database (no Stripe checkout yet)
      const { error } = await supabase.from('companies').update({
        selected_plan_id: selectedPlan.id,
        estimated_vehicles: vehicleCount,
        plan_selected_at: new Date().toISOString()
      }).eq('id', companyId);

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
          {t('manager.pricing.description')}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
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
            <strong>{t('manager.pricing.tipLabel')}</strong> {t('manager.pricing.tipText')}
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
              {t('manager.pricing.selectPlan')}
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}
