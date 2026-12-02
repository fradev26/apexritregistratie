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
  MapPin,
  FileCheck,
  AlertTriangle,
  Building2,
  Users,
  Car,
  BarChart3,
  Zap,
  Settings,
  TrendingUp,
  Gauge,
  CalendarCheck,
  ClipboardList
} from "lucide-react";
import Navbar from "@/components/onboarding/Navbar";
import Footer from "@/components/onboarding/Footer";
import { PageSEO } from "@/components/seo/PageSEO";
import { 
  BreadcrumbSchema, 
  FAQPageSchema, 
  SoftwareApplicationSchema 
} from "@/components/seo/JsonLd";

const FleetManagementPage = () => {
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
      question: "Wat is fleet management voor taxibedrijven?",
      answer: "Fleet management (of vlootbeheer) is het centraal beheren van al uw bedrijfsvoertuigen: van toewijzing aan chauffeurs, onderhoud en documentbeheer tot real-time tracking en prestatie-analyse. APEX Tracker biedt dit specifiek voor Belgische taxibedrijven, inclusief automatische Chiron-compliance."
    },
    {
      question: "Hoeveel voertuigen kan ik beheren met APEX Tracker?",
      answer: "Van 1 tot meer dan 100 voertuigen. Ons platform schaalt mee met uw bedrijf. Of u nu een eenmanszaak bent met 1 taxi of een groot bedrijf met 50+ voertuigen, APEX Tracker past zich aan uw behoeften aan."
    },
    {
      question: "Wat kost fleet management software?",
      answer: "APEX Tracker kost €69,95 per voertuig per maand bij 1 voertuig; vanaf 2 voertuigen €59,95, vanaf 6 €49,95 en vanaf 11 €39,95 (excl. BTW). U betaalt enkel per voertuig — niet per chauffeur. Een wagen met 3 chauffeurs kost evenveel als een wagen met 1 chauffeur. Hoe meer voertuigen, hoe lager de prijs per voertuig."
    },
    {
      question: "Kan ik chauffeurs toewijzen aan specifieke voertuigen?",
      answer: "Ja, u kunt chauffeurs flexibel toewijzen aan voertuigen. Eén chauffeur op meerdere wagens of meerdere chauffeurs op één wagen — het systeem houdt alle toewijzingen bij en zorgt dat ritregistraties automatisch aan het juiste voertuig en de juiste chauffeur gekoppeld worden."
    },
    {
      question: "Biedt APEX Tracker GPS-tracking voor mijn vloot?",
      answer: "Ja, elke rit wordt automatisch vastgelegd met GPS-coördinaten bij vertrek en aankomst. U ziet in uw dashboard waar uw voertuigen actief zijn en kunt historische ritgegevens raadplegen voor analyse en rapportage."
    },
    {
      question: "Hoe verschilt fleet management van ritregistratie?",
      answer: "Ritregistratie focust op het vastleggen van individuele ritten voor Chiron-compliance. Fleet management is breder: het omvat voertuigbeheer, chauffeurstoewijzingen, prestatie-analyse en operationeel overzicht van uw hele wagenpark. APEX Tracker combineert beide in één platform."
    }
  ];

  return (
    <div className="min-h-screen bg-background">
      <PageSEO
        title="Fleet Management Software België | Wagenparkbeheer Taxi - APEX Tracker"
        description="Fleet management software voor Belgische taxibedrijven. Beheer uw wagenpark, chauffeurs en ritten vanuit één dashboard. GPS-tracking, Chiron-compliant. €39,95–€69,95/voertuig/maand."
        canonical="/fleet-management"
        type="website"
      />
      
      <BreadcrumbSchema
        items={[
          { name: "Home", url: "https://apextracker.be" },
          { name: "Fleet Management", url: "https://apextracker.be/fleet-management" }
        ]}
      />
      
      <SoftwareApplicationSchema
        name="APEX Tracker - Fleet Management Software"
        description="Complete fleet management software voor Belgische taxibedrijven. Wagenparkbeheer, chauffeurstoewijzingen, GPS-tracking en Chiron-compliance in één platform."
        applicationCategory="BusinessApplication"
        operatingSystem="Web, iOS, Android"
      />
      
      <FAQPageSchema faqs={faqs} />

      <Navbar onScrollToSection={scrollToSection} />

      {/* Hero Section */}
      <section className="pt-24 pb-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto text-center">
          <Badge variant="outline" className="mb-4">
            Fleet Management voor Taxi
          </Badge>
          
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-foreground mb-6">
            Fleet Management Software voor Taxibedrijven
          </h1>
          
          <p className="text-lg md:text-xl text-muted-foreground mb-8 max-w-3xl mx-auto leading-relaxed">
            Beheer uw volledige wagenpark vanuit één overzichtelijk dashboard. 
            Voertuigen, chauffeurs, toewijzingen en ritten — alles real-time inzichtelijk. 
            Specifiek ontwikkeld voor de Belgische taximarkt.
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button size="lg" onClick={scrollToForm} className="gap-2">
              Start 7 dagen gratis
              <ArrowRight className="w-4 h-4" />
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link to="/voertuigbeheer">Voertuigbeheer bekijken</Link>
            </Button>
          </div>

          <div className="mt-8 flex flex-wrap justify-center gap-6 text-sm text-muted-foreground">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-primary" />
              1 tot 100+ voertuigen
            </span>
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-primary" />
              Real-time dashboard
            </span>
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-primary" />
              Chiron compliant
            </span>
          </div>
        </div>
      </section>

      {/* Problem Section */}
      <section className="py-16 px-4 sm:px-6 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-6">
            Waarom Fleet Management Essentieel Is voor Taxibedrijven
          </h2>
          
          <div className="prose prose-lg max-w-none text-muted-foreground space-y-4">
            <p>
              Naarmate uw <strong>taxibedrijf</strong> groeit, wordt het beheer complexer. Welke chauffeur rijdt op welk voertuig? 
              Zijn alle documenten up-to-date? Worden alle ritten correct geregistreerd? Zonder centraal systeem 
              verliest u het overzicht — met boetes en inefficiëntie als gevolg.
            </p>
            
            <p>
              <strong>Fleet management software</strong> geeft u grip op uw volledige operatie. Van de toewijzing van 
              chauffeurs aan voertuigen tot real-time inzicht in alle ritten. 
              Gecombineerd met automatische <Link to="/rittenregistratie" className="text-primary hover:underline">ritregistratie</Link> en 
              <Link to="/chiron-koppeling" className="text-primary hover:underline mx-1">Chiron-compliance</Link> 
              bent u altijd in controle.
            </p>
          </div>

          <div className="grid sm:grid-cols-3 gap-6 mt-8">
            <Card className="border-destructive/30">
              <CardContent className="pt-6 text-center">
                <AlertTriangle className="w-10 h-10 text-destructive mx-auto mb-3" />
                <h3 className="font-semibold text-foreground mb-2">Geen Overzicht</h3>
                <p className="text-sm text-muted-foreground">Wie rijdt waar? Spreadsheets raken snel verouderd</p>
              </CardContent>
            </Card>
            <Card className="border-destructive/30">
              <CardContent className="pt-6 text-center">
                <Clock className="w-10 h-10 text-destructive mx-auto mb-3" />
                <h3 className="font-semibold text-foreground mb-2">Inefficiëntie</h3>
                <p className="text-sm text-muted-foreground">Handmatige planning kost uren en leidt tot fouten</p>
              </CardContent>
            </Card>
            <Card className="border-destructive/30">
              <CardContent className="pt-6 text-center">
                <FileCheck className="w-10 h-10 text-destructive mx-auto mb-3" />
                <h3 className="font-semibold text-foreground mb-2">Compliance Risico</h3>
                <p className="text-sm text-muted-foreground">Verlopen documenten en gemiste registraties</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4 text-center">
            Alles voor Uw Wagenparkbeheer
          </h2>
          <p className="text-center text-muted-foreground mb-12 max-w-2xl mx-auto">
            Van voertuigregistratie tot prestatie-analyse — compleet fleet management in één platform
          </p>
          
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <Card>
              <CardContent className="pt-6">
                <Car className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">Voertuigbeheer</h3>
                <p className="text-sm text-muted-foreground">
                  Registreer al uw voertuigen met nummerplaat, merk en model. 
                  Activeer, deactiveer of verwijder voertuigen met één klik.
                </p>
                <Link to="/voertuigbeheer" className="text-primary text-sm hover:underline mt-2 inline-block">
                  Meer over voertuigbeheer →
                </Link>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <Users className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">Chauffeurstoewijzingen</h3>
                <p className="text-sm text-muted-foreground">
                  Wijs chauffeurs toe aan voertuigen. Meerdere chauffeurs per wagen, 
                  of één chauffeur op meerdere wagens — volledig flexibel.
                </p>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <BarChart3 className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">Dashboard & Overzicht</h3>
                <p className="text-sm text-muted-foreground">
                  Real-time overzicht van alle voertuigen, chauffeurs en ritten. 
                  Statistieken, grafieken en exportfunctie.
                </p>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <MapPin className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">GPS Fleet Tracking</h3>
                <p className="text-sm text-muted-foreground">
                  Automatische GPS-registratie bij vertrek en aankomst. 
                  Zie waar uw vloot actief is en analyseer ritpatronen.
                </p>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <Zap className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">Automatische Ritregistratie</h3>
                <p className="text-sm text-muted-foreground">
                  Elke rit wordt automatisch geregistreerd en naar Chiron gestuurd. 
                  Geen handmatig werk — 100% compliant.
                </p>
                <Link to="/rittenregistratie" className="text-primary text-sm hover:underline mt-2 inline-block">
                  Meer over ritregistratie →
                </Link>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <TrendingUp className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">Prestatie-analyse</h3>
                <p className="text-sm text-muted-foreground">
                  Vergelijk prestaties per chauffeur en per voertuig. 
                  Identificeer trends en optimaliseer uw operatie.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-16 px-4 sm:px-6 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4 text-center">
            Fleet Management in 4 Stappen
          </h2>
          <p className="text-center text-muted-foreground mb-12">
            Van aanmelding tot volledig operationeel in minder dan een uur
          </p>
          
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { step: "1", icon: Building2, title: "Bedrijf Registreren", desc: "Maak uw account aan met KBO-nummer en exploitatievergunning" },
              { step: "2", icon: Car, title: "Voertuigen Toevoegen", desc: "Registreer uw wagenpark met nummerplaten en voertuiggegevens" },
              { step: "3", icon: Users, title: "Chauffeurs Koppelen", desc: "Voeg chauffeurs toe en wijs ze toe aan voertuigen" },
              { step: "4", icon: Gauge, title: "Live Beheren", desc: "Alles draait — bekijk uw dashboard en laat APEX het werk doen" }
            ].map((item) => (
              <div key={item.step} className="text-center">
                <div className="w-12 h-12 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-lg font-bold mx-auto mb-4">
                  {item.step}
                </div>
                <item.icon className="w-8 h-8 text-primary mx-auto mb-3" />
                <h3 className="font-semibold text-foreground mb-2">{item.title}</h3>
                <p className="text-sm text-muted-foreground">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why APEX Section */}
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4 text-center">
            Waarom APEX Tracker voor Fleet Management?
          </h2>
          <p className="text-center text-muted-foreground mb-12">
            Gebouwd voor de Belgische taximarkt — niet zomaar een generiek fleet-tool
          </p>
          
          <div className="grid md:grid-cols-2 gap-8">
            <div className="space-y-6">
              <div className="flex gap-4">
                <div className="flex-shrink-0">
                  <Shield className="w-8 h-8 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold text-foreground mb-1">Chiron Ingebouwd</h3>
                  <p className="text-sm text-muted-foreground">
                    Geen losse Chiron-tool nodig. Fleet management én ritregistratie in één systeem, 
                    automatisch compliant met de Vlaamse wetgeving.
                  </p>
                </div>
              </div>
              
              <div className="flex gap-4">
                <div className="flex-shrink-0">
                  <Settings className="w-8 h-8 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold text-foreground mb-1">Per Voertuig Pricing</h3>
                  <p className="text-sm text-muted-foreground">
                    U betaalt per voertuig, niet per chauffeur. Drie chauffeurs op één taxi? 
                    Dat kost evenveel als één chauffeur op die taxi.
                  </p>
                </div>
              </div>
              
              <div className="flex gap-4">
                <div className="flex-shrink-0">
                  <CalendarCheck className="w-8 h-8 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold text-foreground mb-1">Schaalbaar</h3>
                  <p className="text-sm text-muted-foreground">
                    Start met 1 voertuig, groei naar 100+. Uw plan schaalt automatisch mee 
                    met volumekorting bij meer voertuigen.
                  </p>
                </div>
              </div>
            </div>
            
            <div className="space-y-6">
              <div className="flex gap-4">
                <div className="flex-shrink-0">
                  <ClipboardList className="w-8 h-8 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold text-foreground mb-1">Inspectie-proof</h3>
                  <p className="text-sm text-muted-foreground">
                    Exporteer alle gegevens met één klik als een inspecteur langskomt. 
                    Alle ritten, voertuigen en chauffeurs netjes gedocumenteerd.
                  </p>
                </div>
              </div>
              
              <div className="flex gap-4">
                <div className="flex-shrink-0">
                  <Building2 className="w-8 h-8 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold text-foreground mb-1">Belgisch Platform</h3>
                  <p className="text-sm text-muted-foreground">
                    Ontwikkeld door Frades BV uit Gent. Nederlandstalige support, 
                    GDPR-conform en BTW-conforme facturatie.
                  </p>
                </div>
              </div>
              
              <div className="flex gap-4">
                <div className="flex-shrink-0">
                  <Zap className="w-8 h-8 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold text-foreground mb-1">Simpele Chauffeur App</h3>
                  <p className="text-sm text-muted-foreground">
                    Uw chauffeurs hoeven alleen START/STOP te tikken. 
                    Geen training nodig — wij doen de rest op de achtergrond.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Comparison Table */}
      <section className="py-16 px-4 sm:px-6 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4 text-center">
            Spreadsheet vs. APEX Tracker
          </h2>
          <p className="text-center text-muted-foreground mb-12">
            Waarom professioneel fleet management het verschil maakt
          </p>
          
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-4 px-4 font-semibold">Aspect</th>
                  <th className="text-left py-4 px-4 font-semibold text-destructive">Spreadsheet / Handmatig</th>
                  <th className="text-left py-4 px-4 font-semibold text-primary">APEX Tracker</th>
                </tr>
              </thead>
              <tbody className="text-muted-foreground">
                <tr className="border-b">
                  <td className="py-4 px-4">Voertuigoverzicht</td>
                  <td className="py-4 px-4">Verouderd, foutgevoelig</td>
                  <td className="py-4 px-4 text-primary">Real-time, altijd actueel</td>
                </tr>
                <tr className="border-b">
                  <td className="py-4 px-4">Chauffeurstoewijzing</td>
                  <td className="py-4 px-4">Mondeling / WhatsApp</td>
                  <td className="py-4 px-4 text-primary">Digitaal, gelogd</td>
                </tr>
                <tr className="border-b">
                  <td className="py-4 px-4">Ritregistratie</td>
                  <td className="py-4 px-4">Handmatig invoeren</td>
                  <td className="py-4 px-4 text-primary">Volledig automatisch</td>
                </tr>
                <tr className="border-b">
                  <td className="py-4 px-4">Chiron compliance</td>
                  <td className="py-4 px-4">Apart systeem nodig</td>
                  <td className="py-4 px-4 text-primary">Ingebouwd</td>
                </tr>
                <tr className="border-b">
                  <td className="py-4 px-4">Inspectie-export</td>
                  <td className="py-4 px-4">Uren werk</td>
                  <td className="py-4 px-4 text-primary">Eén klik</td>
                </tr>
                <tr>
                  <td className="py-4 px-4">Schaalbaar</td>
                  <td className="py-4 px-4">Nee, wordt chaotisch</td>
                  <td className="py-4 px-4 text-primary">Ja, van 1 tot 100+ wagens</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-16 px-4 sm:px-6" id="faq">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4 text-center">
            Veelgestelde Vragen over Fleet Management
          </h2>
          <p className="text-center text-muted-foreground mb-12">
            Alles wat u wilt weten over wagenparkbeheer met APEX Tracker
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
            Start met Professioneel Fleet Management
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
            Ontdek Meer over APEX Tracker
          </h2>
          
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Link 
              to="/voertuigbeheer" 
              className="p-4 border rounded-lg hover:border-primary transition-colors text-center"
            >
              <Car className="w-8 h-8 text-primary mx-auto mb-2" />
              <span className="font-medium">Voertuigbeheer</span>
              <p className="text-sm text-muted-foreground mt-1">Wagenbeheer in detail</p>
            </Link>
            
            <Link 
              to="/rittenregistratie" 
              className="p-4 border rounded-lg hover:border-primary transition-colors text-center"
            >
              <FileCheck className="w-8 h-8 text-primary mx-auto mb-2" />
              <span className="font-medium">Ritregistratie</span>
              <p className="text-sm text-muted-foreground mt-1">Automatische registratie</p>
            </Link>
            
            <Link 
              to="/taxi-software" 
              className="p-4 border rounded-lg hover:border-primary transition-colors text-center"
            >
              <Settings className="w-8 h-8 text-primary mx-auto mb-2" />
              <span className="font-medium">Taxi Software</span>
              <p className="text-sm text-muted-foreground mt-1">Compleet platform</p>
            </Link>
            
            <Link 
              to="/chiron-koppeling" 
              className="p-4 border rounded-lg hover:border-primary transition-colors text-center"
            >
              <Shield className="w-8 h-8 text-primary mx-auto mb-2" />
              <span className="font-medium">Chiron Koppeling</span>
              <p className="text-sm text-muted-foreground mt-1">API-integratie</p>
            </Link>
          </div>
        </div>
      </section>

      <Footer onScrollToForm={scrollToForm} />
    </div>
  );
};

export default FleetManagementPage;
