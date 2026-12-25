import { ProductScreenSection } from '@/components/ProductScreenSection';
import ridesScreen from '@/assets/manager-rides-screen.webp';
import { REGISTRATION_PATH } from '@/config/signupLinks';
import { WhatsAppLink } from "@/components/WhatsAppLink";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import { useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  CheckCircle2, 
  ArrowRight, 
  Shield, 
  Clock, 
  WifiOff,
  MapPin,
  FileCheck,
  AlertTriangle,
  Smartphone,
  BarChart3,
  Zap,
  RefreshCw,
  Eye,
  Download
} from "lucide-react";
import Navbar from "@/components/onboarding/Navbar";
import Footer from "@/components/onboarding/Footer";
import { PageSEO } from "@/components/seo/PageSEO";
import { 
  BreadcrumbSchema, 
  FAQPageSchema, 
  SoftwareApplicationSchema,
  HowToSchema
} from "@/components/seo/JsonLd";

const RittenregistratiePage = () => {
  const formRef = useRef<HTMLDivElement>(null);

  const navigate = useNavigate();
  // Landing pages have no form of their own: go straight to the registration form.
  const scrollToForm = () => navigate(REGISTRATION_PATH);


  const faqs = [
    {
      question: "Wat is rittenregistratie precies?",
      answer: "Rittenregistratie is het vastleggen van alle gegevens van een taxirit: vertrek- en aankomstlocatie (GPS), tijdstippen, chauffeur, voertuig en ritnummer. In België is dit wettelijk verplicht via het Chiron-systeem voor alle taxibedrijven met een Vlaamse exploitatievergunning."
    },
    {
      question: "Is rittenregistratie verplicht in België?",
      answer: "Ja, sinds het Decreet van 29 maart 2019 zijn alle Vlaamse taxibedrijven wettelijk verplicht om elke rit te registreren via het Chiron-systeem. Een inbreuk kan via de politierechtbank leiden tot een geldboete van €26 tot €10.000 en/of een gevangenisstraf van 8 dagen tot 3 maanden."
    },
    {
      question: "Hoe werkt automatische rittenregistratie?",
      answer: "Met APEX Tracker tikt de chauffeur op START bij het begin van een rit en op STOP bij aankomst. De app registreert automatisch de GPS-coördinaten, tijdstippen en overige gegevens, en stuurt alles direct door naar het Chiron-systeem. Geen handwerk, dus veel minder kans op fouten."
    },
    {
      question: "Wat als ik geen internetverbinding heb tijdens een rit?",
      answer: "APEX Tracker werkt volledig offline. Alle ritgegevens worden lokaal opgeslagen op het toestel en automatisch gesynchroniseerd zodra er weer verbinding is. Ook in tunnels of gebieden met slecht bereik blijven ritten op het toestel bewaard tot ze verzonden zijn."
    },
    {
      question: "Kan ik rittenregistratie handmatig doen?",
      answer: "Ja, handmatige registratie via het Chiron-portaal is toegestaan. Handmatige invoer vraagt extra opvolging en kan invoerfouten veroorzaken. Automatische software helpt ontbrekende registraties te beperken."
    },
    {
      question: "Welke gegevens worden er geregistreerd per rit?",
      answer: "Per rit worden de volgende gegevens vastgelegd: uniek ritnummer, exploitatievergunning nummer, chauffeur ID (bestuurderspasnummer), voertuig nummerplaat, GPS-coördinaten vertrek en aankomst, start- en eindtijd. Dit zijn alle vereiste velden volgens de Chiron-wetgeving."
    },
    {
      question: "Hoeveel kost rittenregistratie software?",
      answer: "APEX Tracker kost €69,95 per voertuig per maand bij 1 voertuig; vanaf 2 voertuigen €59,95, vanaf 6 €49,95 en vanaf 11 €39,95 (excl. BTW). U betaalt per voertuig, niet per chauffeur. Eén wagen met 3 chauffeurs? U betaalt voor 1 voertuig. Uw abonnement start meteen: u registreert uw betaalmethode (SEPA of kaart) en de eerste periode wordt bij de start afgeschreven. Opzegbaar op elk moment; de opzegging gaat in op het einde van de betaalde periode."
    }
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* SEO */}
      <PageSEO
        title="Rittenregistratie App | Automatische Ritregistratie Taxi - APEX Tracker"
        description="Automatische rittenregistratie voor taxibedrijven in België. Chiron-compliant, offline modus, GPS tracking. Registreer elke rit automatisch. Opzegbaar op elk moment."
        canonical="/rittenregistratie"
        type="website"
      />
      
      <BreadcrumbSchema
        items={[
          { name: "Home", url: "https://apextracker.be" },
          { name: "Rittenregistratie", url: "https://apextracker.be/rittenregistratie" }
        ]}
      />
      
      <SoftwareApplicationSchema
        name="APEX Tracker - Rittenregistratie App"
        description="Automatische rittenregistratie app voor Belgische taxibedrijven. Chiron-koppeling, GPS tracking, offline modus."
        applicationCategory="BusinessApplication"
        operatingSystem="Web, iOS, Android"
      />

      <HowToSchema
        name="Rittenregistratie instellen met APEX Tracker"
        description="In 3 stappen automatische rittenregistratie activeren voor uw taxibedrijf"
        totalTime="PT5M"
        steps={[
          { name: "Account aanmaken", text: "Registreer uw bedrijf met KBO-nummer en exploitatievergunning. Duurt minder dan 2 minuten." },
          { name: "Voertuigen & chauffeurs toevoegen", text: "Voeg uw voertuigen toe met nummerplaat en wijs chauffeurs toe. Elke chauffeur ontvangt eigen login credentials." },
          { name: "Chiron API koppelen", text: "Voer uw Chiron API credentials in. APEX Tracker test automatisch de verbinding en stuurt een testrit door ter verificatie." }
        ]}
      />
      
      <FAQPageSchema faqs={faqs} />

      <Navbar />

      {/* Hero Section */}
      <section className="dark bg-background px-5 pb-16 pt-28 text-foreground sm:px-8 md:pb-24 md:pt-36">
        <div className="max-w-4xl mx-auto">
          <Badge variant="outline" className="mb-4">
            Automatische Ritregistratie
          </Badge>
          
          <h1 className="mb-6 max-w-4xl text-balance text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl md:text-6xl">
            Rittenregistratie voor Taxibedrijven in België
          </h1>
          
          <p className="text-lg md:text-xl text-muted-foreground mb-8 max-w-3xl leading-relaxed">
            Registreer ritgegevens automatisch volgens de Belgische regelgeving. 
            Uw chauffeur tikt START/STOP — APEX Tracker doet de rest. Geen handwerk, 
            minder handmatige invoer en een duidelijkere opvolging.
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 ">
            <Button size="xl" onClick={scrollToForm} className="gap-2">
              Start nu
              <ArrowRight className="w-4 h-4" />
            </Button>
            <Button size="xl" variant="outline" className="bg-transparent" asChild>
              <Link to="/taxi-software">Bekijk alle functies</Link>
            </Button>
          </div>

          {/* Trust indicators */}
          <div className="mt-8 flex flex-wrap  gap-6 text-sm text-muted-foreground">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-primary" />
              Chiron-registratie en opvolging
            </span>
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-primary" />
              Werkt offline
            </span>
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-primary" />
              Verzendstatus inzichtelijk
            </span>
          </div>
        </div>
      </section>

        <ProductScreenSection src={ridesScreen} alt="Rittenlijst in het managerdashboard van APEX Tracker" />

      {/* What is Section */}
      <section className="py-16 px-4 sm:px-6 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-6">
            Wat is Rittenregistratie en Waarom is het Verplicht?
          </h2>
          
          <div className="prose prose-lg max-w-none text-muted-foreground space-y-4">
            <p>
              <strong>Rittenregistratie</strong> is het systematisch vastleggen van alle gegevens van elke taxirit: 
              vertrek- en aankomstlocatie, tijdstippen, chauffeur, voertuig en uniek ritnummer. In België is dit 
              wettelijk verplicht via het <Link to="/chiron-koppeling" className="text-primary hover:underline">Chiron-systeem</Link> 
              voor alle taxibedrijven met een Vlaamse exploitatievergunning.
            </p>
            
            <p>
              Het doel van verplichte rittenregistratie is drieledig: bestrijding van zwartwerk in de taxisector, 
              waarborging van eerlijke concurrentie, en verbetering van passagiersveiligheid. Bij elke rit moeten 
              de volgende gegevens naar Chiron worden doorgestuurd:
            </p>
            
            <ul className="list-disc pl-6 space-y-2">
              <li><strong>Identificatie:</strong> uniek ritnummer, exploitatievergunning nummer</li>
              <li><strong>Vertrek:</strong> GPS-coördinaten, tijdstip, chauffeur ID (bestuurderspasnummer)</li>
              <li><strong>Aankomst:</strong> GPS-coördinaten, eindtijd, voertuig nummerplaat</li>
            </ul>
            
            <p>
              Handmatige rittenregistratie is toegestaan maar uiterst foutgevoelig. Handmatige registratie vraagt extra opvolging en kan invoerfouten veroorzaken. Automatische <strong>rittenregistratie software</strong> helpt die risico’s te beperken.
            </p>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4 text-center">
            Hoe Werkt Automatische Rittenregistratie?
          </h2>
          <p className="text-center text-muted-foreground mb-12 max-w-2xl mx-auto">
            In 3 simpele stappen van handmatige administratie naar automatische registratie
          </p>
          
          <div className="grid md:grid-cols-3 gap-8">
            <div className="text-center">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl font-bold text-primary">1</span>
              </div>
              <h3 className="font-semibold text-foreground mb-2">Chauffeur Tikt START</h3>
              <p className="text-sm text-muted-foreground">
                Bij het begin van een rit opent de chauffeur de app en tikt op de grote START-knop. 
                GPS-coördinaten en tijdstip worden automatisch vastgelegd.
              </p>
            </div>
            
            <div className="text-center">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl font-bold text-primary">2</span>
              </div>
              <h3 className="font-semibold text-foreground mb-2">Rit Wordt Geregistreerd</h3>
              <p className="text-sm text-muted-foreground">
                APEX Tracker stuurt de startgegevens direct naar het Chiron-systeem. 
                Bij aankomst tikt de chauffeur STOP en worden de eindgegevens doorgestuurd.
              </p>
            </div>
            
            <div className="text-center">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl font-bold text-primary">3</span>
              </div>
              <h3 className="font-semibold text-foreground mb-2">Alles Staat in Uw Dashboard</h3>
              <p className="text-sm text-muted-foreground">
                Alle ritten zijn direct zichtbaar in uw manager dashboard. 
                Export met één klik voor audits of inspecties.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-16 px-4 sm:px-6 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4 text-center">
            Functies van Onze Rittenregistratie App
          </h2>
          <p className="text-center text-muted-foreground mb-12 max-w-2xl mx-auto">
            Alles wat u nodig heeft voor foutloze, wettelijk conforme ritregistratie
          </p>
          
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <Card>
              <CardContent className="pt-6">
                <Zap className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">Real-time Registratie</h3>
                <p className="text-sm text-muted-foreground">
                  Ritten worden direct bij start en stop doorgestuurd naar Chiron. 
                  Geen vertraging, geen handmatige invoer achteraf.
                </p>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <MapPin className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">GPS Tracking</h3>
                <p className="text-sm text-muted-foreground">
                  Automatische GPS-coördinaten bij vertrek en aankomst. 
                  Nauwkeurige locatiebepaling voor elke rit.
                </p>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <WifiOff className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">Offline Modus</h3>
                <p className="text-sm text-muted-foreground">
                  Werkt zonder internet. Data wordt lokaal opgeslagen en 
                  automatisch gesynchroniseerd later.
                </p>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <RefreshCw className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">Auto-Retry</h3>
                <p className="text-sm text-muted-foreground">
                  Bij API-storingen worden berichten automatisch opnieuw verzonden. 
                  Tot 72 uur retry-mechanisme.
                </p>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <Eye className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">Rittenoverzicht</h3>
                <p className="text-sm text-muted-foreground">
                  Alle ritten in één overzichtelijk dashboard. 
                  Filter op chauffeur, voertuig, datum of status.
                </p>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <Download className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">Export & Rapportage</h3>
                <p className="text-sm text-muted-foreground">
                  Exporteer rittenlijsten als PDF of CSV met één klik. 
                  Altijd klaar voor inspectie of audit.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Comparison: Manual vs Auto */}
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4 text-center">
            Handmatige vs. Automatische Rittenregistratie
          </h2>
          <p className="text-center text-muted-foreground mb-12">
            Waarom automatisering essentieel is voor uw taxibedrijf
          </p>
          
          <div className="grid md:grid-cols-2 gap-8">
            <Card className="border-destructive/30">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-destructive">
                  <AlertTriangle className="w-5 h-5" />
                  Handmatige Registratie
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3 text-muted-foreground">
                  <li className="flex items-start gap-2">
                    <span className="text-destructive mt-1">✗</span>
                    <span>Elke rit zelf invoeren</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-destructive mt-1">✗</span>
                    <span>Handmatige invoer en opvolging</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-destructive mt-1">✗</span>
                    <span>Risico op vergeten ritten</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-destructive mt-1">✗</span>
                    <span>Geen offline mogelijkheid</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-destructive mt-1">✗</span>
                    <span>Wettelijk risico bij niet-naleving</span>
                  </li>
                </ul>
              </CardContent>
            </Card>
            
            <Card className="border-primary/30">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-primary">
                  <CheckCircle2 className="w-5 h-5" />
                  APEX Tracker (Automatisch)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3 text-muted-foreground">
                  <li className="flex items-start gap-2">
                    <span className="text-primary mt-1">✓</span>
                    <span>Ritgegevens automatisch ingevuld</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-primary mt-1">✓</span>
                    <span>Automatische validatie en opvolging</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-primary mt-1">✓</span>
                    <span>Elke rit automatisch vastgelegd</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-primary mt-1">✓</span>
                    <span>Volledig offline werkend</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-primary mt-1">✓</span>
                    <span>Verzendstatus per rit inzichtelijk</span>
                  </li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-16 px-4 sm:px-6 bg-muted/30" id="faq">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4 text-center">
            Veelgestelde Vragen over Rittenregistratie
          </h2>
          <p className="text-center text-muted-foreground mb-12">
            Alles wat u wilt weten over rittenregistratie in België
          </p>
          
          <div className="space-y-6">
            {faqs.map((faq, index) => (
              <Card key={index}>
                <CardHeader>
                  <CardTitle className="text-lg">{faq.question}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground">{faq.answer}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section ref={formRef} className="py-16 px-4 sm:px-6 bg-primary/5">
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4">
            Start met Automatische Rittenregistratie
          </h2>
          <p className="text-muted-foreground mb-8">
            Opzegbaar op elk moment • betaling via SEPA of kaart
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button size="lg" asChild>
              <Link to={REGISTRATION_PATH} className="gap-2">
                Start nu
                <ArrowRight className="w-4 h-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <WhatsAppLink topic="question" className="gap-2"><WhatsAppIcon className="w-4 h-4 shrink-0" />Stel een vraag via WhatsApp</WhatsAppLink>
            </Button>
          </div>
          
          <div className="mt-8 flex flex-wrap justify-center gap-6 text-sm text-muted-foreground">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-primary" />
              Opzegbaar op elk moment
            </span>
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-primary" />
              Chiron compliant
            </span>
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-primary" />
              Belgische support
            </span>
          </div>
        </div>
      </section>

      {/* Internal Links Section */}
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-xl font-semibold text-foreground mb-6 text-center">
            Gerelateerde Onderwerpen
          </h2>
          
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Link 
              to="/taxi-software" 
              className="p-4 border rounded-lg hover:border-primary transition-colors text-center"
            >
              <Smartphone className="w-8 h-8 text-primary mx-auto mb-2" />
              <span className="font-medium">Taxi Software</span>
              <p className="text-sm text-muted-foreground mt-1">Complete oplossing</p>
            </Link>
            
            <Link 
              to="/chiron-ritregistratie" 
              className="p-4 border rounded-lg hover:border-primary transition-colors text-center"
            >
              <Shield className="w-8 h-8 text-primary mx-auto mb-2" />
              <span className="font-medium">Chiron Registratie</span>
              <p className="text-sm text-muted-foreground mt-1">Technische details</p>
            </Link>
            
            <Link 
              to="/chiron-boetes-taxi" 
              className="p-4 border rounded-lg hover:border-primary transition-colors text-center"
            >
              <AlertTriangle className="w-8 h-8 text-primary mx-auto mb-2" />
              <span className="font-medium">Boetes Vermijden</span>
              <p className="text-sm text-muted-foreground mt-1">Sancties & preventie</p>
            </Link>
            
            <Link 
              to="/fleet-management" 
              className="p-4 border rounded-lg hover:border-primary transition-colors text-center"
            >
              <BarChart3 className="w-8 h-8 text-primary mx-auto mb-2" />
              <span className="font-medium">Fleet Management</span>
              <p className="text-sm text-muted-foreground mt-1">Wagenparkbeheer</p>
            </Link>
          </div>
        </div>
      </section>

      <Footer onRegister={scrollToForm} />
    </div>
  );
};

export default RittenregistratiePage;
