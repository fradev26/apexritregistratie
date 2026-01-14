import { Button } from "@/components/ui/button";
import { Shield, ArrowRight } from "lucide-react";

interface HeroSectionProps {
  onScrollToForm: () => void;
}

const HeroSection = ({ onScrollToForm }: HeroSectionProps) => {
  return (
    <section className="relative min-h-[80vh] flex items-center justify-center px-6 py-24">
      {/* Background gradient */}
      <div className="absolute inset-0 bg-gradient-to-b from-primary/5 via-transparent to-transparent" />
      
      <div className="relative z-10 max-w-4xl mx-auto text-center space-y-8">
        {/* Badge */}
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20">
          <Shield className="w-4 h-4 text-primary" />
          <span className="text-sm text-primary font-medium">Vlaamse Taxiwetgeving Compliant</span>
        </div>

        {/* Headline */}
        <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-foreground leading-tight">
          Voldoe eenvoudig aan de{" "}
          <span className="text-primary">Vlaamse taxiwetgeving</span>
        </h1>

        {/* Subtext */}
        <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed">
          APEX automatiseert uw ritregistratie bij Chiron, beheert uw documenten digitaal 
          en vereenvoudigt het chauffeursbeheer. Zo focust u zich op wat echt telt: uw klanten.
        </p>

        {/* CTA Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
          <Button 
            size="lg" 
            onClick={onScrollToForm}
            className="text-lg px-8 py-6 gap-2"
          >
            Registreer uw taxibedrijf
            <ArrowRight className="w-5 h-5" />
          </Button>
          <Button 
            variant="outline" 
            size="lg"
            className="text-lg px-8 py-6"
            onClick={() => window.location.href = '/manager'}
          >
            Ik heb al een account
          </Button>
        </div>

        {/* Trust indicator */}
        <p className="text-sm text-muted-foreground pt-8">
          Registratie is gratis • Geen verplichtingen • Binnen 2 werkdagen reactie
        </p>
      </div>
    </section>
  );
};

export default HeroSection;
