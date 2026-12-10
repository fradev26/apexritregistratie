import { REGISTRATION_PATH } from '@/config/signupLinks';
import { WhatsAppLink } from "@/components/WhatsAppLink";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import { useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  CheckCircle2,
  ArrowRight,
  Shield,
  Clock,
  FileCheck,
  AlertTriangle,
  Building2,
  Users,
  Car,
  BarChart3,
  Zap,
  ClipboardList,
  HeadphonesIcon
} from "lucide-react";
import Navbar from "@/components/onboarding/Navbar";
import Footer from "@/components/onboarding/Footer";
import { PageSEO } from "@/components/seo/PageSEO";
import { BreadcrumbSchema, FAQPageSchema, SoftwareApplicationSchema } from "@/components/seo/JsonLd";

const TaxibedrijvenPage = () => {
  const formRef = useRef<HTMLDivElement>(null);

  const navigate = useNavigate();
  // Landing pages have no form of their own: go straight to the registration form.
  const scrollToForm = () => navigate(REGISTRATION_PATH);

  const scrollToSection = (sectionId: string) => {
    document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth" });
  };

  const faqs = [
    {
      question: "Is APEX Tracker specifiek gemaakt voor taxibedrijven?",
      answer: "Ja, APEX Tracker is 100% ontwikkeld voor de Belgische taximarkt. Het platform houdt rekening met Chiron-vereisten, exploitatievergunningen en de specifieke workflow van taxibedrijven — van eenmanszaken tot grote vloten."
    },
    {
      question: "Kan ik APEX Tracker gebruiken als klein taxibedrijf met 1-2 wagens?",
      answer: "Absoluut. APEX Tracker schaalt mee met uw bedrijf. Of u nu 1 voertuig heeft of 100+, het platform past zich aan. U betaalt per voertuig, niet per chauffeur."
    },
    {
      question: "Wat onderscheidt APEX Tracker van andere taxi-software?",
      answer: "APEX Tracker is de enige software die specifiek is gebouwd voor de Belgische markt met volledige Chiron-integratie. Geen generieke fleet-oplossing, maar een tool die exact begrijpt wat Vlaamse taxibedrijven nodig hebben."
    },
    {
      question: "Hoeveel kost APEX Tracker voor taxibedrijven?",
      answer: "€69,95 per voertuig per maand bij 1 voertuig; vanaf 2 voertuigen €59,95, vanaf 6 €49,95 en vanaf 11 €39,95 (excl. BTW). Hoe meer voertuigen, hoe lager de prijs per voertuig. Eén wagen met meerdere chauffeurs kost evenveel als één chauffeur — u betaalt per voertuig."
    },
    {
      question: "Moeten mijn chauffeurs technisch onderlegd zijn?",
      answer: "Nee, de chauffeurs-app is extreem eenvoudig: twee knoppen — Start Rit en Stop Rit. GPS, tijdregistratie en Chiron-melding gaan automatisch. Geen opleiding nodig."
    },
    {
      question: "Hoe snel kan ik starten met APEX Tracker?",
      answer: "Uw account staat binnen enkele minuten klaar. Zodra wij alle nodige gegevens hebben, is uw Chiron-koppeling binnen 1 werkdag operationeel. Registreer, voeg uw voertuigen en chauffeurs toe en vul uw Chiron-gegevens in; daarna worden uw ritten automatisch geregistreerd."
    }
  ];

  const painPoints = [
    {
      icon: ClipboardList,
      title: "Administratieve Last",
      desc: "Handmatig ritten bijhouden in Excel, WhatsApp-groepen voor communicatie, papieren documenten die zoekraken."
    },
    {
      icon: Shield,
      title: "Chiron-Compliance",
      desc: "De vergunninghouder bezorgt de ritgegevens bij de reservatie, bij de start en bij het einde van de rit."
    },
    {
      icon: Users,
      title: "Chauffeursbeheer",
      desc: "Welke chauffeur rijdt op welke wagen? Zijn alle documenten geldig? Hoe presteren uw chauffeurs?"
    },
    {
      icon: Car,
      title: "Wagenparkbeheer",
      desc: "Keuringen, verzekeringen, exploitatievergunningen — alles moet up-to-date zijn of u riskeert stillegging."
    }
  ];

  return (
    <div className="min-h-screen bg-background">
      <PageSEO
        title="Software voor Taxibedrijven België | Taxi Administratie - APEX Tracker"
        description="Dé software voor Belgische taxibedrijven. Ritregistratie, chauffeursbeheer, wagenparkbeheer en Chiron-compliance in één platform. Van 1 tot 100+ voertuigen. €39,95–€69,95/voertuig/maand."
        canonical="/taxibedrijven"
      />
      <BreadcrumbSchema items={[
        { name: "Home", url: "https://apextracker.be" },
        { name: "Taxibedrijven", url: "https://apextracker.be/taxibedrijven" }
      ]} />
      <SoftwareApplicationSchema
        name="APEX Tracker - Software voor Taxibedrijven"
        description="Complete software voor Belgische taxibedrijven. Ritregistratie, chauffeursbeheer, wagenparkbeheer en automatische Chiron-compliance."
        applicationCategory="BusinessApplication"
        operatingSystem="Web, iOS, Android"
      />
      <FAQPageSchema faqs={faqs} />

      <Navbar onScrollToSection={scrollToSection} />

      {/* Hero */}
      <section className="pt-24 pb-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto text-center">
          <Badge variant="outline" className="mb-4">Voor Taxibedrijven</Badge>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-foreground mb-6">
            Software Speciaal voor Belgische Taxibedrijven
          </h1>
          <p className="text-lg md:text-xl text-muted-foreground mb-8 max-w-3xl mx-auto leading-relaxed">
            APEX Tracker begrijpt de uitdagingen van uw taxibedrijf. Chiron-compliance, chauffeursbeheer, 
            wagenparkbeheer en ritregistratie — alles in één platform, specifiek voor de Belgische markt.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button size="lg" onClick={scrollToForm} className="gap-2">
              Start nu <ArrowRight className="w-4 h-4" />
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link to="/taxi-software">Bekijk alle features</Link>
            </Button>
          </div>
          <div className="mt-8 flex flex-wrap justify-center gap-6 text-sm text-muted-foreground">
            <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-primary" />100% Belgische focus</span>
            <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-primary" />Chiron-geïntegreerd</span>
            <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-primary" />Van 1 tot 100+ wagens</span>
          </div>
        </div>
      </section>

      {/* Pain Points */}
      <section className="py-16 px-4 sm:px-6 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4 text-center">
            De Dagelijkse Uitdagingen van een Taxibedrijf
          </h2>
          <p className="text-muted-foreground text-center mb-10 max-w-2xl mx-auto">
            Als taxibedrijf-eigenaar kent u deze problemen. APEX Tracker lost ze allemaal op.
          </p>
          <div className="grid sm:grid-cols-2 gap-6">
            {painPoints.map(({ icon: Icon, title, desc }) => (
              <Card key={title} className="border-destructive/20">
                <CardContent className="pt-6">
                  <div className="flex gap-4">
                    <AlertTriangle className="w-6 h-6 text-destructive shrink-0 mt-1" />
                    <div>
                      <h3 className="font-semibold text-foreground mb-2">{title}</h3>
                      <p className="text-sm text-muted-foreground">{desc}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Solution */}
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4 text-center">
            Eén Platform voor Uw Hele Taxibedrijf
          </h2>
          <p className="text-muted-foreground text-center mb-12 max-w-2xl mx-auto">
            APEX Tracker combineert alles wat u nodig heeft in één overzichtelijk systeem.
          </p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              { icon: FileCheck, title: "Automatische Ritregistratie", desc: "Chauffeurs tikken op Start en Stop. GPS, tijden en Chiron-melding gaan automatisch.", link: "/rittenregistratie" },
              { icon: Shield, title: "Chiron-Compliance", desc: "Ritgegevens worden verzonden en de verzendstatus wordt opgevolgd. Dit helpt ontbrekende registraties te voorkomen.", link: "/chiron-koppeling" },
              { icon: Car, title: "Wagenparkbeheer", desc: "Voertuigen, documenten en keuringen centraal beheerd. Meldingen bij verlopen documenten.", link: "/voertuigbeheer" },
              { icon: Users, title: "Chauffeursbeheer", desc: "Chauffeurs toevoegen, toewijzen aan voertuigen en prestaties monitoren vanuit het dashboard.", link: "/fleet-management" },
              { icon: BarChart3, title: "Dashboard & Rapportage", desc: "Real-time overzicht van ritten, prestaties en compliance. Exporteerbare rapporten.", link: "/dashboard" },
              { icon: Zap, title: "API & GPS Integratie", desc: "Directe Chiron-koppeling, automatische GPS-registratie en retry bij storingen. Geen extra hardware nodig.", link: "/api-integratie" }
            ].map(({ icon: Icon, title, desc, link }) => (
              <Card key={title}>
                <CardContent className="pt-6">
                  <Icon className="w-10 h-10 text-primary mb-3" />
                  <h3 className="font-semibold text-foreground mb-2">{title}</h3>
                  <p className="text-sm text-muted-foreground mb-2">{desc}</p>
                  {link && (
                    <Link to={link} className="text-xs text-primary hover:underline">
                      Meer info →
                    </Link>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* For whom */}
      <section className="py-16 px-4 sm:px-6 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-10 text-center">
            Voor Elk Type Taxibedrijf
          </h2>
          <div className="grid md:grid-cols-3 gap-8">
            {[
              { title: "Kleine Vloot (1-5 wagens)", desc: "Eenvoudig starten zonder technische kennis. Betaalbaar per voertuig. Ideaal voor zelfstandige taxichauffeurs die willen groeien.", icon: Car },
              { title: "Middelgroot (5-20 wagens)", desc: "Centraal overzicht wordt essentieel. Chauffeurstoewijzingen, prestatie-analyse en volledige compliance — zonder extra personeel.", icon: Building2 },
              { title: "Grote Vloot (20+ wagens)", desc: "Schaalbare oplossing voor grote operaties. Geavanceerde rapportage, meerdere managers en volume-korting op de prijs per voertuig.", icon: Users }
            ].map(({ title, desc, icon: Icon }) => (
              <Card key={title}>
                <CardContent className="pt-6 text-center">
                  <Icon className="w-12 h-12 text-primary mx-auto mb-4" />
                  <h3 className="font-semibold text-foreground mb-3">{title}</h3>
                  <p className="text-sm text-muted-foreground">{desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Why APEX */}
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-8 text-center">
            Waarom Taxibedrijven Kiezen voor APEX Tracker
          </h2>
          <div className="grid sm:grid-cols-2 gap-6">
            {[
              { title: "Gebouwd voor België", desc: "Niet een buitenlands product dat 'ook in België werkt'. APEX Tracker is vanaf dag één ontworpen voor de Belgische taximarkt, met Chiron-integratie als kernfunctie." },
              { title: "Eenvoudig voor Chauffeurs", desc: "Uw chauffeurs hoeven niets te leren. De app heeft twee knoppen. Start. Stop. Klaar. Geen complexe menu's of handleidingen." },
              { title: "Alles-in-Één", desc: "Geen 5 verschillende tools meer. Ritten, chauffeurs, voertuigen, compliance en rapportage — alles in één platform met één login." },
              { title: "Betaalbaar & Transparant", desc: "€39,95–€69,95/voertuig/maand, afhankelijk van uw aantal voertuigen. Geen verborgen kosten, geen contracten. Betaal per voertuig, niet per chauffeur. Uw abonnement start meteen: u registreert uw betaalmethode (SEPA of kaart) en de eerste periode wordt bij de start afgeschreven. Opzegbaar op elk moment; de opzegging gaat in op het einde van de betaalde periode." }
            ].map(({ title, desc }) => (
              <Card key={title}>
                <CardContent className="pt-6">
                  <CheckCircle2 className="w-8 h-8 text-primary mb-3" />
                  <h3 className="font-semibold text-foreground mb-2">{title}</h3>
                  <p className="text-sm text-muted-foreground">{desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 px-4 sm:px-6 bg-primary/5" ref={formRef}>
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4">
            Klaar om Uw Taxibedrijf te Digitaliseren?
          </h2>
          <p className="text-muted-foreground mb-8">
            Sluit u aan bij taxibedrijven die al profiteren van automatische ritregistratie en zorgeloze compliance.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button size="lg" asChild className="gap-2">
              <Link to={REGISTRATION_PATH}>Start nu <ArrowRight className="w-4 h-4" /></Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <WhatsAppLink topic="question" className="gap-2"><WhatsAppIcon className="w-4 h-4 shrink-0" />Neem contact op via WhatsApp</WhatsAppLink>
            </Button>
          </div>
        </div>
      </section>

      {/* Related pages */}
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-8 text-center">
            Ontdek Onze Oplossingen
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { to: "/taxi-software", icon: Building2, title: "Taxi Software", desc: "Compleet platform" },
              { to: "/rittenregistratie", icon: FileCheck, title: "Ritregistratie", desc: "Automatisch compliant" },
              { to: "/fleet-management", icon: Car, title: "Fleet Management", desc: "Wagenparkbeheer" },
              { to: "/dashboard", icon: BarChart3, title: "Dashboard", desc: "Overzicht & analyse" }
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

      {/* FAQ */}
      <section className="py-16 px-4 sm:px-6 bg-muted/30">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-8 text-center">
            Veelgestelde Vragen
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

export default TaxibedrijvenPage;
