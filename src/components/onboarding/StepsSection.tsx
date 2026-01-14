import { UserPlus, Link, Rocket } from "lucide-react";

const steps = [
  {
    number: "1",
    icon: UserPlus,
    title: "Registreren",
    description: "Vul uw bedrijfsgegevens in. Klaar in 2 minuten."
  },
  {
    number: "2",
    icon: Link,
    title: "Koppelen",
    description: "Voeg uw voertuigen en chauffeurs toe via het dashboard."
  },
  {
    number: "3",
    icon: Rocket,
    title: "Klaar",
    description: "Uw chauffeurs starten ritten met één tik. Wij regelen de rest."
  }
];

const StepsSection = () => {
  return (
    <section id="how-it-works" className="px-6 py-24 bg-muted/30">
      <div className="max-w-6xl mx-auto">
        {/* Section header */}
        <div className="text-center mb-16 space-y-4">
          <h2 className="text-3xl md:text-4xl font-bold text-foreground">
            In 3 stappen operationeel
          </h2>
          <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
            Van registratie tot volledige Chiron-compliance in minder dan een dag
          </p>
        </div>

        {/* Steps */}
        <div className="grid md:grid-cols-3 gap-8">
          {steps.map((step, index) => (
            <div key={index} className="relative">
              {/* Connector line */}
              {index < steps.length - 1 && (
                <div className="hidden md:block absolute top-16 left-[60%] w-[80%] h-0.5 bg-border" />
              )}
              
              <div className="relative bg-card rounded-2xl border border-border/50 p-8 text-center">
                {/* Step number */}
                <div className="absolute -top-4 left-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold text-sm">
                  {step.number}
                </div>
                
                {/* Icon */}
                <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-6 mt-2">
                  <step.icon className="w-8 h-8 text-primary" />
                </div>
                
                {/* Content */}
                <h3 className="text-xl font-semibold text-foreground mb-3">
                  {step.title}
                </h3>
                <p className="text-muted-foreground leading-relaxed">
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
