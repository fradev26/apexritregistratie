import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { 
  BarChart3, 
  Users, 
  Car, 
  FileText, 
  Bell, 
  Settings,
  Play,
  MapPin,
  Clock,
  Smartphone
} from "lucide-react";
import { Link } from "react-router-dom";
import managerScreenshot from "@/assets/manager-rides-screenshot.png";
import managerMobileScreenshot from "@/assets/manager-mobile-screenshot.jpeg";
import driverScreenshot from "@/assets/driver-app-screenshot.png";

const managerFeatures = [
  { icon: BarChart3, label: "Real-time statistieken" },
  { icon: Users, label: "Chauffeursbeheer" },
  { icon: Car, label: "Voertuigregistratie" },
  { icon: FileText, label: "Documenten upload" },
  { icon: Bell, label: "Meldingen" },
  { icon: Settings, label: "Instellingen" },
];

const driverFeatures = [
  { icon: Play, label: "Start/Stop ritten" },
  { icon: MapPin, label: "GPS tracking" },
  { icon: Clock, label: "Live rijtijd" },
  { icon: FileText, label: "Rithistorie" },
];

// Laptop Mockup Component
const LaptopMockup = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <div className={`relative ${className}`}>
    {/* Laptop Frame */}
    <div className="relative bg-gradient-to-b from-gray-700 to-gray-800 rounded-t-xl p-2 shadow-2xl">
      {/* Browser Chrome */}
      <div className="bg-gray-900 rounded-t-lg overflow-hidden">
        {/* Browser Header */}
        <div className="flex items-center gap-2 px-4 py-2 bg-gray-800 border-b border-gray-700">
          <div className="flex gap-1.5">
            <div className="w-3 h-3 rounded-full bg-red-500"></div>
            <div className="w-3 h-3 rounded-full bg-yellow-500"></div>
            <div className="w-3 h-3 rounded-full bg-green-500"></div>
          </div>
          <div className="flex-1 mx-4">
            <div className="bg-gray-700 rounded-md px-3 py-1 text-xs text-gray-400 max-w-xs">
              manager.apextracker.be
            </div>
          </div>
        </div>
        {/* Screen Content */}
        <div className="bg-gray-900 overflow-hidden">
          {children}
        </div>
      </div>
    </div>
    {/* Laptop Base */}
    <div className="relative h-4 bg-gradient-to-b from-gray-600 to-gray-700 rounded-b-lg">
      <div className="absolute inset-x-1/4 top-0 h-1 bg-gray-500 rounded-b-sm"></div>
    </div>
    {/* Shadow */}
    <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 w-3/4 h-4 bg-black/20 blur-xl rounded-full"></div>
  </div>
);

// Phone Mockup Component
const PhoneMockup = ({ children, className = "", placeholder = false }: { children?: React.ReactNode; className?: string; placeholder?: boolean }) => (
  <div className={`relative ${className}`}>
    {/* Phone Frame */}
    <div className="relative bg-gradient-to-b from-gray-800 to-gray-900 rounded-[2.5rem] p-2 shadow-2xl">
      {/* Inner bezel */}
      <div className="relative bg-black rounded-[2rem] p-1 overflow-hidden">
        {/* Notch */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-24 h-6 bg-black rounded-b-2xl z-10"></div>
        {/* Screen */}
        <div className="relative aspect-[9/19.5] bg-gray-900 rounded-[1.75rem] overflow-hidden">
          {placeholder ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-gray-800 to-gray-900 text-center p-6">
              <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center mb-4">
                <Smartphone className="w-8 h-8 text-primary" />
              </div>
              <p className="text-sm font-medium text-white mb-1">Mobiele Versie</p>
              <p className="text-xs text-gray-400">Binnenkort beschikbaar</p>
            </div>
          ) : (
            children
          )}
        </div>
      </div>
    </div>
    {/* Shadow */}
    <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 w-3/4 h-4 bg-black/20 blur-xl rounded-full"></div>
  </div>
);

