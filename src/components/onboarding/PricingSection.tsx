import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Check, Sparkles, ArrowRight, Users, ShieldCheck, ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useIsMobile, useIsTablet } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { TIER_LIST, YEARLY_DISCOUNT, type TierKey } from "@/config/pricing";

import { formatPrice } from '@/lib/signupPlan';

interface PricingSectionProps {
  onScrollToForm: (plan?: TierKey, billing?: 'monthly' | 'yearly') => void;
  initialBilling?: 'monthly' | 'yearly';
}

const planKeys = TIER_LIST.map(t => t.key);
const planPrices = TIER_LIST.map(t => t.monthly);
const planRecommended = TIER_LIST.map(t => t.key === 'team');

// USP Highlight Banner Component
const USPHighlightBanner = () => {
  const { t, i18n } = useTranslation();
  
  return (
    <div className="bg-primary/10 border border-primary/20 rounded-xl p-4 md:p-6 mb-6 md:mb-8">
      <div className="flex items-start gap-3 md:gap-4">
        <div className="bg-primary/20 rounded-full p-2 md:p-3 flex-shrink-0">
          <Users className="w-5 h-5 md:w-6 md:h-6 text-primary" />
        </div>
        <div>
          <h3 className="text-base md:text-lg font-bold text-primary mb-1">
            💡 {t('pricing.uspHighlight.title')}
          </h3>
          <p className="text-sm md:text-base text-foreground/80">
            {t('pricing.uspHighlight.description')}
          </p>
          <div className="flex items-center gap-2 mt-2 md:mt-3 text-sm text-primary font-medium">
            <Check className="w-4 h-4" />
            <span>{t('pricing.uspHighlight.feature')}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

// Comparison Block Component - hidden on mobile
const ComparisonBlock = () => {
  const { t, i18n } = useTranslation();
  const isMobile = useIsMobile();
  
  if (isMobile) return null;
  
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

const PricingSection = ({ onScrollToForm, initialBilling = 'monthly' }: PricingSectionProps) => {
  const { t, i18n } = useTranslation();
  const isMobile = useIsMobile();
  const isTablet = useIsTablet();
  const [isYearly, setIsYearly] = useState(initialBilling === 'yearly');
  const [activePlanIndex, setActivePlanIndex] = useState(1); // Team plan (recommended)
  const scrollRef = useRef<HTMLDivElement>(null);

  const yearlyDiscount = YEARLY_DISCOUNT;

  const getPrice = (monthlyPrice: number) => {
    if (isYearly) {
      return monthlyPrice * (1 - yearlyDiscount);
    }
    return monthlyPrice;
  };

  const plans = planKeys.map((key, index) => ({
    name: t(`pricing.plans.${key}.name`),
    vehicles: t(`pricing.plans.${key}.vehicles`),
    monthlyPrice: planPrices[index],
    features: t(`pricing.plans.${key}.features`, { returnObjects: true }) as string[],
    recommended: planRecommended[index],
  }));

  const scrollToPlan = (direction: 'left' | 'right') => {
    const newIndex = direction === 'left' 
      ? Math.max(0, activePlanIndex - 1)
      : Math.min(plans.length - 1, activePlanIndex + 1);
    setActivePlanIndex(newIndex);
  };

  return (
    <section id="pricing" className="py-16 md:py-24 px-4 sm:px-6 bg-gradient-to-b from-background to-muted/30">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="text-center mb-6 md:mb-8">
          <Badge variant="outline" className="mb-3 md:mb-4">
            {t('pricing.badge')}
          </Badge>
          <h2 className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-bold mb-3 md:mb-4">
            {t('pricing.title')}
          </h2>
          <p className="text-sm md:text-base text-muted-foreground max-w-2xl mx-auto mb-4 md:mb-6">
            {t('pricing.subtitle')}
          </p>
        </div>

        {/* USP Highlight Banner */}
        <USPHighlightBanner />
        
        {/* Yearly toggle */}
        <div className="flex items-center justify-center gap-3 mb-6 md:mb-8">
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
        {isMobile ? (
          // Mobile: Single card with navigation
          <div className="relative mb-8">
            <div className="flex items-center justify-between mb-4">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => scrollToPlan('left')}
                disabled={activePlanIndex === 0}
                className="h-10 w-10"
              >
                <ChevronLeft className="w-5 h-5" />
              </Button>
              <div className="flex gap-1">
                {plans.map((_, idx) => (
                  <div 
                    key={idx}
                    className={cn(
                      "w-2 h-2 rounded-full transition-colors",
                      idx === activePlanIndex ? "bg-primary" : "bg-muted"
                    )}
                  />
                ))}
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => scrollToPlan('right')}
                disabled={activePlanIndex === plans.length - 1}
                className="h-10 w-10"
              >
                <ChevronRight className="w-5 h-5" />
              </Button>
            </div>
            
            <Card className={cn(
              "relative transition-all duration-300",
              plans[activePlanIndex].recommended && "border-primary shadow-lg ring-2 ring-primary/20"
            )}>
              {plans[activePlanIndex].recommended && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <Badge className="bg-primary text-primary-foreground gap-1">
                    <Sparkles className="w-3 h-3" />
                    {t('pricing.recommended')}
                  </Badge>
                </div>
              )}
              
              <CardHeader className="text-center pb-2">
                <CardTitle className="text-lg">{plans[activePlanIndex].name}</CardTitle>
                <p className="text-sm text-muted-foreground">
                  {plans[activePlanIndex].vehicles} {plans[activePlanIndex].vehicles !== "1" ? t('pricing.vehicleCount') : t('pricing.vehicleSingular')}
                </p>
              </CardHeader>
              
              <CardContent className="text-center">
                <div className="mb-6">
                  <div className="flex items-baseline justify-center gap-1">
                    <span className="text-3xl font-bold">€{formatPrice(getPrice(plans[activePlanIndex].monthlyPrice), i18n.language)}</span>
                    <span className="text-muted-foreground text-sm">{t('pricing.perVehicle')}</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">{t('manager.pricing.exclVat')}</p>
                  {isYearly && (
                    <p className="text-sm text-primary mt-1">
                      {t('pricing.savePerYear', { amount: formatPrice(plans[activePlanIndex].monthlyPrice * 12 * yearlyDiscount, i18n.language) })}
                    </p>
                  )}
                </div>
                
                <ul className="space-y-2 text-left mb-6">
                  {plans[activePlanIndex].features.map((feature, i) => (
                    <li key={i} className="flex items-center gap-2 text-sm">
                      <Check className="w-4 h-4 text-primary flex-shrink-0" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
                
                <Button
                  onClick={() => onScrollToForm(planKeys[activePlanIndex], isYearly ? 'yearly' : 'monthly')}
                  variant={plans[activePlanIndex].recommended ? "default" : "outline"}
                  className="w-full"
                >
                  {t('pricing.startNow')}
                </Button>
              </CardContent>
            </Card>
          </div>
        ) : (
          // Desktop/Tablet: Grid layout
          <div className={cn(
            "grid gap-4 md:gap-6 mb-8 md:mb-12",
            isTablet ? "grid-cols-2" : "grid-cols-4"
          )}>
            {plans.map((plan, index) => (
              <Card
                key={plan.name}
                className={cn(
                  "relative transition-all duration-300 hover:scale-[1.02]",
                  plan.recommended
                    ? "border-primary shadow-lg shadow-primary/20 ring-2 ring-primary/20"
                    : "hover:border-primary/50"
                )}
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
                      <span className="text-3xl font-bold">€{formatPrice(getPrice(plan.monthlyPrice), i18n.language)}</span>
                      <span className="text-muted-foreground text-sm">{t('pricing.perVehicle')}</span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">{t('manager.pricing.exclVat')}</p>
                    {isYearly && (
                      <p className="text-sm text-primary mt-1">
                        {t('pricing.savePerYear', { amount: formatPrice(plan.monthlyPrice * 12 * yearlyDiscount, i18n.language) })}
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
                    onClick={() => onScrollToForm(planKeys[index], isYearly ? 'yearly' : 'monthly')}
                    variant={plan.recommended ? "default" : "outline"}
                    className="w-full"
                  >
                    {t('pricing.startNow')}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Comparison Block - hidden on mobile */}
        <ComparisonBlock />

        {/* Simple CTA on mobile instead of calculator */}
        {isMobile ? (
          <Card className="max-w-md mx-auto">
            <CardContent className="p-6 text-center">
              <p className="text-sm text-muted-foreground mb-4">
                {t('pricing.uspHighlight.feature')}
              </p>
              <Button onClick={() => onScrollToForm(planKeys[activePlanIndex], isYearly ? 'yearly' : 'monthly')} size="lg" className="w-full gap-2">
                {t('pricing.startNow')}
                <ArrowRight className="w-4 h-4" />
              </Button>
            </CardContent>
          </Card>
        ) : null}
      </div>
    </section>
  );
};

export default PricingSection;
