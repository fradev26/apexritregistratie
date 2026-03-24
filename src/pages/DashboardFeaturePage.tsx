import { useRef } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  CheckCircle2,
  ArrowRight,
  BarChart3,
  Clock,
  Eye,
  TrendingUp,
  Users,
  Car,
  MapPin,
  FileCheck,
  AlertTriangle,
  Zap,
  Shield,
  LineChart,
  PieChart,
  Activity
} from "lucide-react";
import Navbar from "@/components/onboarding/Navbar";
import Footer from "@/components/onboarding/Footer";
import { PageSEO } from "@/components/seo/PageSEO";
import { BreadcrumbSchema, FAQPageSchema, SoftwareApplicationSchema } from "@/components/seo/JsonLd";

const DashboardFeaturePage = () => {
  const formRef = useRef<HTMLDivElement>(null);

  const scrollToForm = () => {
    formRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const scrollToSection = (sectionId: string) => {
    document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth" });
  };

  const faqs = [
    {
      question: "Wat zie ik allemaal in het APEX Tracker dashboard?",
      answer: "Het dashboard toont een overzicht van al uw ritten, actieve chauffeurs, voertuigstatus, Chiron-compliance scores en trends. U ziet in één oogopslag hoeveel ritten er vandaag zijn gemaakt, welke chauffeurs actief zijn en of er compliance-issues zijn."
    },
    {
      question: "Kan ik het dashboard aanpassen aan mijn behoeften?",
      answer: "Het dashboard is ontworpen om de meest relevante informatie automatisch te tonen. U kunt filteren op periode, chauffeur en voertuig om precies de data te zien die u nodig hebt."
    },
    {
      question: "Hoe real-time is het rittenoverzicht?",
      answer: "Ritten worden direct na afronding gesynchroniseerd naar uw dashboard. U ziet binnen seconden de nieuwste ritgegevens, inclusief GPS-coördinaten, chauffeurinformatie en Chiron-status."
    },
    {
      question: "Kan ik rapportages exporteren vanuit het dashboard?",
      answer: "Ja, u kunt rittenrapporten exporteren voor boekhouding, compliance-audits of interne analyse. Alle data is beschikbaar voor de periode die u selecteert."
    },
    {
      question: "Is het dashboard ook mobiel toegankelijk?",
      answer: "Ja, het manager-dashboard is volledig responsive en werkt op tablets en smartphones. Chauffeurs gebruiken de aparte chauffeurs-app voor hun dagelijkse werkzaamheden."
    },
    {
      question: "Welke KPI's worden er bijgehouden?",
      answer: "APEX Tracker houdt bij: totaal aantal ritten, gemiddelde ritten per dag, actieve chauffeurs, compliance-percentage, Chiron-succesvol-verzonden ratio en prestaties per chauffeur."
    }
  ];

  return (
    <div className="min-h-screen bg-background">
      <PageSEO
        title="Dashboard & Rittenoverzicht | Real-time Inzicht - APEX Tracker"
        description="Overzichtelijk dashboard voor taxibedrijven. Real-time rittenoverzicht, chauffeursprestaties, compliance-scores en KPI's. Alle data in één scherm. Probeer gratis."
        canonical="/dashboard"
      />
      <BreadcrumbSchema items={[
        { name: "Home", url: "https://apextracker.be" },
        { name: "Dashboard", url: "https://apextracker.be/dashboard" }
      ]} />
      <SoftwareApplicationSchema
        name="APEX Tracker - Dashboard & Rittenoverzicht"
        description="Real-time dashboard voor taxibedrijven. Rittenoverzicht, chauffeursprestaties en compliance-monitoring in één overzichtelijk scherm."
        applicationCategory="BusinessApplication"
        operatingSystem="Web, iOS, Android"
        offers={{ price: "14.99", priceCurrency: "EUR" }}
      />
      <FAQPageSchema faqs={faqs} />

      <Navbar onScrollToSection={scrollToSection} />

      {/* Hero */}
      <section className="pt-24 pb-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto text-center">
          <Badge variant="outline" className="mb-4">Dashboard & Rittenoverzicht</Badge>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-foreground mb-6">
            Uw Volledige Taxibedrijf in Één Dashboard
          </h1>
          <p className="text-lg md:text-xl text-muted-foreground mb-8 max-w-3xl mx-auto leading-relaxed">
            Real-time inzicht in ritten, chauffeurs en compliance. Geen spreadsheets meer — 
            alle operationele data overzichtelijk in één scherm. Van dagelijks overzicht tot diepgaande analyse.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button size="lg" onClick={scrollToForm} className="gap-2">
              Probeer het dashboard gratis <ArrowRight className="w-4 h-4" />
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link to="/fleet-management">Fleet Management</Link>
            </Button>
          </div>
          <div className="mt-8 flex flex-wrap justify-center gap-6 text-sm text-muted-foreground">
            <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-primary" />Real-time data</span>
            <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-primary" />KPI-tracking</span>
            <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-primary" />Compliance-monitor</span>
          </div>
        </div>
      </section>

      {/* Problem */}
      <section className="py-16 px-4 sm:px-6 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-6">
            Waarom Een Centraal Dashboard Onmisbaar Is
          </h2>
          <div className="prose prose-lg max-w-none text-muted-foreground space-y-4">
            <p>
              Als taxibedrijf-eigenaar heeft u te maken met tientallen datapunten per dag: ritten, chauffeurs, 
              voertuigen, compliance-statussen. Zonder centraal overzicht mist u signalen, reageert u te laat 
              op problemen en besteedt u uren aan het verzamelen van informatie.
            </p>
            <p>
              Met het <strong>APEX Tracker dashboard</strong> ziet u in één oogopslag hoe uw bedrijf presteert. 
              Van het aantal ritten vandaag tot de <Link to="/chiron-koppeling" className="text-primary hover:underline">Chiron-compliance</Link> score 
              van elke chauffeur — alles automatisch bijgewerkt.
            </p>
          </div>
          <div className="grid sm:grid-cols-3 gap-6 mt-8">
            <Card className="border-destructive/30">
              <CardContent className="pt-6 text-center">
                <AlertTriangle className="w-10 h-10 text-destructive mx-auto mb-3" />
                <h3 className="font-semibold text-foreground mb-2">Geen Overzicht</h3>
                <p className="text-sm text-muted-foreground">Data verspreid over meerdere systemen en spreadsheets</p>
              </CardContent>
            </Card>
            <Card className="border-destructive/30">
              <CardContent className="pt-6 text-center">
                <Clock className="w-10 h-10 text-destructive mx-auto mb-3" />
                <h3 className="font-semibold text-foreground mb-2">Trage Reactie</h3>
                <p className="text-sm text-muted-foreground">Problemen pas ontdekken als het te laat is</p>
              </CardContent>
            </Card>
            <Card className="border-destructive/30">
              <CardContent className="pt-6 text-center">
                <Eye className="w-10 h-10 text-destructive mx-auto mb-3" />
                <h3 className="font-semibold text-foreground mb-2">Blind Varen</h3>
                <p className="text-sm text-muted-foreground">Beslissingen nemen zonder data-onderbouwing</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4 text-center">
            Wat U Ziet in het Dashboard
          </h2>
          <p className="text-muted-foreground text-center mb-12 max-w-2xl mx-auto">
            Alle operationele data van uw taxibedrijf, real-time en overzichtelijk gepresenteerd.
          </p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              { icon: BarChart3, title: "Rittenoverzicht", desc: "Alle ritten van vandaag, deze week of deze maand in één overzicht. Filter op chauffeur, voertuig of status." },
              { icon: TrendingUp, title: "Prestatie-analyse", desc: "Zie welke chauffeurs het meest productief zijn en ontdek trends in uw bedrijfsvoering." },
              { icon: Shield, title: "Compliance Monitor", desc: "Direct zien welke ritten succesvol naar Chiron zijn verzonden en waar aandacht nodig is." },
              { icon: Users, title: "Chauffeurs Overzicht", desc: "Actieve chauffeurs, hun toewijzingen en prestaties in één scherm." },
              { icon: Car, title: "Voertuigstatus", desc: "Welke voertuigen zijn actief, welke documenten verlopen binnenkort." },
              { icon: LineChart, title: "Trends & KPI's", desc: "Dagelijkse, wekelijkse en maandelijkse trends voor datagedreven beslissingen." },
              { icon: PieChart, title: "Rittenrapportage", desc: "Exporteerbare rapporten voor boekhouding, audits en interne analyse." },
              { icon: Activity, title: "Live Activiteit", desc: "Zie direct wanneer een chauffeur een rit start of beëindigt." },
              { icon: Zap, title: "Slimme Notificaties", desc: "Automatische waarschuwingen bij compliance-issues of ongebruikelijke patronen." }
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
            Van Data naar Inzicht in 3 Stappen
          </h2>
          <div className="grid md:grid-cols-3 gap-8">
            {[
              { step: "1", title: "Chauffeurs Rijden", desc: "Uw chauffeurs registreren ritten via de app. GPS, tijden en voertuiggegevens worden automatisch vastgelegd." },
              { step: "2", title: "Data Stroomt In", desc: "Alle ritgegevens worden direct gesynchroniseerd naar uw dashboard. Chiron-meldingen gaan automatisch." },
              { step: "3", title: "U Heeft Overzicht", desc: "Open uw dashboard en zie direct hoe uw bedrijf presteert. Filter, analyseer en exporteer." }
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
            Ontdek Meer Functionaliteiten
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { to: "/gps-tracking", icon: MapPin, title: "GPS Tracking", desc: "Real-time locatieregistratie" },
              { to: "/rittenregistratie", icon: FileCheck, title: "Ritregistratie", desc: "Automatisch conform Chiron" },
              { to: "/api-integratie", icon: Zap, title: "API Integratie", desc: "Naadloze Chiron-koppeling" },
              { to: "/rittenplanning", icon: Clock, title: "Rittenplanning", desc: "Efficiënt plannen & beheren" }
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
            Klaar om Uw Bedrijf in Kaart te Brengen?
          </h2>
          <p className="text-muted-foreground mb-8">
            Start vandaag met APEX Tracker en ontdek hoe een centraal dashboard uw taxibedrijf efficiënter maakt.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button size="lg" asChild className="gap-2">
              <Link to="/">Gratis proefperiode starten <ArrowRight className="w-4 h-4" /></Link>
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
            Veelgestelde Vragen over het Dashboard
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

export default DashboardFeaturePage;
