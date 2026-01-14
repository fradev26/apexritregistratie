import { Building2, Plug, CreditCard, Car, Users, Rocket } from "lucide-react";

const steps = [
  {
    number: "1",
    icon: Building2,
    title: "Registreren",
    description: "Vul uw bedrijfsgegevens in en upload uw exploitatievergunning."
  },
  {
    number: "2",
    icon: Plug,
    title: "API Koppelen",
    description: "Voer uw Chiron API credentials in. Wij helpen u graag."
  },
  {
    number: "3",
    icon: CreditCard,
    title: "Abonnement",
    description: "Kies het aantal voertuigen en profiteer van staffelkorting."
  },
  {
    number: "4",
    icon: Car,
    title: "Vloot Opzetten",
    description: "Voeg voertuigen toe met de vereiste documenten."
  },
  {
    number: "5",
    icon: Users,
    title: "Personeel",
    description: "Registreer chauffeurs met hun documenten."
  },
  {
    number: "6",
    icon: Rocket,
    title: "Activeren",
    description: "Maak driver accounts aan. Klaar om te rijden."
  }
];

const StepsSection = () => {
  return (
    <section id="how-it-works" className="px-6 py-24 bg-muted/30">
      <div className="max-w-7xl mx-auto">
        {/* Section header */}
        <div className="text-center mb-16 space-y-4">
          <h2 className="text-3xl md:text-4xl font-bold text-foreground">
            Zo werkt het
          </h2>
          <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
            Van aanmelding tot compliant registreren — wij begeleiden u bij elke stap
          </p>
        </div>

        {/* Steps */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
          {steps.map((step, index) => (
            <div key={index} className="relative">
              {/* Connector line */}
              {index < steps.length - 1 && (
                <div className="hidden lg:block absolute top-14 left-[60%] w-[80%] h-0.5 bg-border" />
              )}
              
              <div className="relative bg-card rounded-2xl border border-border/50 p-6 text-center h-full">
                {/* Step number */}
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 w-7 h-7 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold text-xs">
                  {step.number}
                </div>
                
                {/* Icon */}
                <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-4 mt-2">
                  <step.icon className="w-6 h-6 text-primary" />
                </div>
                
                {/* Content */}
                <h3 className="text-lg font-semibold text-foreground mb-2">
                  {step.title}
                </h3>
                <p className="text-muted-foreground text-sm leading-relaxed">
                  {step.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default StepsSection;
