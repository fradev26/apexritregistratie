import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Check, Sparkles, ArrowRight, Users, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";

interface PricingSectionProps {
  onScrollToForm: () => void;
}

const planKeys = ['starter', 'team', 'professional', 'enterprise'] as const;
const planPrices = [69.95, 59.95, 49.95, 39.95];
const planRecommended = [false, true, false, false];

// USP Highlight Banner Component
const USPHighlightBanner = () => {
  const { t } = useTranslation();
  
  return (
    <div className="bg-primary/10 border border-primary/20 rounded-xl p-6 mb-8">
      <div className="flex items-start gap-4">
        <div className="bg-primary/20 rounded-full p-3 flex-shrink-0">
          <Users className="w-6 h-6 text-primary" />
        </div>
        <div>
          <h3 className="text-lg font-bold text-primary mb-1">
            💡 {t('pricing.uspHighlight.title')}
          </h3>
          <p className="text-foreground/80">
            {t('pricing.uspHighlight.description')}
          </p>
          <div className="flex items-center gap-2 mt-3 text-sm text-primary font-medium">
            <Check className="w-4 h-4" />
            <span>{t('pricing.uspHighlight.feature')}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

// Comparison Block Component
const ComparisonBlock = () => {
  const { t } = useTranslation();
  
  return (
    <div className="bg-muted/50 border border-border rounded-xl p-6 mb-8">
      <div className="flex items-center gap-2 mb-4">
        <ShieldCheck className="w-5 h-5 text-primary" />
        <h3 className="text-lg font-bold">{t('pricing.comparison.title')}</h3>
      </div>
      
      <p className="text-sm text-muted-foreground mb-4">
        {t('pricing.comparison.scenario', { drivers: 2 })}
      </p>
      
      <div className="grid grid-cols-2 gap-4 mb-4">
        {/* Per Driver Column */}
        <div className="bg-background border border-border rounded-lg p-4 text-center">
          <p className="text-sm font-medium text-muted-foreground mb-1">
            {t('pricing.comparison.perDriver')}
          </p>
          <p className="text-xs text-muted-foreground mb-2">
            {t('pricing.comparison.perDriverSubtitle')}
          </p>
          <p className="text-xl font-bold text-foreground">
            {t('pricing.comparison.calculation', { count: 2, total: 80 })}
          </p>
        </div>
        
        {/* Per Vehicle Column */}
        <div className="bg-primary/10 border-2 border-primary rounded-lg p-4 text-center relative">
          <div className="absolute -top-2 left-1/2 -translate-x-1/2">
            <Badge className="bg-primary text-primary-foreground text-xs">
              ✓ {t('pricing.comparison.savings', { amount: 10 })}
            </Badge>
          </div>
          <p className="text-sm font-medium text-primary mb-1 mt-2">
            {t('pricing.comparison.perVehicleTitle')}
          </p>
          <p className="text-xs text-muted-foreground mb-2">
            {t('pricing.comparison.perVehicleSubtitle')}
          </p>
          <p className="text-xl font-bold text-primary">
            {t('pricing.comparison.ourPrice')}
          </p>
        </div>
      </div>
      
      <div className="text-sm text-muted-foreground space-y-1">
        <p>• {t('pricing.comparison.with3Drivers')}</p>
        <p>• {t('pricing.comparison.with4Drivers')}</p>
      </div>
    </div>
  );
};

const PricingSection = ({ onScrollToForm }: PricingSectionProps) => {
  const { t } = useTranslation();
  const [isYearly, setIsYearly] = useState(false);
  const [vehicleCount, setVehicleCount] = useState([5]);

  const yearlyDiscount = 0.10; // 10% discount

  const getPrice = (monthlyPrice: number) => {
    if (isYearly) {
      return monthlyPrice * (1 - yearlyDiscount);
    }
    return monthlyPrice;
  };

  const calculateTotalPrice = () => {
    const count = vehicleCount[0];
    let pricePerVehicle: number;
    
    if (count === 1) pricePerVehicle = 69.95;
    else if (count <= 5) pricePerVehicle = 59.95;
    else if (count <= 10) pricePerVehicle = 49.95;
    else pricePerVehicle = 39.95;
    
    const monthlyTotal = pricePerVehicle * count;
    const yearlyTotal = monthlyTotal * 12 * (1 - yearlyDiscount);
    
    return {
      monthly: monthlyTotal,
      yearly: yearlyTotal,
      pricePerVehicle,
      savings: monthlyTotal * 12 * yearlyDiscount,
    };
  };

  const totalPrice = calculateTotalPrice();

  const plans = planKeys.map((key, index) => ({
    name: t(`pricing.plans.${key}.name`),
    vehicles: t(`pricing.plans.${key}.vehicles`),
    monthlyPrice: planPrices[index],
    features: t(`pricing.plans.${key}.features`, { returnObjects: true }) as string[],
    recommended: planRecommended[index],
  }));

  return (
    <section id="pricing" className="py-24 px-6 bg-gradient-to-b from-background to-muted/30">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8 section-highlight">
          <Badge variant="outline" className="mb-4">
            {t('pricing.badge')}
          </Badge>
          <h2 className="text-3xl md:text-4xl font-bold mb-4">
            {t('pricing.title')}
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto mb-6">
            {t('pricing.subtitle')}
          </p>
        </div>

        {/* USP Highlight Banner */}
        <USPHighlightBanner />
        
        {/* Yearly toggle */}
        <div className="flex items-center justify-center gap-3 mb-8">
          <span className={`text-sm ${!isYearly ? "text-foreground font-medium" : "text-muted-foreground"}`}>
            {t('pricing.monthly')}
          </span>
          <Switch
            checked={isYearly}
            onCheckedChange={setIsYearly}
            className="data-[state=checked]:bg-primary"
          />
          <span className={`text-sm ${isYearly ? "text-foreground font-medium" : "text-muted-foreground"}`}>
            {t('pricing.yearly')}
          </span>
          {isYearly && (
            <Badge className="bg-primary/10 text-primary border-primary/20">
              {t('pricing.savePercent')}
            </Badge>
          )}
        </div>

        {/* Pricing cards */}
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
          {plans.map((plan, index) => (
            <Card
              key={plan.name}
              className={`relative transition-all duration-300 hover:scale-[1.02] section-highlight ${
                plan.recommended
                  ? "border-primary shadow-lg shadow-primary/20 ring-2 ring-primary/20"
                  : "hover:border-primary/50"
              }`}
              style={{ animationDelay: `${index * 100}ms` }}
            >
              {plan.recommended && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <Badge className="bg-primary text-primary-foreground gap-1">
                    <Sparkles className="w-3 h-3" />
                    {t('pricing.recommended')}
                  </Badge>
                </div>
              )}
              
              <CardHeader className="text-center pb-2">
                <CardTitle className="text-lg">{plan.name}</CardTitle>
                <p className="text-sm text-muted-foreground">
                  {plan.vehicles} {plan.vehicles !== "1" ? t('pricing.vehicleCount') : t('pricing.vehicleSingular')}
                </p>
              </CardHeader>
              
              <CardContent className="text-center">
                <div className="mb-6">
                  <div className="flex items-baseline justify-center gap-1">
                    <span className="text-3xl font-bold">€{getPrice(plan.monthlyPrice).toFixed(2)}</span>
                    <span className="text-muted-foreground text-sm">{t('pricing.perVehicle')}</span>
                  </div>
                  {isYearly && (
                    <p className="text-sm text-primary mt-1">
                      {t('pricing.savePerYear', { amount: (plan.monthlyPrice * 12 * yearlyDiscount).toFixed(2) })}
                    </p>
                  )}
                </div>
                
                <ul className="space-y-2 text-left mb-6">
                  {plan.features.map((feature, i) => (
                    <li key={i} className="flex items-center gap-2 text-sm">
                      <Check className="w-4 h-4 text-primary flex-shrink-0" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
                
                <Button
                  onClick={onScrollToForm}
                  variant={plan.recommended ? "default" : "outline"}
                  className="w-full"
                >
                  {t('pricing.startNow')}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Comparison Block */}
        <ComparisonBlock />

        {/* Price calculator */}
        <Card className="max-w-2xl mx-auto section-highlight">
          <CardHeader className="text-center">
            <CardTitle className="text-xl">{t('pricing.calculate')}</CardTitle>
            <p className="text-sm text-muted-foreground">
              {t('pricing.calculateSubtitle')}
            </p>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-4">
              <div className="flex justify-between text-sm">
                <span>{t('pricing.numberOfVehicles')}</span>
                <span className="font-bold text-primary">{vehicleCount[0]}</span>
              </div>
              <Slider
                value={vehicleCount}
                onValueChange={setVehicleCount}
                min={1}
                max={100}
                step={1}
                className="w-full"
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>1</span>
                <span>100</span>
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-4 pt-4 border-t border-border">
              <div className="text-center p-4 bg-muted/50 rounded-lg">
                <p className="text-sm text-muted-foreground mb-1">{t('pricing.monthlyTotal')}</p>
                <p className="text-2xl font-bold">€{totalPrice.monthly.toFixed(2)}</p>
                <p className="text-xs text-muted-foreground">
                  €{totalPrice.pricePerVehicle.toFixed(2)}/{t('pricing.vehicleSingular')}
                </p>
              </div>
              <div className="text-center p-4 bg-primary/10 rounded-lg border border-primary/20">
                <p className="text-sm text-muted-foreground mb-1">{t('pricing.yearlyTotal')}</p>
                <p className="text-2xl font-bold text-primary">€{totalPrice.yearly.toFixed(2)}</p>
                <p className="text-xs text-primary">
                  {t('pricing.savePerYear', { amount: totalPrice.savings.toFixed(2) })}
                </p>
              </div>
            </div>
            
            <Button onClick={onScrollToForm} size="lg" className="w-full gap-2">
              {vehicleCount[0] > 1 
                ? t('pricing.startWithPlural', { count: vehicleCount[0] })
                : t('pricing.startWith', { count: vehicleCount[0] })
              }
              <ArrowRight className="w-4 h-4" />
            </Button>
          </CardContent>
        </Card>
      </div>
    </section>
  );
};

export default PricingSection;
