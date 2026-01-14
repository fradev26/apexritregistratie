import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Check, Car, Users, CreditCard, Loader2, ExternalLink } from 'lucide-react';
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
      toast.error('Kon prijsplannen niet laden');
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
      toast.success('Plan geselecteerd (demo modus)');
      onPlanSelected();
      return;
    }

    setIsProcessing(true);
    
    try {
      // Call Stripe checkout
      const { data, error } = await supabase.functions.invoke('create-checkout', {
        body: { vehicleCount, companyId },
      });

      if (error) {
        throw new Error(error.message);
      }

      if (data?.url) {
        // Open Stripe checkout in new tab
        window.open(data.url, '_blank');
        toast.info('Stripe checkout geopend in een nieuw tabblad');
      }
    } catch (error) {
      console.error('Checkout error:', error);
      toast.error('Kon checkout niet starten. Probeer het opnieuw.');
    } finally {
      setIsProcessing(false);
    }
  };

  if (isLoading) {
    return (
      <Card className="mt-6">
        <CardContent className="py-8 text-center">
          <Loader2 className="h-6 w-6 animate-spin mx-auto" />
          <p className="mt-2">Laden...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="mt-6 border-primary/30 bg-primary/5">
      <CardHeader>
        <div className="flex items-center gap-2">
          <CreditCard className="h-5 w-5 text-primary" />
          <CardTitle>Kies uw abonnement</CardTitle>
        </div>
        <CardDescription>
          Selecteer het aantal voertuigen om uw maandelijkse kosten te berekenen. 
          U wordt doorgestuurd naar Stripe voor veilige betaling.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Vehicle Slider */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium flex items-center gap-2">
              <Car className="h-4 w-4" />
              Hoeveel voertuigen heeft u?
            </label>
            <span className="text-2xl font-bold text-primary">
              {vehicleCount} {vehicleCount === 1 ? 'voertuig' : 'voertuigen'}
            </span>
          </div>
          <Slider
            value={[vehicleCount]}
            onValueChange={(value) => setVehicleCount(value[0])}
            min={1}
            max={25}
            step={1}
            className="py-4"
          />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>1</span>
            <span>5</span>
            <span>10</span>
            <span>15</span>
            <span>20</span>
            <span>25+</span>
          </div>
        </div>

        {/* Pricing Tiers */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {plans.map((plan) => {
            const isSelected = selectedPlan?.id === plan.id;
            const tierLabel = plan.max_vehicles 
              ? plan.min_vehicles === plan.max_vehicles 
                ? `${plan.min_vehicles} voertuig`
                : `${plan.min_vehicles}-${plan.max_vehicles} voertuigen`
              : `${plan.min_vehicles}+ voertuigen`;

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
                    Actief
                  </Badge>
                )}
                <h4 className="font-semibold text-sm">{plan.name}</h4>
                <p className="text-xs text-muted-foreground mt-1">{tierLabel}</p>
                <p className="text-lg font-bold mt-2">
                  €{plan.price_per_vehicle.toFixed(2)}
                  <span className="text-xs font-normal text-muted-foreground">/voertuig</span>
                </p>
              </div>
            );
          })}
        </div>

        {/* Cost Calculation */}
        {selectedPlan && (
          <div className="rounded-lg bg-muted/50 p-4 space-y-2">
            <h4 className="font-medium">Uw geschatte maandelijkse kosten:</h4>
            <div className="flex justify-between items-baseline">
              <span className="text-sm text-muted-foreground">
                {vehicleCount} {vehicleCount === 1 ? 'voertuig' : 'voertuigen'} × €{selectedPlan.price_per_vehicle.toFixed(2)}
              </span>
              <span className="text-xl font-bold">
                €{monthlyTotal.toFixed(2)}
                <span className="text-sm font-normal text-muted-foreground ml-1">excl. BTW</span>
              </span>
            </div>
            <div className="flex justify-between items-baseline border-t pt-2 mt-2">
              <span className="text-sm text-muted-foreground">Incl. 21% BTW</span>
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
            <strong>Tip:</strong> Meerdere chauffeurs kunnen hetzelfde voertuig delen zonder extra kosten. 
            U betaalt alleen per voertuig, niet per chauffeur.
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
              Checkout voorbereiden...
            </>
          ) : (
            <>
              <ExternalLink className="h-4 w-4 mr-2" />
              Ga naar betaling
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}