const FeaturesPreview = () => {
  return (
    <section className="py-24 bg-gradient-to-b from-background to-muted/30">
      <div className="container mx-auto px-4">
        {/* Section Header */}
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">
            Bekijk Onze Applicaties
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Een krachtig Manager Dashboard voor beheer en een eenvoudige Driver App voor uw chauffeurs
          </p>
        </div>

        {/* Manager Dashboard Section */}
        <div className="mb-24">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            {/* Text Content */}
            <div className="order-2 lg:order-1">
              <div className="inline-flex items-center gap-2 bg-primary/10 text-primary px-3 py-1 rounded-full text-sm font-medium mb-4">
                <BarChart3 className="w-4 h-4" />
                Manager Dashboard
              </div>
              <h3 className="text-2xl md:text-3xl font-bold mb-4">
                Volledig Overzicht van Uw Vloot
              </h3>
              <p className="text-muted-foreground mb-6">
                Beheer al uw chauffeurs, voertuigen en ritten vanuit één centraal dashboard. 
                Real-time statistieken, documentbeheer en automatische Chiron API synchronisatie.
              </p>
              
              {/* Features Grid */}
              <div className="grid grid-cols-2 gap-3 mb-8">
                {managerFeatures.map((feature, index) => (
                  <div key={index} className="flex items-center gap-2 text-sm">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                      <feature.icon className="w-4 h-4 text-primary" />
                    </div>
                    <span>{feature.label}</span>
                  </div>
                ))}
              </div>

              <Button asChild size="lg" className="bg-primary hover:bg-primary/90">
                <Link to="/manager">
                  Open Manager Dashboard
                </Link>
              </Button>
            </div>

            {/* Visual Content */}
            <div className="order-1 lg:order-2">
              <div className="flex flex-col lg:flex-row items-center gap-6">
                {/* Laptop Mockup */}
                <LaptopMockup className="w-full max-w-2xl">
                  <img 
                    src={managerScreenshot} 
                    alt="APEX Tracker Manager Dashboard - Ritten overzicht" 
                    className="w-full h-auto"
                  />
                </LaptopMockup>

                {/* Mobile Manager App Screenshot */}
                <div className="hidden xl:block">
                  <PhoneMockup className="w-36">
                    <img 
                      src={managerMobileScreenshot} 
                      alt="APEX Tracker Manager App - Mobiel dashboard" 
                      className="w-full h-full object-cover object-top"
                    />
                  </PhoneMockup>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Driver App Section */}
        <div>
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            {/* Visual Content */}
            <div className="flex justify-center lg:justify-end">
              <PhoneMockup className="w-56 md:w-64">
                <img 
                  src={driverScreenshot} 
                  alt="APEX Tracker Driver App - Start/Stop interface" 
                  className="w-full h-full object-cover object-top"
                />
              </PhoneMockup>
            </div>

            {/* Text Content */}
            <div>
              <div className="inline-flex items-center gap-2 bg-primary/10 text-primary px-3 py-1 rounded-full text-sm font-medium mb-4">
                <Smartphone className="w-4 h-4" />
                Driver App
              </div>
              <h3 className="text-2xl md:text-3xl font-bold mb-4">
                Eenvoudig voor Uw Chauffeurs
              </h3>
              <p className="text-muted-foreground mb-6">
                Uw chauffeurs hoeven alleen te starten en stoppen. De app registreert automatisch 
                GPS-locatie, rijtijd en synchroniseert alles met Chiron. Geen gedoe, geen fouten.
              </p>
              
              {/* Features Grid */}
              <div className="grid grid-cols-2 gap-3 mb-8">
                {driverFeatures.map((feature, index) => (
                  <div key={index} className="flex items-center gap-2 text-sm">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                      <feature.icon className="w-4 h-4 text-primary" />
                    </div>
                    <span>{feature.label}</span>
                  </div>
                ))}
              </div>

              <Button asChild size="lg" className="bg-primary hover:bg-primary/90">
                <Link to="/driver">
                  Open Driver App
                </Link>
              </Button>
            </div>
          </div>
        </div>

        {/* Bottom CTA */}
        <Card className="mt-20 border-primary/20 bg-gradient-to-r from-primary/5 to-primary/10">
          <CardContent className="p-8 text-center">
            <h3 className="text-2xl font-bold mb-2">
              Klaar om te starten?
            </h3>
            <p className="text-muted-foreground mb-6 max-w-xl mx-auto">
              Registreer vandaag en krijg toegang tot beide applicaties. 
              Gratis proefperiode beschikbaar.
            </p>
            <Button asChild size="lg" className="bg-primary hover:bg-primary/90">
              <a href="#register">Start Nu Gratis</a>
            </Button>
          </CardContent>
        </Card>
      </div>
    </section>
  );
};

export default FeaturesPreview;
