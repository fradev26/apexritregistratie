import { Building2, Upload, KeyRound, UserPlus } from "lucide-react";

const steps = [
  {
    number: 1,
    icon: Building2,
    title: "Registreer uw bedrijf",
    description: "Vul uw bedrijfsgegevens in: KBO-nummer, BTW-nummer en contactinformatie. Dit duurt slechts enkele minuten."
  },
  {
    number: 2,
    icon: Upload,
    title: "Upload uw documenten",
    description: "Na goedkeuring van uw registratie uploadt u uw exploitatievergunning en andere vereiste documenten in het Manager Dashboard."
  },
  {
    number: 3,
    icon: KeyRound,
    title: "Ontvang uw toegang",
    description: "Zodra uw documenten zijn gevalideerd, ontvangt u de inloggegevens voor het Manager Dashboard per e-mail."
  },
  {
    number: 4,
    icon: UserPlus,
    title: "Activeer uw chauffeurs",
    description: "Voeg uw chauffeurs toe in het dashboard, wijs voertuigen toe en genereer hun persoonlijke inloggegevens voor de Driver App."
  }
];

const StepsSection = () => {
  return (
    <section className="px-6 py-24">
      <div className="max-w-5xl mx-auto">
        {/* Section header */}
        <div className="text-center mb-16 space-y-4">
          <h2 className="text-3xl md:text-4xl font-bold text-foreground">
            Hoe werkt het?
          </h2>
          <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
            In vier eenvoudige stappen bent u volledig operationeel en compliant met de Vlaamse taxiwetgeving.
          </p>
        </div>

        {/* Steps */}
        <div className="space-y-8">
          {steps.map((step, index) => (
            <div 
              key={index} 
              className="flex gap-6 md:gap-8 items-start"
            >
              {/* Step number and line */}
              <div className="flex flex-col items-center">
                <div className="w-12 h-12 md:w-14 md:h-14 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold text-lg md:text-xl shrink-0">
                  {step.number}
                </div>
                {index < steps.length - 1 && (
                  <div className="w-0.5 h-16 bg-border mt-4" />
                )}
              </div>

              {/* Content */}
              <div className="pb-8 space-y-2">
                <div className="flex items-center gap-3">
                  <step.icon className="w-5 h-5 text-primary" />
                  <h3 className="text-xl font-semibold text-foreground">
                    {step.title}
                  </h3>
                </div>
                <p className="text-muted-foreground leading-relaxed max-w-xl">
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
