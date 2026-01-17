import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Check, Sparkles, ArrowRight } from "lucide-react";

interface PricingSectionProps {
  onScrollToForm: () => void;
}

const plans = [
  {
    name: "Starter",
    vehicles: "1",
    monthlyPrice: 69.95,
    features: [
      "1 voertuig",
      "Automatische Chiron sync",
      "Basis dashboard",
      "Email support",
    ],
    recommended: false,
  },
  {
    name: "Team",
    vehicles: "2-5",
    monthlyPrice: 59.95,
    features: [
      "2-5 voertuigen",
      "Automatische Chiron sync",
      "Uitgebreid dashboard",
      "Chauffeur app",
      "Prioriteit support",
    ],
    recommended: true,
  },
  {
    name: "Professional",
    vehicles: "6-10",
    monthlyPrice: 49.95,
    features: [
      "6-10 voertuigen",
      "Automatische Chiron sync",
      "Geavanceerd dashboard",
      "Chauffeur app",
      "API toegang",
      "Telefoon support",
    ],
    recommended: false,
  },
  {
    name: "Enterprise",
    vehicles: "11+",
    monthlyPrice: 39.95,
    features: [
      "Onbeperkt voertuigen",
      "Automatische Chiron sync",
      "Volledig dashboard",
      "Chauffeur app",
      "API toegang",
      "Dedicated support",
      "Custom integraties",
    ],
    recommended: false,
  },
];

const PricingSection = ({ onScrollToForm }: PricingSectionProps) => {
  const [isYearly, setIsYearly] = useState(false);
  const [vehicleCount, setVehicleCount] = useState([5]);

  const yearlyDiscount = 0.17; // 17% discount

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

  return (
    <section id="pricing" className="py-24 px-6 bg-gradient-to-b from-background to-muted/30">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12 section-highlight">
          <Badge variant="outline" className="mb-4">
            Transparante prijzen
          </Badge>
          <h2 className="text-3xl md:text-4xl font-bold mb-4">
            Kies uw abonnement
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto mb-8">
            Geen verborgen kosten. Start vandaag nog en bespaar tijd en geld op uw ritregistratie.
          </p>
          
          {/* Yearly toggle */}
          <div className="flex items-center justify-center gap-3">
            <span className={`text-sm ${!isYearly ? "text-foreground font-medium" : "text-muted-foreground"}`}>
              Maandelijks
            </span>
            <Switch
              checked={isYearly}
              onCheckedChange={setIsYearly}
              className="data-[state=checked]:bg-primary"
            />
            <span className={`text-sm ${isYearly ? "text-foreground font-medium" : "text-muted-foreground"}`}>
              Jaarlijks
            </span>
            {isYearly && (
              <Badge className="bg-primary/10 text-primary border-primary/20">
                Bespaar 17%
              </Badge>
            )}
          </div>
        </div>

        {/* Pricing cards */}
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-16">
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
                    Aanbevolen
                  </Badge>
                </div>
              )}
              
              <CardHeader className="text-center pb-2">
                <CardTitle className="text-lg">{plan.name}</CardTitle>
                <p className="text-sm text-muted-foreground">{plan.vehicles} voertuig{plan.vehicles !== "1" ? "en" : ""}</p>
              </CardHeader>
              
              <CardContent className="text-center">
                <div className="mb-6">
                  <div className="flex items-baseline justify-center gap-1">
                    <span className="text-3xl font-bold">€{getPrice(plan.monthlyPrice).toFixed(2)}</span>
                    <span className="text-muted-foreground text-sm">/voertuig/maand</span>
                  </div>
                  {isYearly && (
                    <p className="text-sm text-primary mt-1">
                      Bespaar €{(plan.monthlyPrice * 12 * yearlyDiscount).toFixed(2)}/jaar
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
                  Start nu
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Price calculator */}
        <Card className="max-w-2xl mx-auto section-highlight">
          <CardHeader className="text-center">
            <CardTitle className="text-xl">Bereken uw prijs</CardTitle>
            <p className="text-sm text-muted-foreground">
              Pas het aantal voertuigen aan om uw maandelijkse kosten te zien
            </p>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-4">
              <div className="flex justify-between text-sm">
                <span>Aantal voertuigen</span>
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
                <p className="text-sm text-muted-foreground mb-1">Maandelijks</p>
                <p className="text-2xl font-bold">€{totalPrice.monthly.toFixed(2)}</p>
                <p className="text-xs text-muted-foreground">
                  €{totalPrice.pricePerVehicle.toFixed(2)}/voertuig
                </p>
              </div>
              <div className="text-center p-4 bg-primary/10 rounded-lg border border-primary/20">
                <p className="text-sm text-muted-foreground mb-1">Jaarlijks</p>
                <p className="text-2xl font-bold text-primary">€{totalPrice.yearly.toFixed(2)}</p>
                <p className="text-xs text-primary">
                  Bespaar €{totalPrice.savings.toFixed(2)}/jaar
                </p>
              </div>
            </div>
            
            <Button onClick={onScrollToForm} size="lg" className="w-full gap-2">
              Start met {vehicleCount[0]} voertuig{vehicleCount[0] > 1 ? "en" : ""}
              <ArrowRight className="w-4 h-4" />
            </Button>
          </CardContent>
        </Card>
      </div>
    </section>
  );
};

export default PricingSection;
