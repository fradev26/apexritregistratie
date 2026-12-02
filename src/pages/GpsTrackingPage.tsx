import { REGISTRATION_PATH } from '@/config/signupLinks';
import { useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  CheckCircle2,
  ArrowRight,
  MapPin,
  Navigation,
  Clock,
  Shield,
  AlertTriangle,
  Wifi,
  WifiOff,
  Route,
  Locate,
  Map,
  FileCheck,
  BarChart3,
  Zap
} from "lucide-react";
import Navbar from "@/components/onboarding/Navbar";
import Footer from "@/components/onboarding/Footer";
import { PageSEO } from "@/components/seo/PageSEO";
import { BreadcrumbSchema, FAQPageSchema, SoftwareApplicationSchema } from "@/components/seo/JsonLd";

const GpsTrackingPage = () => {
  const formRef = useRef<HTMLDivElement>(null);

  const navigate = useNavigate();
  // Landing pages have no form of their own: go straight to the registration form.
  const scrollToForm = () => navigate(REGISTRATION_PATH);

  const scrollToSection = (sectionId: string) => {
    document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth" });
  };

  const faqs = [
    {
      question: "Hoe werkt GPS-tracking in APEX Tracker?",
      answer: "Wanneer een chauffeur een rit start via de app, worden automatisch GPS-coördinaten vastgelegd bij vertrek en aankomst. Dit gebeurt via de smartphone van de chauffeur — er is geen extra hardware nodig. De coördinaten worden samen met de ritgegevens naar Chiron verzonden."
    },
    {
      question: "Is GPS-tracking verplicht voor Chiron-compliance?",
      answer: "Ja, de Vlaamse overheid vereist dat begin- en eindlocatie van elke rit worden geregistreerd. APEX Tracker legt deze automatisch vast via GPS, zodat u altijd aan de vereisten voldoet."
    },
    {
      question: "Werkt GPS-tracking ook zonder internetverbinding?",
      answer: "Ja, APEX Tracker heeft een offline modus. GPS-coördinaten worden lokaal opgeslagen en automatisch gesynchroniseerd zodra er weer verbinding is. Geen rit gaat verloren."
    },
    {
      question: "Hoe nauwkeurig is de GPS-tracking?",
      answer: "De nauwkeurigheid hangt af van de smartphone van de chauffeur, maar is doorgaans binnen 5-10 meter. Dit is ruim voldoende voor de Chiron-registratieverieisten."
    },
    {
      question: "Kan ik historische routes terugzien?",
      answer: "Ja, in het dashboard kunt u per rit de start- en eindlocatie bekijken. U ziet waar uw chauffeurs actief zijn geweest en kunt patronen analyseren."
    },
    {
      question: "Is GPS-tracking privacyvriendelijk?",
      answer: "APEX Tracker registreert alleen GPS-coördinaten bij het starten en stoppen van een rit. Er is geen continue tracking — de privacy van chauffeurs wordt gerespecteerd conform de AVG/GDPR."
    }
  ];

  return (
    <div className="min-h-screen bg-background">
      <PageSEO
        title="GPS Tracking voor Taxi | Realtime Locatieregistratie - APEX Tracker"
        description="Automatische GPS-tracking voor taxibedrijven. Locatieregistratie bij elke rit, Chiron-compliant, offline modus. Geen extra hardware nodig. Probeer 7 dagen gratis."
        canonical="/gps-tracking"
      />
      <BreadcrumbSchema items={[
        { name: "Home", url: "https://apextracker.be" },
        { name: "GPS Tracking", url: "https://apextracker.be/gps-tracking" }
      ]} />
      <SoftwareApplicationSchema
        name="APEX Tracker - GPS Tracking"
        description="Automatische GPS-tracking voor taxibedrijven. Locatieregistratie bij elke rit, Chiron-compliant en met offline modus."
        applicationCategory="BusinessApplication"
        operatingSystem="Web, iOS, Android"
      />
      <FAQPageSchema faqs={faqs} />

      <Navbar onScrollToSection={scrollToSection} />

      {/* Hero */}
      <section className="pt-24 pb-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto text-center">
          <Badge variant="outline" className="mb-4">GPS Tracking</Badge>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-foreground mb-6">
            GPS Tracking voor Taxibedrijven
          </h1>
          <p className="text-lg md:text-xl text-muted-foreground mb-8 max-w-3xl mx-auto leading-relaxed">
            Automatische locatieregistratie bij elke rit. Chiron-compliant, geen extra hardware, 
            werkt ook offline. Weet altijd waar uw vloot actief is.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button size="lg" onClick={scrollToForm} className="gap-2">
              Start met GPS tracking <ArrowRight className="w-4 h-4" />
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link to="/rittenregistratie">Ritregistratie bekijken</Link>
            </Button>
          </div>
          <div className="mt-8 flex flex-wrap justify-center gap-6 text-sm text-muted-foreground">
            <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-primary" />Automatisch bij elke rit</span>
            <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-primary" />Geen extra hardware</span>
            <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-primary" />Offline modus</span>
          </div>
        </div>
      </section>

      {/* Problem */}
      <section className="py-16 px-4 sm:px-6 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-6">
            Waarom GPS-Tracking Essentieel Is voor Compliance
          </h2>
          <div className="prose prose-lg max-w-none text-muted-foreground space-y-4">
            <p>
              De <strong>Vlaamse overheid</strong> vereist dat bij elke taxirit de begin- en eindlocatie worden geregistreerd 
              en doorgestuurd naar <Link to="/chiron-koppeling" className="text-primary hover:underline">Chiron</Link>. 
              Zonder automatische GPS-registratie riskeert u fouten, onvolledige data en <Link to="/chiron-boetes-taxi" className="text-primary hover:underline">boetes</Link>.
            </p>
            <p>
              APEX Tracker automatiseert dit volledig: de chauffeur start een rit in de app en de GPS doet de rest. 
              Geen handmatig invoeren van adressen, geen vergeten registraties.
            </p>
          </div>
          <div className="grid sm:grid-cols-3 gap-6 mt-8">
            <Card className="border-destructive/30">
              <CardContent className="pt-6 text-center">
                <AlertTriangle className="w-10 h-10 text-destructive mx-auto mb-3" />
                <h3 className="font-semibold text-foreground mb-2">Handmatige Invoer</h3>
                <p className="text-sm text-muted-foreground">Chauffeurs vergeten locaties in te vullen of maken tikfouten</p>
              </CardContent>
            </Card>
            <Card className="border-destructive/30">
              <CardContent className="pt-6 text-center">
                <WifiOff className="w-10 h-10 text-destructive mx-auto mb-3" />
                <h3 className="font-semibold text-foreground mb-2">Geen Verbinding</h3>
                <p className="text-sm text-muted-foreground">In tunnels of buitengebieden verliest u data zonder offline modus</p>
              </CardContent>
            </Card>
            <Card className="border-destructive/30">
              <CardContent className="pt-6 text-center">
                <Shield className="w-10 h-10 text-destructive mx-auto mb-3" />
                <h3 className="font-semibold text-foreground mb-2">Compliance Risico</h3>
                <p className="text-sm text-muted-foreground">Onvolledige locatiedata leidt tot afkeuringen bij controle</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4 text-center">
            Hoe GPS Tracking Werkt in APEX Tracker
          </h2>
          <p className="text-muted-foreground text-center mb-12 max-w-2xl mx-auto">
            Volledig automatisch, zonder extra apparatuur. De smartphone van uw chauffeur is alles wat nodig is.
          </p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              { icon: Locate, title: "Automatische Registratie", desc: "GPS-coördinaten worden automatisch vastgelegd bij start en einde van elke rit." },
              { icon: Navigation, title: "Start & Stop Detectie", desc: "Chauffeur drukt op 'Start rit' en 'Stop rit' — de app doet de rest." },
              { icon: WifiOff, title: "Offline Modus", desc: "Geen internet? Geen probleem. Data wordt lokaal opgeslagen en later gesynchroniseerd." },
              { icon: Map, title: "Historische Routes", desc: "Bekijk in het dashboard waar elke rit is gestart en beëindigd." },
              { icon: Shield, title: "Chiron-Compliant", desc: "GPS-data wordt automatisch meegestuurd in de Chiron-melding conform de vereisten." },
              { icon: Route, title: "Privacyvriendelijk", desc: "Alleen registratie bij start en stop — geen continue tracking van chauffeurs." }
            ].map(({ icon: Icon, title, desc }) => (
              <Card key={title}>
                <CardContent className="pt-6">
                  <Icon className="w-10 h-10 text-primary mb-3" />
                  <h3 className="font-semibold text-foreground mb-2">{title}</h3>
                  <p className="text-sm text-muted-foreground">{desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-16 px-4 sm:px-6 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-10 text-center">
            GPS Tracking in 3 Eenvoudige Stappen
          </h2>
          <div className="grid md:grid-cols-3 gap-8">
            {[
              { step: "1", title: "Chauffeur Start Rit", desc: "Eén tik op 'Start rit' in de chauffeurs-app. GPS legt automatisch de vertreklocatie vast." },
              { step: "2", title: "Rit Wordt Gereden", desc: "De chauffeur rijdt de rit. Bij aankomst drukt hij op 'Stop rit' — aankomstlocatie wordt geregistreerd." },
              { step: "3", title: "Data naar Chiron", desc: "Start- en eindcoördinaten worden automatisch meegestuurd in de Chiron-melding. Klaar." }
            ].map(({ step, title, desc }) => (
              <div key={step} className="text-center">
                <div className="w-12 h-12 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xl font-bold mx-auto mb-4">{step}</div>
                <h3 className="font-semibold text-foreground mb-2">{title}</h3>
                <p className="text-sm text-muted-foreground">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Internal Links */}
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-8 text-center">
            Gerelateerde Functionaliteiten
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { to: "/dashboard", icon: BarChart3, title: "Dashboard", desc: "Overzicht & analyse" },
              { to: "/rittenregistratie", icon: FileCheck, title: "Ritregistratie", desc: "Automatisch compliant" },
              { to: "/fleet-management", icon: Navigation, title: "Fleet Management", desc: "Wagenparkbeheer" },
              { to: "/rittenplanning", icon: Clock, title: "Rittenplanning", desc: "Slim plannen & beheren" }
            ].map(({ to, icon: Icon, title, desc }) => (
              <Link key={to} to={to} className="group">
                <Card className="h-full transition-shadow hover:shadow-md">
                  <CardContent className="pt-6 text-center">
                    <Icon className="w-8 h-8 text-primary mx-auto mb-2" />
                    <h3 className="font-semibold text-foreground mb-1 group-hover:text-primary transition-colors">{title}</h3>
                    <p className="text-xs text-muted-foreground">{desc}</p>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 px-4 sm:px-6 bg-primary/5" ref={formRef}>
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4">
            Nooit Meer Locatiedata Missen
          </h2>
          <p className="text-muted-foreground mb-8">
            Start vandaag met automatische GPS-tracking en zorg dat elke rit compliant is.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button size="lg" asChild className="gap-2">
              <Link to={REGISTRATION_PATH}>Start 7 dagen gratis <ArrowRight className="w-4 h-4" /></Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link to="/taxi-software">Meer over APEX Tracker</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-8 text-center">
            Veelgestelde Vragen over GPS Tracking
          </h2>
          <div className="space-y-4">
            {faqs.map((faq, i) => (
              <Card key={i}>
                <CardContent className="pt-6">
                  <h3 className="font-semibold text-foreground mb-2">{faq.question}</h3>
                  <p className="text-sm text-muted-foreground">{faq.answer}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default GpsTrackingPage;
