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
  Wifi, 
  WifiOff,
  MapPin,
  FileCheck,
  AlertTriangle,
  Building2,
  Phone,
  Users,
  Car
} from "lucide-react";
import Navbar from "@/components/onboarding/Navbar";
import Footer from "@/components/onboarding/Footer";
import { PageSEO } from "@/components/seo/PageSEO";
import { 
  BreadcrumbSchema, 
  FAQPageSchema, 
  SoftwareApplicationSchema 
} from "@/components/seo/JsonLd";

const ChironTaxiSoftwarePage = () => {
  const formRef = useRef<HTMLDivElement>(null);

  const navigate = useNavigate();
  // Landing pages have no form of their own: go straight to the registration form.
  const scrollToForm = () => navigate(REGISTRATION_PATH);

  const scrollToSection = (sectionId: string) => {
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: "smooth" });
    }
  };

  const faqs = [
    {
      question: "Wat is Chiron taxi software precies?",
      answer: "Chiron taxi software is een applicatie die automatisch uw ritgegevens registreert en doorstuurt naar het Vlaamse Chiron-systeem. Dit is wettelijk verplicht voor alle taxibedrijven met een Vlaamse exploitatievergunning sinds het Decreet van 29 maart 2019."
    },
    {
      question: "Is Chiron software verplicht voor mijn taxibedrijf?",
      answer: "Ja, alle taxibedrijven met een Vlaamse exploitatievergunning zijn wettelijk verplicht om ritten te registreren via het Chiron-systeem. Handmatige registratie is toegestaan, maar foutgevoelig en tijdrovend. Automatische software zoals APEX Tracker elimineert menselijke fouten."
    },
    {
      question: "Hoeveel kost Chiron taxi software?",
      answer: "APEX Tracker kost €69,95 per voertuig per maand bij 1 voertuig; vanaf 2 voertuigen €59,95, vanaf 6 €49,95 en vanaf 11 €39,95 (excl. BTW). Uniek: u betaalt per voertuig, niet per chauffeur. Eén wagen met 3 chauffeurs? U betaalt voor 1 voertuig."
    },
    {
      question: "Hoe snel kan ik starten met Chiron software?",
      answer: "Uw account staat binnen enkele minuten klaar. Zodra wij alle nodige gegevens hebben, is uw Chiron-koppeling binnen 1 werkdag operationeel. Registreer, voer uw Chiron API-gegevens in en voeg voertuigen en chauffeurs toe. Geen technische kennis vereist; wij begeleiden u via WhatsApp bij de setup."
    },
    {
      question: "Werkt de software ook zonder internet?",
      answer: "Ja, APEX Tracker werkt volledig offline. Ritgegevens worden lokaal opgeslagen en automatisch gesynchroniseerd zodra er weer verbinding is. Ook in tunnels of gebieden met slecht bereik blijven ritten op het toestel bewaard tot ze verzonden zijn."
    },
    {
      question: "Wat als de Chiron API storing heeft?",
      answer: "Bij storingen worden berichten automatisch in een wachtrij geplaatst en tot 72 uur later opnieuw verzonden. U ontvangt een notificatie bij langdurige storingen. Uw data is altijd veilig."
    },
    {
      question: "Kan ik APEX Tracker gratis uitproberen?",
      answer: "Start met een 7-daagse gratis proefperiode. U registreert uw betaalmethode bij aanvang; de eerste afschrijving gebeurt pas op dag 8. Opzegbaar op elk moment."
    }
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* SEO */}
      <PageSEO
        title="Chiron Taxi Software | Automatische Ritregistratie - APEX Tracker"
        description="Chiron taxi software voor Vlaamse taxibedrijven. Automatische ritregistratie, 100% compliant met Chiron wetgeving. 7 dagen gratis uitproberen."
        canonical="/chiron-taxi-software"
        type="website"
      />
      
      <BreadcrumbSchema
        items={[
          { name: "Home", url: "https://apextracker.be" },
          { name: "Chiron Taxi Software", url: "https://apextracker.be/chiron-taxi-software" }
        ]}
      />
      
      <SoftwareApplicationSchema
        name="APEX Tracker - Chiron Taxi Software"
        description="Automatische Chiron ritregistratie software voor Belgische taxibedrijven. 100% compliant met Vlaamse wetgeving."
        applicationCategory="BusinessApplication"
        operatingSystem="Web, iOS, Android"
      />
      
      <FAQPageSchema faqs={faqs} />

      <Navbar onScrollToSection={scrollToSection} />

      {/* Hero Section */}
      <section className="pt-24 pb-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto text-center">
          <Badge variant="outline" className="mb-4">
            Chiron Compliant Software
          </Badge>
          
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-foreground mb-6">
            Chiron Taxi Software voor Belgische Taxibedrijven
          </h1>
          
          <p className="text-lg md:text-xl text-muted-foreground mb-8 max-w-3xl mx-auto leading-relaxed">
            Chiron taxi software automatiseert uw wettelijk verplichte ritregistratie. Elke rit wordt real-time 
            doorgestuurd naar het Vlaamse overheidsportaal. Geen handwerk, minder fouten, geen stress bij controles.
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button size="lg" onClick={scrollToForm} className="gap-2">
              Start 7 dagen gratis
              <ArrowRight className="w-4 h-4" />
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link to="/chiron-wetgeving">Lees de wetgeving</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* What is Chiron Section */}
      <section className="py-16 px-4 sm:px-6 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-6">
            Wat is Chiron Taxi Software?
          </h2>
          
          <div className="prose prose-lg max-w-none text-muted-foreground space-y-4">
            <p>
              <strong>Chiron taxi software</strong> is een applicatie die automatisch uw ritgegevens registreert en 
              doorstuurt naar het Vlaamse Chiron-systeem. Sinds het <em>Decreet van 29 maart 2019</em> betreffende 
              het individueel bezoldigd personenvervoer (IBP) zijn alle Vlaamse taxibedrijven wettelijk verplicht 
              om elke rit te registreren.
            </p>
            
            <p>
              Het Chiron-systeem is het centrale overheidsportaal waar alle ritgegevens worden verzameld voor 
              controle en handhaving. Bij elke rit moeten de volgende gegevens worden doorgegeven:
            </p>
            
            <ul className="list-disc pl-6 space-y-2">
              <li><strong>Vertrekgegevens:</strong> GPS-coördinaten, tijdstip, chauffeur ID, voertuig nummerplaat</li>
              <li><strong>Aankomstgegevens:</strong> GPS-coördinaten, eindtijd, gereden afstand, ritprijs</li>
              <li><strong>Identificatie:</strong> Uniek ritnummer, exploitatievergunning nummer</li>
            </ul>
            
            <p>
              Handmatige registratie is toegestaan, maar uiterst foutgevoelig. Eén vergeten rit of typfout kan 
              leiden tot een proces-verbaal en een wettelijke sanctie. Automatische Chiron-software helpt ontbrekende registraties en invoerfouten te beperken.
            </p>
          </div>
        </div>
      </section>

      {/* Legal Framework Section */}
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-6">
            Wettelijk Kader: Waarom is Chiron Verplicht?
          </h2>
          
          <Card className="mb-8">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-primary" />
                Decreet van 29 maart 2019
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-muted-foreground">
              <p>
                Het Vlaamse <strong>Decreet betreffende het individueel bezoldigd personenvervoer</strong> 
                verplicht alle exploitanten met een Vlaamse vergunning om ritten te registreren via het 
                Chiron-systeem. Dit geldt voor:
              </p>
              
              <ul className="list-disc pl-6 space-y-2">
                <li>Taxibedrijven met straattaxi-activiteiten</li>
                <li>Ceremoniewagen-exploitanten</li>
                <li>Openbaarvervoertaxi-exploitanten (OVT)</li>
                <li>Vervoerders op afroep (VVA)</li>
              </ul>
              
              <p>
                De wetgeving is bedoeld om zwartwerk tegen te gaan, eerlijke concurrentie te waarborgen 
                en de veiligheid van passagiers te verbeteren. Meer details vindt u op onze 
                <Link to="/chiron-wetgeving" className="text-primary hover:underline ml-1">
                  Chiron wetgeving pagina
                </Link>.
              </p>
            </CardContent>
          </Card>
          
          <div className="grid md:grid-cols-2 gap-6">
            <Card className="border-destructive/30">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-destructive">
                  <AlertTriangle className="w-5 h-5" />
                  Sancties bij Niet-Naleving
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3 text-muted-foreground">
                  <li className="flex items-start gap-2">
                    <span className="text-destructive font-bold">€26–€10.000</span>
                    <span>mogelijke geldboete via de politierechtbank</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-destructive font-bold">8 dagen–3 maanden</span>
                    <span>mogelijke gevangenisstraf</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-destructive font-bold">Vergunning</span>
                    <span>kan door de gemeente worden geschorst of ingetrokken</span>
                  </li>
                </ul>
              </CardContent>
            </Card>
            
            <Card className="border-primary/30">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-primary">
                  <CheckCircle2 className="w-5 h-5" />
                  Met APEX Tracker
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3 text-muted-foreground">
                  <li className="flex items-start gap-2">
                    <span className="text-primary font-bold">Inzicht</span>
                    <span>in registratie- en verzendstatus</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-primary font-bold">100%</span>
                    <span>automatische registratie</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-primary font-bold">99,5%</span>
                    <span>beschikbaarheidsdoel (SLA)</span>
                  </li>
                </ul>
              </CardContent>
            </Card>
          </div>
          <p className="mt-6 text-sm text-muted-foreground">
            Bronnen: <a href="https://codex.vlaanderen.be/PrintDocument.ashx?id=1031682" target="_blank" rel="noreferrer" className="text-primary hover:underline">Taxidecreet</a> en <a href="https://codex.vlaanderen.be/PrintDocument.ashx?id=1038524" target="_blank" rel="noreferrer" className="text-primary hover:underline">besluit van 9 juni 2023</a>.
          </p>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-16 px-4 sm:px-6 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4 text-center">
            Wat Moet Chiron Taxi Software Kunnen?
          </h2>
          <p className="text-center text-muted-foreground mb-12 max-w-2xl mx-auto">
            De beste Chiron software combineert automatisering met betrouwbaarheid. 
            Dit is wat u nodig heeft:
          </p>
          
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <Card>
              <CardContent className="pt-6">
                <Clock className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">Real-time Registratie</h3>
                <p className="text-sm text-muted-foreground">
                  Ritten worden direct bij start en stop doorgestuurd naar Chiron. Geen vertraging, geen handwerk.
                </p>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <MapPin className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">GPS Tracking</h3>
                <p className="text-sm text-muted-foreground">
                  Automatische GPS-coördinaten bij vertrek en aankomst. Nauwkeurige afstandsberekening.
                </p>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <Wifi className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">API Communicatie</h3>
                <p className="text-sm text-muted-foreground">
                  Directe, beveiligde verbinding met de Chiron API. Automatische retry bij storingen.
                </p>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <WifiOff className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">Offline Modus</h3>
                <p className="text-sm text-muted-foreground">
                  Werkt zonder internet. Data wordt lokaal opgeslagen en later gesynchroniseerd.
                </p>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <FileCheck className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">Data Validatie</h3>
                <p className="text-sm text-muted-foreground">
                  Automatische controle op volledigheid. Voorkomt ongeldige of incomplete registraties.
                </p>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <Users className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">Manager Dashboard</h3>
                <p className="text-sm text-muted-foreground">
                  Overzicht van alle ritten, chauffeurs en voertuigen. Export voor audits en inspecties.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Comparison Table */}
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4 text-center">
            Manueel vs. Automatische Chiron Software
          </h2>
          <p className="text-center text-muted-foreground mb-12">
            Vergelijk de twee methodes en ontdek waarom automatisering essentieel is
          </p>
          
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-4 px-4 font-semibold">Aspect</th>
                  <th className="text-left py-4 px-4 font-semibold text-destructive">Handmatig</th>
                  <th className="text-left py-4 px-4 font-semibold text-primary">APEX Tracker</th>
                </tr>
              </thead>
              <tbody className="text-muted-foreground">
                <tr className="border-b">
                  <td className="py-4 px-4">Tijdsinvestering</td>
                  <td className="py-4 px-4">4+ uur per week</td>
                  <td className="py-4 px-4 text-primary">0 minuten</td>
                </tr>
                <tr className="border-b">
                  <td className="py-4 px-4">Foutkans</td>
                  <td className="py-4 px-4">Handmatige controle nodig</td>
                  <td className="py-4 px-4 text-primary">Automatische validatie</td>
                </tr>
                <tr className="border-b">
                  <td className="py-4 px-4">Real-time registratie</td>
                  <td className="py-4 px-4">Nee, achteraf</td>
                  <td className="py-4 px-4 text-primary">Ja, direct</td>
                </tr>
                <tr className="border-b">
                  <td className="py-4 px-4">Offline werken</td>
                  <td className="py-4 px-4">Niet mogelijk</td>
                  <td className="py-4 px-4 text-primary">Volledig ondersteund</td>
                </tr>
                <tr className="border-b">
                  <td className="py-4 px-4">Audit trail</td>
                  <td className="py-4 px-4">Handmatige export</td>
                  <td className="py-4 px-4 text-primary">Automatische logging</td>
                </tr>
                <tr>
                  <td className="py-4 px-4">Boeterisico</td>
                  <td className="py-4 px-4 text-destructive">Hoog</td>
                  <td className="py-4 px-4 text-primary">Minimaal</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Why APEX Section */}
      <section className="py-16 px-4 sm:px-6 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4 text-center">
            Waarom APEX Tracker de Beste Keuze Is
          </h2>
          <p className="text-center text-muted-foreground mb-12">
            Wat ons onderscheidt van andere Chiron taxi software
          </p>
          
          <div className="grid md:grid-cols-2 gap-8">
            <div className="space-y-6">
              <div className="flex gap-4">
                <div className="flex-shrink-0">
                  <Car className="w-8 h-8 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold text-foreground mb-1">Per Voertuig, Niet Per Chauffeur</h3>
                  <p className="text-sm text-muted-foreground">
                    U betaalt per voertuig, ongeacht hoeveel chauffeurs erop rijden. Eén wagen met 3 chauffeurs? 
                    U betaalt voor 1 voertuig.
                  </p>
                </div>
              </div>
              
              <div className="flex gap-4">
                <div className="flex-shrink-0">
                  <Building2 className="w-8 h-8 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold text-foreground mb-1">Belgisch Bedrijf, Belgische Support</h3>
                  <p className="text-sm text-muted-foreground">
                    APEX Tracker is ontwikkeld door Frades BV uit Gent. Nederlandstalige support, 
                    kennis van lokale wetgeving en BTW-conforme facturatie.
                  </p>
                </div>
              </div>
              
              <div className="flex gap-4">
                <div className="flex-shrink-0">
                  <Shield className="w-8 h-8 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold text-foreground mb-1">99,5% beschikbaarheidsdoel</h3>
                  <p className="text-sm text-muted-foreground">
                    Wij streven naar 99,5% beschikbaarheid (streefdoel, geen garantie). 
                    24/7 monitoring zorgt voor proactieve probleemdetectie.
                  </p>
                </div>
              </div>
            </div>
            
            <div className="space-y-6">
              <div className="flex gap-4">
                <div className="flex-shrink-0">
                  <Phone className="w-8 h-8 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold text-foreground mb-1">Simpele Chauffeur App</h3>
                  <p className="text-sm text-muted-foreground">
                    Één grote START/STOP knop. Geen training nodig. Werkt offline. 
                    Uw chauffeurs hoeven alleen te tikken — wij doen de rest.
                  </p>
                </div>
              </div>
              
              <div className="flex gap-4">
                <div className="flex-shrink-0">
                  <CheckCircle2 className="w-8 h-8 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold text-foreground mb-1">7 dagen gratis proberen</h3>
                  <p className="text-sm text-muted-foreground">
                    7 dagen gratis • eerste afschrijving op dag 8 • opzegbaar op elk moment 
                    Annuleer wanneer u wilt zonder kosten.
                  </p>
                </div>
              </div>
              
              <div className="flex gap-4">
                <div className="flex-shrink-0">
                  <FileCheck className="w-8 h-8 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold text-foreground mb-1">Audit-Ready Dashboard</h3>
                  <p className="text-sm text-muted-foreground">
                    Export rittenlijsten met één klik. Bij inspectie toont u direct alle 
                    geregistreerde ritten. Volledig transparant en compliant.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-16 px-4 sm:px-6" id="faq">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4 text-center">
            Veelgestelde Vragen over Chiron Taxi Software
          </h2>
          <p className="text-center text-muted-foreground mb-12">
            Antwoorden op de meest gestelde vragen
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
            Start Vandaag met Chiron Taxi Software
          </h2>
          <p className="text-muted-foreground mb-8">
            7 dagen gratis • eerste afschrijving op dag 8 • opzegbaar op elk moment
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button size="lg" asChild>
              <Link to={REGISTRATION_PATH} className="gap-2">
                Start 7 dagen gratis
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
              Setup in 5 minuten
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
            Meer over Chiron Compliance
          </h2>
          
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Link 
              to="/chiron-wetgeving" 
              className="p-4 border rounded-lg hover:border-primary transition-colors text-center"
            >
              <Shield className="w-8 h-8 text-primary mx-auto mb-2" />
              <span className="font-medium">Chiron Wetgeving</span>
              <p className="text-sm text-muted-foreground mt-1">Volledige wettelijke info</p>
            </Link>
            
            <Link 
              to="/chiron-ritregistratie" 
              className="p-4 border rounded-lg hover:border-primary transition-colors text-center"
            >
              <FileCheck className="w-8 h-8 text-primary mx-auto mb-2" />
              <span className="font-medium">Chiron Ritregistratie</span>
              <p className="text-sm text-muted-foreground mt-1">Gids voor registratie</p>
            </Link>
            
            <Link 
              to="/chiron-ready-taxi" 
              className="p-4 border rounded-lg hover:border-primary transition-colors text-center"
            >
              <CheckCircle2 className="w-8 h-8 text-primary mx-auto mb-2" />
              <span className="font-medium">Chiron Ready Checklist</span>
              <p className="text-sm text-muted-foreground mt-1">Compliance check</p>
            </Link>
            
            <Link 
              to="/chiron-digitaal-vs-fysiek" 
              className="p-4 border rounded-lg hover:border-primary transition-colors text-center"
            >
              <Phone className="w-8 h-8 text-primary mx-auto mb-2" />
              <span className="font-medium">Digitaal vs. Fysiek</span>
              <p className="text-sm text-muted-foreground mt-1">Software of hardware?</p>
            </Link>
          </div>
        </div>
      </section>

      <Footer onScrollToForm={scrollToForm} />
    </div>
  );
};

export default ChironTaxiSoftwarePage;
