import { useRef } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  CheckCircle2,
  ArrowRight,
  CalendarCheck,
  Clock,
  Users,
  Car,
  AlertTriangle,
  ClipboardList,
  BarChart3,
  MapPin,
  Zap,
  FileCheck,
  ListChecks,
  History,
  Bell,
  Filter,
  Search,
  Download
} from "lucide-react";
import Navbar from "@/components/onboarding/Navbar";
import Footer from "@/components/onboarding/Footer";
import { PageSEO } from "@/components/seo/PageSEO";
import { BreadcrumbSchema, FAQPageSchema, SoftwareApplicationSchema } from "@/components/seo/JsonLd";

const RittenplanningPage = () => {
  const formRef = useRef<HTMLDivElement>(null);

  const scrollToForm = () => {
    formRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const scrollToSection = (sectionId: string) => {
    document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth" });
  };

  const faqs = [
    {
      question: "Wat is rittenbeheer met APEX Tracker?",
      answer: "Rittenbeheer in APEX Tracker omvat het volledige overzicht van al uw ritten: van registratie en monitoring tot analyse en rapportage. U ziet welke ritten zijn uitgevoerd, door welke chauffeur, met welk voertuig en of ze correct naar Chiron zijn gemeld."
    },
    {
      question: "Kan ik ritten filteren op chauffeur of voertuig?",
      answer: "Ja, u kunt ritten filteren op chauffeur, voertuig, datum, Chiron-status en meer. Dit maakt het eenvoudig om specifieke ritten terug te vinden of prestaties per chauffeur te analyseren."
    },
    {
      question: "Hoe werkt de rittenhistoriek?",
      answer: "Alle ritten worden opgeslagen in uw dashboard met volledige details: ritnummer, chauffeur, voertuig, start- en eindtijd, GPS-locaties en Chiron-status. U kunt terugkijken over elke gewenste periode."
    },
    {
      question: "Kan ik notities toevoegen aan ritten?",
      answer: "Ja, als manager kunt u notities toevoegen aan individuele ritten. Handig voor bijzonderheden, klachten of interne communicatie."
    },
    {
      question: "Worden fouten in ritten automatisch gedetecteerd?",
      answer: "Ja, APEX Tracker markeert ritten die fouten bevatten of niet succesvol naar Chiron zijn gestuurd. U ziet direct welke ritten aandacht vereisen."
    },
    {
      question: "Kan ik rittenrapporten exporteren?",
      answer: "Ja, u kunt ritgegevens exporteren voor boekhouding, belastingaangifte of compliance-audits. Selecteer de gewenste periode en download uw rapport."
    }
  ];

  return (
    <div className="min-h-screen bg-background">
      <PageSEO
        title="Rittenplanning & Rittenbeheer | Slim Plannen - APEX Tracker"
        description="Rittenplanning en rittenbeheer voor taxibedrijven. Overzicht van alle ritten, chauffeurstoewijzing, rittenhistoriek en rapportage. Chiron-compliant. Probeer gratis."
        canonical="/rittenplanning"
      />
      <BreadcrumbSchema items={[
        { name: "Home", url: "https://apextracker.be" },
        { name: "Rittenplanning", url: "https://apextracker.be/rittenplanning" }
      ]} />
      <SoftwareApplicationSchema
        name="APEX Tracker - Rittenplanning & Rittenbeheer"
        description="Rittenplanning en rittenbeheer voor taxibedrijven. Volledig overzicht, chauffeurstoewijzing en Chiron-compliant rapportage."
        applicationCategory="BusinessApplication"
        operatingSystem="Web, iOS, Android"
        offers={{ price: "14.99", priceCurrency: "EUR" }}
      />
      <FAQPageSchema faqs={faqs} />

      <Navbar onScrollToSection={scrollToSection} />

      {/* Hero */}
      <section className="pt-24 pb-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto text-center">
          <Badge variant="outline" className="mb-4">Rittenplanning & Rittenbeheer</Badge>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-foreground mb-6">
            Rittenplanning & Rittenbeheer voor Taxibedrijven
          </h1>
          <p className="text-lg md:text-xl text-muted-foreground mb-8 max-w-3xl mx-auto leading-relaxed">
            Beheer al uw ritten vanuit één centraal overzicht. Toewijzingen, monitoring, 
            historiek en rapportage — alles geautomatiseerd en Chiron-compliant.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button size="lg" onClick={scrollToForm} className="gap-2">
              Start met rittenbeheer <ArrowRight className="w-4 h-4" />
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link to="/rittenregistratie">Ritregistratie bekijken</Link>
            </Button>
          </div>
          <div className="mt-8 flex flex-wrap justify-center gap-6 text-sm text-muted-foreground">
            <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-primary" />Centraal overzicht</span>
            <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-primary" />Rittenhistoriek</span>
            <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-primary" />Exporteerbaar</span>
          </div>
        </div>
      </section>

      {/* Problem */}
      <section className="py-16 px-4 sm:px-6 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-6">
            Waarom Professioneel Rittenbeheer Noodzakelijk Is
          </h2>
          <div className="prose prose-lg max-w-none text-muted-foreground space-y-4">
            <p>
              Elke dag voeren uw chauffeurs tientallen ritten uit. Zonder centraal systeem verliest u het 
              overzicht: welke ritten zijn geregistreerd? Welke chauffeur reed welk voertuig? Zijn alle 
              <Link to="/chiron-koppeling" className="text-primary hover:underline mx-1">Chiron-meldingen</Link> succesvol?
            </p>
            <p>
              <strong>APEX Tracker</strong> geeft u grip op al uw ritten. Van real-time monitoring tot 
              historische analyse — u weet precies wat er in uw bedrijf gebeurt en kunt snel ingrijpen wanneer nodig.
            </p>
          </div>
          <div className="grid sm:grid-cols-3 gap-6 mt-8">
            <Card className="border-destructive/30">
              <CardContent className="pt-6 text-center">
                <AlertTriangle className="w-10 h-10 text-destructive mx-auto mb-3" />
                <h3 className="font-semibold text-foreground mb-2">Geen Overzicht</h3>
                <p className="text-sm text-muted-foreground">Ritten verspreid over notities, WhatsApp en Excel</p>
              </CardContent>
            </Card>
            <Card className="border-destructive/30">
              <CardContent className="pt-6 text-center">
                <Clock className="w-10 h-10 text-destructive mx-auto mb-3" />
                <h3 className="font-semibold text-foreground mb-2">Tijdverlies</h3>
                <p className="text-sm text-muted-foreground">Uren kwijt aan het opzoeken en controleren van ritten</p>
              </CardContent>
            </Card>
            <Card className="border-destructive/30">
              <CardContent className="pt-6 text-center">
                <ClipboardList className="w-10 h-10 text-destructive mx-auto mb-3" />
                <h3 className="font-semibold text-foreground mb-2">Geen Rapportage</h3>
                <p className="text-sm text-muted-foreground">Geen inzicht in trends, prestaties of problemen</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4 text-center">
            Alles voor Uw Rittenbeheer
          </h2>
          <p className="text-muted-foreground text-center mb-12 max-w-2xl mx-auto">
            Van planning tot rapportage — alle tools die u nodig heeft om uw ritten professioneel te beheren.
          </p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              { icon: ListChecks, title: "Rittenoverzicht", desc: "Alle ritten op één plek: datum, chauffeur, voertuig, status en Chiron-melding." },
              { icon: Filter, title: "Slim Filteren", desc: "Filter op chauffeur, voertuig, datum, status of Chiron-resultaat." },
              { icon: History, title: "Rittenhistoriek", desc: "Volledige geschiedenis van alle ritten. Kijk terug over elke gewenste periode." },
              { icon: Users, title: "Chauffeurstoewijzing", desc: "Wijs chauffeurs toe aan voertuigen en zie per rit wie waar reed." },
              { icon: Bell, title: "Foutdetectie", desc: "Automatische markering van ritten met fouten of mislukte Chiron-meldingen." },
              { icon: Download, title: "Export & Rapportage", desc: "Exporteer ritgegevens voor boekhouding, belasting of compliance-audits." },
              { icon: Search, title: "Snel Zoeken", desc: "Zoek ritten op ritnummer, chauffeur of voertuig." },
              { icon: CalendarCheck, title: "Dagelijks Overzicht", desc: "Zie in één oogopslag de ritten van vandaag, deze week of deze maand." },
              { icon: FileCheck, title: "Compliance Tracking", desc: "Per rit zien of de Chiron-melding succesvol is verzonden." }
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
            Rittenbeheer in 3 Stappen
          </h2>
          <div className="grid md:grid-cols-3 gap-8">
            {[
              { step: "1", title: "Chauffeurs Registreren", desc: "Uw chauffeurs registreren ritten via de app. Alle details worden automatisch vastgelegd." },
              { step: "2", title: "U Monitort", desc: "In uw dashboard ziet u alle ritten real-time binnenkomen. Filter en analyseer naar behoefte." },
              { step: "3", title: "Actie Ondernemen", desc: "Spot trends, detecteer fouten en exporteer rapporten. Altijd in controle." }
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
              { to: "/dashboard", icon: BarChart3, title: "Dashboard", desc: "KPI's & analyse" },
              { to: "/gps-tracking", icon: MapPin, title: "GPS Tracking", desc: "Locatieregistratie" },
              { to: "/api-integratie", icon: Zap, title: "API Integratie", desc: "Chiron-koppeling" },
              { to: "/fleet-management", icon: Car, title: "Fleet Management", desc: "Wagenparkbeheer" }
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
            Neem Controle over Uw Ritten
          </h2>
          <p className="text-muted-foreground mb-8">
            Start vandaag met professioneel rittenbeheer en mis nooit meer een rit.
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
            Veelgestelde Vragen over Rittenplanning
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

export default RittenplanningPage;
