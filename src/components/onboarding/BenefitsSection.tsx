import { Card, CardContent } from "@/components/ui/card";
import { Radio, FileText, Users } from "lucide-react";

const benefits = [
  {
    icon: Radio,
    title: "Automatische Chiron-registratie",
    description: "Elke rit wordt automatisch en real-time geregistreerd bij Chiron. Geen handmatige invoer, geen fouten, altijd compliant."
  },
  {
    icon: FileText,
    title: "Digitaal documentenbeheer",
    description: "Upload en beheer alle vereiste documenten op één plek. Ontvang tijdig meldingen wanneer documenten verlopen."
  },
  {
    icon: Users,
    title: "Eenvoudig chauffeursbeheer",
    description: "Voeg chauffeurs toe, genereer hun inloggegevens en wijs voertuigen toe. Alles overzichtelijk in één dashboard."
  }
];

const BenefitsSection = () => {
  return (
    <section className="px-6 py-24 bg-muted/30">
      <div className="max-w-6xl mx-auto">
        {/* Section header */}
        <div className="text-center mb-16 space-y-4">
          <h2 className="text-3xl md:text-4xl font-bold text-foreground">
            Waarom kiezen voor APEX?
          </h2>
          <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
            Wij nemen de administratieve last uit handen, zodat u zich kunt concentreren op uw core business.
          </p>
        </div>

        {/* Benefits grid */}
        <div className="grid md:grid-cols-3 gap-8">
          {benefits.map((benefit, index) => (
            <Card key={index} className="bg-card border-border/50 hover:border-primary/30 transition-colors">
              <CardContent className="p-8 space-y-4">
                <div className="w-14 h-14 rounded-xl bg-primary/10 flex items-center justify-center">
                  <benefit.icon className="w-7 h-7 text-primary" />
                </div>
                <h3 className="text-xl font-semibold text-foreground">
                  {benefit.title}
                </h3>
                <p className="text-muted-foreground leading-relaxed">
                  {benefit.description}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
};

export default BenefitsSection;
