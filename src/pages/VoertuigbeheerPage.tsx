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
  Settings,
  FileText,
  Key,
  PlusCircle,
  ToggleRight,
  ClipboardCheck
} from "lucide-react";
import Navbar from "@/components/onboarding/Navbar";
import Footer from "@/components/onboarding/Footer";
import { PageSEO } from "@/components/seo/PageSEO";
import { 
  BreadcrumbSchema, 
  FAQPageSchema, 
  SoftwareApplicationSchema 
} from "@/components/seo/JsonLd";

const VoertuigbeheerPage = () => {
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
      question: "Hoe voeg ik een voertuig toe aan APEX Tracker?",
      answer: "Ga naar het tabblad 'Wagenpark' in uw manager-dashboard en klik op 'Voertuig toevoegen'. Vul de nummerplaat, het merk en het model in — klaar. Het voertuig is direct beschikbaar voor chauffeurstoewijzingen en ritregistratie."
    },
    {
      question: "Kan ik meerdere chauffeurs aan één voertuig koppelen?",
      answer: "Ja, u kunt onbeperkt chauffeurs aan een voertuig koppelen. Ideaal voor ploegendiensten of deeltijdse chauffeurs. Het systeem houdt automatisch bij welke chauffeur op welk moment op het voertuig rijdt."
    },
    {
      question: "Wat gebeurt er als ik een voertuig deactiveer?",
      answer: "Een gedeactiveerd voertuig wordt niet verwijderd — alle historische gegevens blijven bewaard. Het voertuig verschijnt niet meer in de actieve lijst en kan niet meer worden toegewezen aan chauffeurs. U kunt het op elk moment weer activeren."
    },
    {
      question: "Worden voertuigdocumenten ook bijgehouden?",
      answer: "Ja, u kunt documenten zoals keuringsbewijzen en exploitatievergunningen uploaden per voertuig. Het systeem waarschuwt wanneer documenten verlopen, zodat u altijd compliant bent bij inspecties."
    },
    {
      question: "Wat kost voertuigbeheer met APEX Tracker?",
      answer: "Voertuigbeheer is inbegrepen in uw APEX Tracker-abonnement: €69,95 per voertuig per maand bij 1 voertuig; vanaf 2 voertuigen €59,95, vanaf 6 €49,95 en vanaf 11 €39,95 (excl. BTW). Er zijn geen extra kosten voor voertuigbeheer — het is standaard onderdeel van het platform."
    },
    {
      question: "Kan ik voertuiggegevens exporteren voor een inspectie?",
      answer: "Ja, u kunt met één klik een compleet overzicht exporteren van al uw voertuigen, inclusief nummerplaten, toewijzingen en gekoppelde ritten. Perfect voor een Chiron-inspectie of interne audit."
    }
  ];

  return (
    <div className="min-h-screen bg-background">
      <PageSEO
        title="Voertuigbeheer Software | Wagenpark Beheer Taxi - APEX Tracker"
        description="Voertuigbeheer software voor taxibedrijven. Beheer uw wagenpark digitaal: nummerplaten, documenten, chauffeurstoewijzingen. Chiron-compliant. €39,95–€69,95/voertuig/maand."
        canonical="/voertuigbeheer"
        type="website"
      />
      
      <BreadcrumbSchema
        items={[
          { name: "Home", url: "https://apextracker.be" },
          { name: "Voertuigbeheer", url: "https://apextracker.be/voertuigbeheer" }
        ]}
      />
      
      <SoftwareApplicationSchema
        name="APEX Tracker - Voertuigbeheer Software"
        description="Digitaal voertuigbeheer voor Belgische taxibedrijven. Wagenpark registratie, documentbeheer, chauffeurstoewijzingen en Chiron-compliance."
        applicationCategory="BusinessApplication"
        operatingSystem="Web, iOS, Android"
      />
      
      <FAQPageSchema faqs={faqs} />

      <Navbar onScrollToSection={scrollToSection} />

      {/* Hero Section */}
      <section className="pt-24 pb-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto text-center">
          <Badge variant="outline" className="mb-4">
            Digitaal Voertuigbeheer
          </Badge>
          
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-foreground mb-6">
            Voertuigbeheer voor Taxibedrijven
          </h1>
          
          <p className="text-lg md:text-xl text-muted-foreground mb-8 max-w-3xl mx-auto leading-relaxed">
            Beheer uw volledige wagenpark digitaal. Voertuigen registreren, documenten uploaden, 
            chauffeurs toewijzen en compliance bewaken — alles vanuit één overzichtelijk platform.
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button size="lg" onClick={scrollToForm} className="gap-2">
              Start 7 dagen gratis
              <ArrowRight className="w-4 h-4" />
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link to="/fleet-management">Fleet Management bekijken</Link>
            </Button>
          </div>

          <div className="mt-8 flex flex-wrap justify-center gap-6 text-sm text-muted-foreground">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-primary" />
              Onbeperkt voertuigen
            </span>
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-primary" />
              Documentbeheer
            </span>
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-primary" />
              Inspectie-proof
            </span>
          </div>
        </div>
      </section>

      {/* Problem Section */}
      <section className="py-16 px-4 sm:px-6 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-6">
            Waarom Digitaal Voertuigbeheer Onmisbaar Is
          </h2>
          
          <div className="prose prose-lg max-w-none text-muted-foreground space-y-4">
            <p>
              Elk <strong>taxibedrijf</strong> moet zijn wagenpark nauwkeurig bijhouden. Nummerplaten, keuringsbewijzen, 
              exploitatievergunningen, chauffeurstoewijzingen — als een inspecteur langskomt, moet u dit allemaal 
              kunnen voorleggen. Met spreadsheets en papieren mappen is dat een recept voor stress en boetes.
            </p>
            
            <p>
              <strong>Digitaal voertuigbeheer</strong> centraliseert alle voertuiggegevens op één plek. 
              Gecombineerd met <Link to="/fleet-management" className="text-primary hover:underline">fleet management</Link> en 
              automatische <Link to="/rittenregistratie" className="text-primary hover:underline mx-1">ritregistratie</Link> 
              bent u altijd klaar voor een controle.
            </p>
          </div>

          <div className="grid sm:grid-cols-3 gap-6 mt-8">
            <Card className="border-destructive/30">
              <CardContent className="pt-6 text-center">
                <AlertTriangle className="w-10 h-10 text-destructive mx-auto mb-3" />
                <h3 className="font-semibold text-foreground mb-2">Verlopen Documenten</h3>
                <p className="text-sm text-muted-foreground">Keuringsbewijs verlopen? Boete bij inspectie</p>
              </CardContent>
            </Card>
            <Card className="border-destructive/30">
              <CardContent className="pt-6 text-center">
                <Clock className="w-10 h-10 text-destructive mx-auto mb-3" />
                <h3 className="font-semibold text-foreground mb-2">Zoekwerk</h3>
                <p className="text-sm text-muted-foreground">Uren zoeken in mappen en spreadsheets</p>
              </CardContent>
            </Card>
            <Card className="border-destructive/30">
              <CardContent className="pt-6 text-center">
                <FileCheck className="w-10 h-10 text-destructive mx-auto mb-3" />
                <h3 className="font-semibold text-foreground mb-2">Foutieve Data</h3>
                <p className="text-sm text-muted-foreground">Verkeerde nummerplaat = ongeldige registratie</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4 text-center">
            Compleet Voertuigbeheer in Één Platform
          </h2>
          <p className="text-center text-muted-foreground mb-12 max-w-2xl mx-auto">
            Van registratie tot compliance — alles wat u nodig heeft om uw wagenpark te beheren
          </p>
          
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <Card>
              <CardContent className="pt-6">
                <PlusCircle className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">Voertuig Registratie</h3>
                <p className="text-sm text-muted-foreground">
                  Voeg voertuigen toe met nummerplaat, merk en model. 
                  Eén klik en uw wagen is klaar voor gebruik.
                </p>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <FileText className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">Documentbeheer</h3>
                <p className="text-sm text-muted-foreground">
                  Upload keuringsbewijzen, verzekeringsdocumenten en vergunningen. 
                  Automatische waarschuwing bij verlopen documenten.
                </p>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <Key className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">Chauffeurstoewijzing</h3>
                <p className="text-sm text-muted-foreground">
                  Koppel chauffeurs aan voertuigen. Flexibel: meerdere chauffeurs per wagen, 
                  automatisch gelogd in het systeem.
                </p>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <ToggleRight className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">Status Beheer</h3>
                <p className="text-sm text-muted-foreground">
                  Activeer of deactiveer voertuigen met één klik. 
                  Historische data blijft bewaard, ook bij deactivatie.
                </p>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <ClipboardCheck className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">Inspectie-export</h3>
                <p className="text-sm text-muted-foreground">
                  Exporteer een compleet voertuigoverzicht met alle gekoppelde data. 
                  Perfect voor audits en Chiron-inspecties.
                </p>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <BarChart3 className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">Voertuigstatistieken</h3>
                <p className="text-sm text-muted-foreground">
                  Bekijk per voertuig hoeveel ritten er zijn gemaakt, 
                  welke chauffeurs erop rijden en de compliance-status.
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
            Voertuigbeheer in 3 Stappen
          </h2>
          <p className="text-center text-muted-foreground mb-12">
            Uw wagenpark digitaliseren is eenvoudiger dan u denkt
          </p>
          
          <div className="grid sm:grid-cols-3 gap-8">
            {[
              { step: "1", icon: Car, title: "Voertuig Toevoegen", desc: "Vul de nummerplaat, het merk en model in. Upload eventueel keuringsbewijzen en documenten." },
              { step: "2", icon: Users, title: "Chauffeurs Koppelen", desc: "Wijs één of meerdere chauffeurs toe aan het voertuig. Ze kunnen direct beginnen rijden." },
              { step: "3", icon: Zap, title: "Automatisch Beheren", desc: "Ritten worden automatisch geregistreerd. Documenten worden bewaakt. U houdt het overzicht." }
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

      {/* Use Cases */}
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4 text-center">
            Voor Elk Type Taxibedrijf
          </h2>
          <p className="text-center text-muted-foreground mb-12">
            Of u nu 1 of 50 voertuigen heeft — APEX Tracker past zich aan
          </p>
          
          <div className="grid md:grid-cols-3 gap-6">
            <Card>
              <CardContent className="pt-6 text-center">
                <div className="text-3xl font-bold text-primary mb-2">1-5</div>
                <h3 className="font-semibold text-foreground mb-2">Starter</h3>
                <p className="text-sm text-muted-foreground">
                  Ideaal voor eenmanszaken en kleine bedrijven. 
                  Registreer uw wagens, koppel chauffeurs en start met automatische ritregistratie.
                </p>
                <p className="text-sm font-medium text-primary mt-3">€39,95–€69,95/voertuig/maand</p>
              </CardContent>
            </Card>
            
            <Card className="border-primary">
              <CardContent className="pt-6 text-center">
                <div className="text-3xl font-bold text-primary mb-2">6-20</div>
                <h3 className="font-semibold text-foreground mb-2">Professional</h3>
                <p className="text-sm text-muted-foreground">
                  Voor groeiende bedrijven. Meerdere chauffeurs, voertuigtoewijzingen 
                  en uitgebreide rapportage. Volumekorting inbegrepen.
                </p>
                <p className="text-sm font-medium text-primary mt-3">Lagere prijs per voertuig</p>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6 text-center">
                <div className="text-3xl font-bold text-primary mb-2">20+</div>
                <h3 className="font-semibold text-foreground mb-2">Enterprise</h3>
                <p className="text-sm text-muted-foreground">
                  Voor grote vloten. Volledig fleet management 
                  en geavanceerde analytics.
                </p>
                <p className="text-sm font-medium text-primary mt-3">Beste prijs per voertuig</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-16 px-4 sm:px-6 bg-muted/30" id="faq">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-8 text-center">
            Veelgestelde Vragen over Voertuigbeheer
          </h2>
          <div className="space-y-4">
            {faqs.map((faq, index) => (
              <Card key={index}>
                <CardContent className="pt-6">
                  <h3 className="font-semibold text-foreground mb-2">{faq.question}</h3>
                  <p className="text-sm text-muted-foreground">{faq.answer}</p>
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
            Start met Digitaal Voertuigbeheer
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
              to="/fleet-management" 
              className="p-4 border rounded-lg hover:border-primary transition-colors text-center"
            >
              <Settings className="w-8 h-8 text-primary mx-auto mb-2" />
              <span className="font-medium">Fleet Management</span>
              <p className="text-sm text-muted-foreground mt-1">Compleet vlootbeheer</p>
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
              <Building2 className="w-8 h-8 text-primary mx-auto mb-2" />
              <span className="font-medium">Taxi Software</span>
              <p className="text-sm text-muted-foreground mt-1">Compleet platform</p>
            </Link>
            
            <Link 
              to="/chiron-wetgeving" 
              className="p-4 border rounded-lg hover:border-primary transition-colors text-center"
            >
              <Shield className="w-8 h-8 text-primary mx-auto mb-2" />
              <span className="font-medium">Wetgeving</span>
              <p className="text-sm text-muted-foreground mt-1">Wettelijk kader</p>
            </Link>
          </div>
        </div>
      </section>

      <Footer onScrollToForm={scrollToForm} />
    </div>
  );
};

export default VoertuigbeheerPage;
