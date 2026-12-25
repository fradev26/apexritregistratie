import { ProductScreenSection } from '@/components/ProductScreenSection';
import overviewScreen from '@/assets/manager-overview-screen.webp';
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
  Car,
  BarChart3,
  Zap,
  Globe
} from "lucide-react";
import Navbar from "@/components/onboarding/Navbar";
import Footer from "@/components/onboarding/Footer";
import { PageSEO } from "@/components/seo/PageSEO";
import { 
  BreadcrumbSchema, 
  FAQPageSchema, 
  SoftwareApplicationSchema 
} from "@/components/seo/JsonLd";

const TaxiSoftwarePage = () => {
  const formRef = useRef<HTMLDivElement>(null);

  const navigate = useNavigate();
  // Landing pages have no form of their own: go straight to the registration form.
  const scrollToForm = () => navigate(REGISTRATION_PATH);


  const faqs = [
    {
      question: "Wat is taxi software precies?",
      answer: "Taxi software is een digitaal platform waarmee taxibedrijven hun volledige bedrijfsvoering beheren: ritregistratie, chauffeursbeheer, voertuigbeheer, facturatie en wettelijke compliance. APEX Tracker combineert al deze functies in één gebruiksvriendelijke oplossing, specifiek ontwikkeld voor de Belgische markt."
    },
    {
      question: "Waarom heb ik taxi software nodig in België?",
      answer: "In België (Vlaanderen) bent u wettelijk verplicht om elke rit te registreren via het Chiron-systeem. Handmatige registratie is foutgevoelig en tijdrovend. Taxi software automatiseert dit proces volledig, helpt ontbrekende registraties te voorkomen, en bespaart u uren administratie per week."
    },
    {
      question: "Hoeveel kost taxi software voor mijn bedrijf?",
      answer: "APEX Tracker kost €69,95 per voertuig per maand bij 1 voertuig; vanaf 2 voertuigen €59,95, vanaf 6 €49,95 en vanaf 11 €39,95 (excl. BTW). Uniek: u betaalt per voertuig, niet per chauffeur. Eén wagen met 3 chauffeurs? U betaalt voor 1 voertuig."
    },
    {
      question: "Is er een gratis proefperiode?",
      answer: "Nee. Uw abonnement start meteen: u registreert uw betaalmethode (SEPA of kaart) en de eerste periode wordt bij de start afgeschreven. Opzegbaar op elk moment; de opzegging gaat in op het einde van de betaalde periode."
    },
    {
      question: "Werkt de taxi software ook offline?",
      answer: "Ja, APEX Tracker werkt volledig offline. Ritgegevens worden lokaal opgeslagen op het toestel van de chauffeur en automatisch gesynchroniseerd zodra er weer verbinding is. Ideaal voor ritten in tunnels, parkeergarages of gebieden met slecht bereik."
    },
    {
      question: "Is de software geschikt voor kleine taxibedrijven?",
      answer: "Absoluut. APEX Tracker is ontworpen voor bedrijven van 1 tot 100+ voertuigen. Het Starter-plan is voor 1 voertuig, het Team-plan voor 2 tot 5 voertuigen. U betaalt alleen voor wat u gebruikt en kunt op elk moment upgraden."
    },
    {
      question: "Hoe verschilt APEX Tracker van andere taxi software?",
      answer: "APEX Tracker komt van een Belgisch bedrijf en is gebouwd rond Chiron. U krijgt automatische ritregistratie, dispatch, vlootbeheer en een app die ook zonder internet werkt in één abonnement. U betaalt per voertuig, niet per chauffeur."
    }
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* SEO */}
      <PageSEO
        title="Taxi Software België | Ritregistratie & Fleet Management - APEX Tracker"
        description="Taxi software voor Belgische taxibedrijven. Automatische ritregistratie, Chiron-compliant, fleet management en chauffeursbeheer. €39,95–€69,95/voertuig/maand. Opzegbaar op elk moment."
        canonical="/taxi-software"
        type="website"
      />
      
      <BreadcrumbSchema
        items={[
          { name: "Home", url: "https://apextracker.be" },
          { name: "Taxi Software", url: "https://apextracker.be/taxi-software" }
        ]}
      />
      
      <SoftwareApplicationSchema
        name="APEX Tracker - Taxi Software België"
        description="Complete taxi software voor Belgische taxibedrijven. Automatische Chiron ritregistratie, fleet management, chauffeursbeheer en offline modus."
        applicationCategory="BusinessApplication"
        operatingSystem="Web, iOS, Android"
      />
      
      <FAQPageSchema faqs={faqs} />

      <Navbar />

      {/* Hero Section */}
      <section className="dark bg-background px-5 pb-16 pt-28 text-foreground sm:px-8 md:pb-24 md:pt-36">
        <div className="max-w-4xl mx-auto">
          <Badge variant="outline" className="mb-4">
            Taxisoftware voor Vlaanderen
          </Badge>
          
          <h1 className="mb-6 max-w-4xl text-balance text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl md:text-6xl">
            Taxi Software voor Belgische Taxibedrijven
          </h1>
          
          <p className="text-lg md:text-xl text-muted-foreground mb-8 max-w-3xl leading-relaxed">
            Alles wat uw taxibedrijf nodig heeft in één platform: automatische ritregistratie, 
            Chiron-compliance, fleet management en chauffeursbeheer. Gebouwd voor België, 
            door een Belgisch bedrijf.
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 ">
            <Button size="xl" onClick={scrollToForm} className="gap-2">
              Start nu
              <ArrowRight className="w-4 h-4" />
            </Button>
            <Button size="xl" variant="outline" className="bg-transparent" asChild>
              <Link to="/rittenregistratie">Ritregistratie bekijken</Link>
            </Button>
          </div>

          {/* Trust indicators */}
          <div className="mt-8 flex flex-wrap  gap-6 text-sm text-muted-foreground">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-primary" />
              Chiron compliant
            </span>
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-primary" />
              Offline modus
            </span>
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-primary" />
              Belgische support
            </span>
          </div>
        </div>
      </section>

        <ProductScreenSection src={overviewScreen} alt="Overzicht in het managerdashboard van APEX Tracker, met ritten en chauffeurs" height={900} />

      {/* Problem Section */}
      <section className="py-16 px-4 sm:px-6 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-6">
            Waarom Heeft Uw Taxibedrijf Software Nodig?
          </h2>
          
          <div className="prose prose-lg max-w-none text-muted-foreground space-y-4">
            <p>
              Een <strong>taxibedrijf</strong> in België runnen is complexer dan ooit. Naast het dagelijks beheer van 
              chauffeurs en voertuigen, bent u wettelijk verplicht om elke rit te registreren via het 
              <Link to="/chiron-koppeling" className="text-primary hover:underline mx-1">Chiron-systeem</Link>.
              Handmatige administratie kost u uren per week en is foutgevoelig.
            </p>
            
            <p>
              <strong>Taxi software</strong> lost deze problemen op door alles te automatiseren: van ritregistratie 
              tot chauffeursbeheer, van GPS-tracking tot compliance-rapportage. Het resultaat? Minder administratie, 
              minder opvolgwerk, en meer tijd om uw bedrijf te laten groeien.
            </p>
          </div>

          {/* Pain points */}
          <div className="grid sm:grid-cols-3 gap-6 mt-8">
            <Card className="border-destructive/30">
              <CardContent className="pt-6 text-center">
                <AlertTriangle className="w-10 h-10 text-destructive mx-auto mb-3" />
                <h3 className="font-semibold text-foreground mb-2">Boeterisico</h3>
                <p className="text-sm text-muted-foreground">Geldboete van €26 tot €10.000 en/of gevangenisstraf mogelijk</p>
              </CardContent>
            </Card>
            <Card className="border-destructive/30">
              <CardContent className="pt-6 text-center">
                <Clock className="w-10 h-10 text-destructive mx-auto mb-3" />
                <h3 className="font-semibold text-foreground mb-2">Tijdverlies</h3>
                <p className="text-sm text-muted-foreground">Ritten achteraf overtypen kost elke week tijd</p>
              </CardContent>
            </Card>
            <Card className="border-destructive/30">
              <CardContent className="pt-6 text-center">
                <FileCheck className="w-10 h-10 text-destructive mx-auto mb-3" />
                <h3 className="font-semibold text-foreground mb-2">Fouten</h3>
                <p className="text-sm text-muted-foreground">Handmatige invoer vraagt extra controle</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4 text-center">
            Alles Wat Uw Taxibedrijf Nodig Heeft
          </h2>
          <p className="text-center text-muted-foreground mb-12 max-w-2xl mx-auto">
            APEX Tracker combineert ritregistratie, fleet management en compliance in één krachtig platform
          </p>
          
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <Card>
              <CardContent className="pt-6">
                <Zap className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">Automatische Ritregistratie</h3>
                <p className="text-sm text-muted-foreground">
                  Elke rit wordt automatisch geregistreerd en doorgestuurd naar Chiron. 
                  Uw chauffeur tikt START/STOP — wij doen de rest.
                </p>
                <Link to="/rittenregistratie" className="text-primary text-sm hover:underline mt-2 inline-block">
                  Meer over ritregistratie →
                </Link>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <Car className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">Fleet Management</h3>
                <p className="text-sm text-muted-foreground">
                  Beheer uw volledige wagenpark vanuit één dashboard. 
                  Voertuigen, toewijzingen en status in real-time.
                </p>
                <Link to="/fleet-management" className="text-primary text-sm hover:underline mt-2 inline-block">
                  Meer over fleet management →
                </Link>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <Users className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">Chauffeursbeheer</h3>
                <p className="text-sm text-muted-foreground">
                  Chauffeurs toevoegen, credentials genereren en toewijzen aan voertuigen. 
                  Elke chauffeur krijgt een eigen login.
                </p>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <MapPin className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">GPS Tracking</h3>
                <p className="text-sm text-muted-foreground">
                  Automatische GPS-coördinaten bij vertrek en aankomst. 
                  Nauwkeurige afstandsberekening voor elke rit.
                </p>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <WifiOff className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">Offline Modus</h3>
                <p className="text-sm text-muted-foreground">
                  Werkt zonder internet. Data wordt lokaal opgeslagen en 
                  later automatisch gesynchroniseerd.
                </p>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <BarChart3 className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">Dashboard & Rapportage</h3>
                <p className="text-sm text-muted-foreground">
                  Overzicht van alle ritten, chauffeurs en voertuigen. 
                  Export voor audits en inspecties met één klik.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Why APEX Section */}
      <section className="py-16 px-4 sm:px-6 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4 text-center">
            Waarom Taxibedrijven Kiezen voor APEX Tracker
          </h2>
          <p className="text-center text-muted-foreground mb-12">
            Specifiek gebouwd voor de Belgische taximarkt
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
                    U betaalt per voertuig, ongeacht hoeveel chauffeurs erop rijden. 
                    Eén wagen met 3 chauffeurs? U betaalt voor 1 voertuig.
                  </p>
                </div>
              </div>
              
              <div className="flex gap-4">
                <div className="flex-shrink-0">
                  <Shield className="w-8 h-8 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold text-foreground mb-1">Chiron-registratie</h3>
                  <p className="text-sm text-muted-foreground">
                    Automatische registratie volgens alle wettelijke vereisten. 
                    Helpt ontbrekende registraties en invoerfouten te beperken.
                  </p>
                </div>
              </div>
              
              <div className="flex gap-4">
                <div className="flex-shrink-0">
                  <Building2 className="w-8 h-8 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold text-foreground mb-1">Belgisch Bedrijf</h3>
                  <p className="text-sm text-muted-foreground">
                    Ontwikkeld door Frades BV uit Sint-Eloois-Winkel. Nederlandstalige support, 
                    kennis van lokale wetgeving en BTW-conforme facturatie.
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
                    Één grote START/STOP knop. Geen training nodig. 
                    Uw chauffeurs hoeven alleen te tikken — wij doen de rest.
                  </p>
                </div>
              </div>
              
              <div className="flex gap-4">
                <div className="flex-shrink-0">
                  <Globe className="w-8 h-8 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold text-foreground mb-1">Werkt Overal</h3>
                  <p className="text-sm text-muted-foreground">
                    Webapp die op elk toestel werkt. Geen installatie nodig. 
                    Werkt ook offline in tunnels en parkeergarages.
                  </p>
                </div>
              </div>
              
              <div className="flex gap-4">
                <div className="flex-shrink-0">
                  <Wifi className="w-8 h-8 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold text-foreground mb-1">99,5% beschikbaarheidsdoel</h3>
                  <p className="text-sm text-muted-foreground">
                    Wij streven naar 99,5% beschikbaarheid (streefdoel, geen garantie). 
                    24/7 monitoring voor proactieve probleemdetectie.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Comparison Table */}
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4 text-center">
            Zonder Software vs. Met APEX Tracker
          </h2>
          <p className="text-center text-muted-foreground mb-12">
            Ontdek het verschil dat taxi software maakt voor uw bedrijf
          </p>
          
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-4 px-4 font-semibold">Aspect</th>
                  <th className="text-left py-4 px-4 font-semibold text-destructive">Zonder Software</th>
                  <th className="text-left py-4 px-4 font-semibold text-primary">Met APEX Tracker</th>
                </tr>
              </thead>
              <tbody className="text-muted-foreground">
                <tr className="border-b">
                  <td className="py-4 px-4">Ritregistratie</td>
                  <td className="py-4 px-4">Handmatig, achteraf</td>
                  <td className="py-4 px-4 text-primary">Automatisch, real-time</td>
                </tr>
                <tr className="border-b">
                  <td className="py-4 px-4">Administratie</td>
                  <td className="py-4 px-4">Elke rit zelf invoeren</td>
                  <td className="py-4 px-4 text-primary">Ritgegevens automatisch ingevuld</td>
                </tr>
                <tr className="border-b">
                  <td className="py-4 px-4">Chiron compliance</td>
                  <td className="py-4 px-4">Onzeker, foutgevoelig</td>
                  <td className="py-4 px-4 text-primary">Automatische opvolging</td>
                </tr>
                <tr className="border-b">
                  <td className="py-4 px-4">Boeterisico</td>
                  <td className="py-4 px-4 text-destructive">Wettelijk risico bij niet-naleving</td>
                  <td className="py-4 px-4 text-primary">Helpt fouten beperken</td>
                </tr>
                <tr className="border-b">
                  <td className="py-4 px-4">Fleet overzicht</td>
                  <td className="py-4 px-4">Spreadsheets, chaos</td>
                  <td className="py-4 px-4 text-primary">Real-time dashboard</td>
                </tr>
                <tr>
                  <td className="py-4 px-4">Inspectie-voorbereiding</td>
                  <td className="py-4 px-4">Dagen werk</td>
                  <td className="py-4 px-4 text-primary">Eén klik export</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-16 px-4 sm:px-6 bg-muted/30" id="faq">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4 text-center">
            Veelgestelde Vragen over Taxi Software
          </h2>
          <p className="text-center text-muted-foreground mb-12">
            Alles wat u wilt weten over taxi software voor uw bedrijf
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
            Start met APEX Tracker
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
              Chiron-koppeling binnen 1 werkdag, zodra alles volledig is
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
            Ontdek Meer over APEX Tracker
          </h2>
          
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Link 
              to="/rittenregistratie" 
              className="p-4 border rounded-lg hover:border-primary transition-colors text-center"
            >
              <FileCheck className="w-8 h-8 text-primary mx-auto mb-2" />
              <span className="font-medium">Ritregistratie</span>
              <p className="text-sm text-muted-foreground mt-1">Automatische registratie</p>
            </Link>
            
            <Link 
              to="/fleet-management" 
              className="p-4 border rounded-lg hover:border-primary transition-colors text-center"
            >
              <Car className="w-8 h-8 text-primary mx-auto mb-2" />
              <span className="font-medium">Fleet Management</span>
              <p className="text-sm text-muted-foreground mt-1">Wagenparkbeheer</p>
            </Link>
            
            <Link 
              to="/chiron-taxi-software" 
              className="p-4 border rounded-lg hover:border-primary transition-colors text-center"
            >
              <Shield className="w-8 h-8 text-primary mx-auto mb-2" />
              <span className="font-medium">Chiron Software</span>
              <p className="text-sm text-muted-foreground mt-1">Compliance details</p>
            </Link>
            
            <Link 
              to="/chiron-wetgeving" 
              className="p-4 border rounded-lg hover:border-primary transition-colors text-center"
            >
              <Globe className="w-8 h-8 text-primary mx-auto mb-2" />
              <span className="font-medium">Wetgeving</span>
              <p className="text-sm text-muted-foreground mt-1">Wettelijk kader</p>
            </Link>
          </div>
        </div>
      </section>

      <Footer onRegister={scrollToForm} />
    </div>
  );
};

export default TaxiSoftwarePage;
