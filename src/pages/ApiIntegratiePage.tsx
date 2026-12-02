import { REGISTRATION_PATH } from '@/config/signupLinks';
import { useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  CheckCircle2,
  ArrowRight,
  Zap,
  RefreshCw,
  Shield,
  Clock,
  AlertTriangle,
  Code,
  Link2,
  Settings,
  Lock,
  BarChart3,
  MapPin,
  FileCheck,
  Server,
  CheckCheck
} from "lucide-react";
import Navbar from "@/components/onboarding/Navbar";
import Footer from "@/components/onboarding/Footer";
import { PageSEO } from "@/components/seo/PageSEO";
import { BreadcrumbSchema, FAQPageSchema, SoftwareApplicationSchema } from "@/components/seo/JsonLd";

const ApiIntegratiePage = () => {
  const formRef = useRef<HTMLDivElement>(null);

  const navigate = useNavigate();
  // Landing pages have no form of their own: go straight to the registration form.
  const scrollToForm = () => navigate(REGISTRATION_PATH);

  const scrollToSection = (sectionId: string) => {
    document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth" });
  };

  const faqs = [
    {
      question: "Wat is de Chiron API-integratie?",
      answer: "APEX Tracker is rechtstreeks gekoppeld aan de Chiron API van de Vlaamse overheid. Dit betekent dat elke rit automatisch en in real-time wordt doorgestuurd naar Chiron, zonder dat u of uw chauffeurs hier iets voor hoeven te doen."
    },
    {
      question: "Moet ik zelf de API-koppeling instellen?",
      answer: "Nee, APEX Tracker begeleidt u stap voor stap door het configuratieproces. U voert uw Chiron-credentials in (client ID en secret) en wij regelen de rest. Er is een testfase om te verifiëren dat alles correct werkt voordat u live gaat."
    },
    {
      question: "Wat gebeurt er als de API even niet bereikbaar is?",
      answer: "APEX Tracker heeft een robuust retry-mechanisme. Als Chiron tijdelijk niet bereikbaar is, worden ritten automatisch opnieuw aangeboden zodra de verbinding hersteld is. Geen rit gaat verloren."
    },
    {
      question: "Hoe veilig is de API-koppeling?",
      answer: "Alle communicatie verloopt via beveiligde HTTPS-verbindingen. Uw Chiron-credentials worden versleuteld opgeslagen en zijn alleen toegankelijk voor het systeem. Wij volgen de beveiligingsrichtlijnen van de Vlaamse overheid."
    },
    {
      question: "Kan ik zien of mijn ritten succesvol zijn verzonden?",
      answer: "Ja, in uw dashboard ziet u per rit de Chiron-status: succesvol verzonden, in afwachting of fout. Bij fouten krijgt u een duidelijke melding met uitleg over het probleem."
    },
    {
      question: "Ondersteunt APEX Tracker ook andere API's dan Chiron?",
      answer: "Momenteel is APEX Tracker geoptimaliseerd voor de Chiron API. Integraties met andere platformen zoals Uber en Bolt staan op de roadmap voor toekomstige releases."
    }
  ];

  return (
    <div className="min-h-screen bg-background">
      <PageSEO
        title="API Integratie & Chiron Koppeling | Automatisch Compliant - APEX Tracker"
        description="Automatische API-integratie met Chiron voor taxibedrijven. Ritten worden real-time doorgestuurd. Veilig, betrouwbaar, met retry-mechanisme. Geen technische kennis nodig."
        canonical="/api-integratie"
      />
      <BreadcrumbSchema items={[
        { name: "Home", url: "https://apextracker.be" },
        { name: "API Integratie", url: "https://apextracker.be/api-integratie" }
      ]} />
      <SoftwareApplicationSchema
        name="APEX Tracker - API Integratie"
        description="Automatische API-integratie met Chiron. Ritten worden real-time en veilig doorgestuurd naar de Vlaamse overheid."
        applicationCategory="BusinessApplication"
        operatingSystem="Web, iOS, Android"
      />
      <FAQPageSchema faqs={faqs} />

      <Navbar onScrollToSection={scrollToSection} />

      {/* Hero */}
      <section className="pt-24 pb-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto text-center">
          <Badge variant="outline" className="mb-4">API Integratie</Badge>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-foreground mb-6">
            Naadloze API Integratie met Chiron
          </h1>
          <p className="text-lg md:text-xl text-muted-foreground mb-8 max-w-3xl mx-auto leading-relaxed">
            Automatische synchronisatie van al uw ritgegevens met de Vlaamse overheid. 
            Geen handmatige uploads, geen technische kennis nodig. Eén keer instellen, altijd compliant.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button size="lg" onClick={scrollToForm} className="gap-2">
              API-koppeling instellen <ArrowRight className="w-4 h-4" />
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link to="/chiron-koppeling">Chiron documentatie</Link>
            </Button>
          </div>
          <div className="mt-8 flex flex-wrap justify-center gap-6 text-sm text-muted-foreground">
            <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-primary" />Real-time synchronisatie</span>
            <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-primary" />Versleutelde verbinding</span>
            <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-primary" />Automatisch retry</span>
          </div>
        </div>
      </section>

      {/* Problem */}
      <section className="py-16 px-4 sm:px-6 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-6">
            Waarom Automatische API-Integratie Cruciaal Is
          </h2>
          <div className="prose prose-lg max-w-none text-muted-foreground space-y-4">
            <p>
              De Vlaamse overheid vereist dat elke taxirit binnen een bepaalde termijn wordt gemeld via de 
              <Link to="/chiron-koppeling" className="text-primary hover:underline mx-1">Chiron API</Link>. 
              Handmatig melden is foutgevoelig en tijdrovend. Eén vergeten rit kan al leiden tot 
              <Link to="/chiron-boetes-taxi" className="text-primary hover:underline mx-1">boetes</Link>.
            </p>
            <p>
              Met <strong>APEX Tracker</strong> wordt elke rit automatisch en in real-time naar Chiron gestuurd. 
              U hoeft niets te doen — het systeem regelt alles op de achtergrond, inclusief foutafhandeling en retries.
            </p>
          </div>
          <div className="grid sm:grid-cols-3 gap-6 mt-8">
            <Card className="border-destructive/30">
              <CardContent className="pt-6 text-center">
                <AlertTriangle className="w-10 h-10 text-destructive mx-auto mb-3" />
                <h3 className="font-semibold text-foreground mb-2">Handmatig Melden</h3>
                <p className="text-sm text-muted-foreground">Foutgevoelig en tijdrovend — ritten worden vergeten</p>
              </CardContent>
            </Card>
            <Card className="border-destructive/30">
              <CardContent className="pt-6 text-center">
                <Code className="w-10 h-10 text-destructive mx-auto mb-3" />
                <h3 className="font-semibold text-foreground mb-2">Technische Complexiteit</h3>
                <p className="text-sm text-muted-foreground">De Chiron API vereist technische kennis om te implementeren</p>
              </CardContent>
            </Card>
            <Card className="border-destructive/30">
              <CardContent className="pt-6 text-center">
                <Clock className="w-10 h-10 text-destructive mx-auto mb-3" />
                <h3 className="font-semibold text-foreground mb-2">Vertraagde Meldingen</h3>
                <p className="text-sm text-muted-foreground">Te late meldingen leiden tot non-compliance</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4 text-center">
            Hoe de API-Integratie Werkt
          </h2>
          <p className="text-muted-foreground text-center mb-12 max-w-2xl mx-auto">
            Van rit tot Chiron-melding — volledig geautomatiseerd en zonder technische kennis.
          </p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              { icon: Link2, title: "Directe Koppeling", desc: "APEX Tracker communiceert rechtstreeks met de Chiron API. Geen tussenpersonen of extra systemen." },
              { icon: RefreshCw, title: "Real-time Sync", desc: "Elke afgeronde rit wordt direct naar Chiron gestuurd. Geen vertraging, geen batches." },
              { icon: Shield, title: "Retry Mechanisme", desc: "Als Chiron niet bereikbaar is, worden ritten automatisch opnieuw aangeboden tot ze aanvaard zijn." },
              { icon: Lock, title: "Versleutelde Opslag", desc: "Uw API-credentials worden versleuteld opgeslagen. Maximale beveiliging van uw gegevens." },
              { icon: CheckCheck, title: "Status Monitoring", desc: "Zie per rit of de Chiron-melding is geslaagd, in afwachting of mislukt." },
              { icon: Settings, title: "Eenvoudige Setup", desc: "Voer uw credentials in, doorloop de testfase en ga live. Stap-voor-stap begeleid." }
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

      {/* Steps */}
      <section className="py-16 px-4 sm:px-6 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-10 text-center">
            API-Koppeling Instellen in 4 Stappen
          </h2>
          <div className="grid md:grid-cols-4 gap-6">
            {[
              { step: "1", title: "Credentials Invoeren", desc: "Vul uw Chiron client ID en secret in via het dashboard." },
              { step: "2", title: "Testfase Starten", desc: "Verstuur testrittten om te verifiëren dat de koppeling werkt." },
              { step: "3", title: "Validatie", desc: "Controleer of testrittten correct zijn ontvangen door Chiron." },
              { step: "4", title: "Live Gaan", desc: "Activeer de productie-koppeling. Alle ritten gaan nu automatisch." }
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
            Meer over APEX Tracker
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { to: "/chiron-koppeling", icon: Link2, title: "Chiron Koppeling", desc: "Technische documentatie" },
              { to: "/dashboard", icon: BarChart3, title: "Dashboard", desc: "Overzicht & monitoring" },
              { to: "/gps-tracking", icon: MapPin, title: "GPS Tracking", desc: "Locatieregistratie" },
              { to: "/rittenregistratie", icon: FileCheck, title: "Ritregistratie", desc: "Automatisch compliant" }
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
            Automatiseer Uw Chiron-Meldingen Vandaag
          </h2>
          <p className="text-muted-foreground mb-8">
            Geen technische kennis nodig. APEX Tracker begeleidt u door de volledige setup.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button size="lg" asChild className="gap-2">
              <Link to={REGISTRATION_PATH}>Start 7 dagen gratis <ArrowRight className="w-4 h-4" /></Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link to="/chiron-api-uitleg">API documentatie lezen</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-8 text-center">
            Veelgestelde Vragen over API Integratie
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

export default ApiIntegratiePage;
