import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { 
  LayoutDashboard, 
  Users, 
  Car, 
  FileText, 
  MapPin, 
  Wifi, 
  WifiOff, 
  Clock,
  ArrowRight
} from "lucide-react";

const managerFeatures = [
  { icon: LayoutDashboard, label: "Overzichtelijk dashboard" },
  { icon: Users, label: "Personeelsbeheer" },
  { icon: Car, label: "Voertuigenbeheer" },
  { icon: FileText, label: "Documentenbeheer" },
];

const driverFeatures = [
  { icon: Clock, label: "Start/stop ritten" },
  { icon: MapPin, label: "Automatische GPS-registratie" },
  { icon: WifiOff, label: "Werkt offline" },
  { icon: Wifi, label: "Auto-sync bij verbinding" },
];

const FeaturesPreview = () => {
  return (
    <section className="px-6 py-24 bg-muted/30">
      <div className="max-w-6xl mx-auto space-y-16">
        {/* Manager Dashboard */}
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-sm font-medium">
              Voor managers
            </div>
            <h3 className="text-2xl md:text-3xl font-bold text-foreground">
              Manager Dashboard
            </h3>
            <p className="text-muted-foreground text-lg leading-relaxed">
              Beheer uw volledige taxibedrijf vanuit één centrale plek. 
              Van chauffeurs en voertuigen tot documenten en ritoverzichten - 
              alles wat u nodig heeft om compliant te blijven.
            </p>
            <div className="grid grid-cols-2 gap-4">
              {managerFeatures.map((feature, index) => (
                <div key={index} className="flex items-center gap-3">
                  <feature.icon className="w-5 h-5 text-primary" />
                  <span className="text-foreground">{feature.label}</span>
                </div>
              ))}
            </div>
            <Button 
              variant="outline" 
              className="gap-2"
              onClick={() => window.location.href = '/manager'}
            >
              Ga naar Manager Dashboard
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
          
          <Card className="bg-card border-border/50 overflow-hidden">
            <CardContent className="p-0">
              <div className="bg-gradient-to-br from-primary/5 to-primary/10 p-8 md:p-12 flex items-center justify-center min-h-[300px]">
                <div className="text-center space-y-4">
                  <div className="w-20 h-20 mx-auto rounded-2xl bg-primary/20 flex items-center justify-center">
                    <LayoutDashboard className="w-10 h-10 text-primary" />
                  </div>
                  <p className="text-muted-foreground">Manager Dashboard Preview</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Driver App */}
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          <Card className="bg-card border-border/50 overflow-hidden lg:order-1 order-2">
            <CardContent className="p-0">
              <div className="bg-gradient-to-br from-primary/5 to-primary/10 p-8 md:p-12 flex items-center justify-center min-h-[300px]">
                <div className="text-center space-y-4">
                  <div className="w-20 h-20 mx-auto rounded-2xl bg-primary/20 flex items-center justify-center">
                    <Car className="w-10 h-10 text-primary" />
                  </div>
                  <p className="text-muted-foreground">Driver App Preview</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-6 lg:order-2 order-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-sm font-medium">
              Voor chauffeurs
            </div>
            <h3 className="text-2xl md:text-3xl font-bold text-foreground">
              Driver App
            </h3>
            <p className="text-muted-foreground text-lg leading-relaxed">
              Uw chauffeurs registreren hun ritten met één druk op de knop. 
              De app werkt ook offline en synchroniseert automatisch zodra er 
              weer verbinding is. Geen gedoe, altijd compliant.
            </p>
            <div className="grid grid-cols-2 gap-4">
              {driverFeatures.map((feature, index) => (
                <div key={index} className="flex items-center gap-3">
                  <feature.icon className="w-5 h-5 text-primary" />
                  <span className="text-foreground">{feature.label}</span>
                </div>
              ))}
            </div>
            <Button 
              variant="outline" 
              className="gap-2"
              onClick={() => window.location.href = '/driver'}
            >
              Ga naar Driver App
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
};

export default FeaturesPreview;
