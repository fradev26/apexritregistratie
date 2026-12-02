import { REGISTRATION_PATH } from '@/config/signupLinks';
import { WhatsAppLink } from "@/components/WhatsAppLink";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import { useState, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { 
  CheckCircle2, 
  ArrowRight, 
  AlertTriangle,
  Shield,
  FileText,
  Wifi,
  MapPin,
  Users,
  Car,
  Building2,
  XCircle,
  PartyPopper
} from "lucide-react";
import Navbar from "@/components/onboarding/Navbar";
import Footer from "@/components/onboarding/Footer";
import { PageSEO } from "@/components/seo/PageSEO";
import { BreadcrumbSchema, HowToSchema, FAQPageSchema } from "@/components/seo/JsonLd";

interface ChecklistItem {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
}

const ChironReadyTaxiPage = () => {
  const formRef = useRef<HTMLDivElement>(null);
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});

  const navigate = useNavigate();
  // Landing pages have no form of their own: go straight to the registration form.
  const scrollToForm = () => navigate(REGISTRATION_PATH);

  const scrollToSection = (sectionId: string) => {
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: "smooth" });
    }
  };

  const checklistItems: ChecklistItem[] = [
    {
      id: "vergunning",
      title: "Vlaamse Exploitatievergunning",
      description: "U beschikt over een geldige exploitatievergunning voor individueel bezoldigd personenvervoer (IBP) in Vlaanderen.",
      icon: <Building2 className="w-5 h-5" />
    },
    {
      id: "api",
      title: "Chiron API Credentials",
      description: "U heeft uw Chiron API credentials (client ID en secret) ontvangen van de Vlaamse overheid of via uw vergunning.",
      icon: <Wifi className="w-5 h-5" />
    },
    {
      id: "software",
      title: "Goedgekeurde Registratiesoftware",
      description: "U gebruikt software die automatisch ritten registreert via de Chiron API (zoals APEX Tracker).",
      icon: <Shield className="w-5 h-5" />
    },
    {
      id: "gps",
      title: "GPS in Elk Voertuig",
      description: "Elk voertuig is uitgerust met een smartphone of GPS-apparaat voor locatiebepaling tijdens ritten.",
      icon: <MapPin className="w-5 h-5" />
    },
    {
      id: "chauffeurs",
      title: "Chauffeurs met Bestuurderspas",
      description: "Alle chauffeurs beschikken over een geldige bestuurderspas en zijn geregistreerd in uw systeem.",
      icon: <Users className="w-5 h-5" />
    },
    {
      id: "voertuigen",
      title: "Voertuigen Correct Geregistreerd",
      description: "Alle voertuigen zijn ingevoerd met correcte nummerplaat en gekoppeld aan uw exploitatievergunning.",
      icon: <Car className="w-5 h-5" />
    },
    {
      id: "documenten",
      title: "Documenten Up-to-Date",
      description: "Keuringsbewijzen, verzekeringsdocumenten en vergunningen zijn geldig en niet verlopen.",
      icon: <FileText className="w-5 h-5" />
    }
  ];

  const toggleItem = (id: string) => {
    setCheckedItems(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const checkedCount = Object.values(checkedItems).filter(Boolean).length;
  const totalItems = checklistItems.length;
  const isComplete = checkedCount === totalItems;

  const faqs = [
    {
      question: "Wat betekent 'Chiron Ready'?",
      answer: "Chiron Ready betekent dat uw taxibedrijf volledig voldoet aan de Vlaamse wetgeving voor ritregistratie. U heeft alle vereiste documenten, API credentials en software om elke rit automatisch te registreren bij het Chiron-systeem."
    },
    {
      question: "Hoe krijg ik Chiron API credentials?",
      answer: "Chiron API credentials worden verstrekt via uw exploitatievergunning. Neem contact op met de Vlaamse overheid (Departement Mobiliteit en Openbare Werken) of raadpleeg uw vergunningdocumenten. Bij nieuwe vergunningen worden de credentials standaard meegeleverd."
    },
    {
      question: "Wat als ik niet alle punten kan afvinken?",
      answer: "Als u niet alle punten kunt afvinken, bent u nog niet volledig compliant. Prioriteer de ontbrekende punten. Wij helpen u graag bij de setup van software en de technische koppeling met Chiron."
    }
  ];

  const howToSteps = [
    { name: "Controleer exploitatievergunning", text: "Verifieer dat uw Vlaamse exploitatievergunning voor IBP geldig is en niet verlopen." },
    { name: "Verkrijg Chiron API credentials", text: "Vraag uw Chiron API credentials aan bij de Vlaamse overheid als u deze nog niet heeft." },
    { name: "Installeer Chiron software", text: "Registreer bij APEX Tracker of vergelijkbare software en voer uw API credentials in." },
    { name: "Configureer voertuigen en chauffeurs", text: "Voeg al uw voertuigen en chauffeurs toe aan het systeem met correcte gegevens." },
    { name: "Test de registratie", text: "Voer een testrit uit om te verifiëren dat de Chiron-koppeling correct werkt." },
    { name: "Controleer documenten", text: "Verifieer dat alle documenten up-to-date zijn en stel herinneringen in voor verloopdatums." }
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* SEO */}
      <PageSEO
        title="Chiron Ready Taxi Checklist | Is Uw Taxibedrijf Compliant?"
        description="Is uw taxibedrijf Chiron ready? Gebruik onze gratis checklist. Ontdek in 2 minuten of u voldoet aan de Vlaamse wetgeving."
        canonical="/chiron-ready-taxi"
        type="website"
      />
      
      <BreadcrumbSchema
        items={[
          { name: "Home", url: "https://apextracker.be" },
          { name: "Chiron Ready Taxi", url: "https://apextracker.be/chiron-ready-taxi" }
        ]}
      />
      
      <HowToSchema
        name="Hoe wordt uw taxibedrijf Chiron Ready?"
        description="Stap-voor-stap gids om uw taxibedrijf compliant te maken met de Vlaamse Chiron wetgeving."
        totalTime="PT30M"
        steps={howToSteps}
      />
      
      <FAQPageSchema faqs={faqs} />

      <Navbar onScrollToSection={scrollToSection} />

      {/* Hero Section */}
      <section className="pt-24 pb-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto text-center">
          <Badge variant="outline" className="mb-4">
            Gratis Compliance Check
          </Badge>
          
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-foreground mb-6">
            Chiron Ready Taxi: De Complete Compliance Checklist
          </h1>
          
          <p className="text-lg md:text-xl text-muted-foreground mb-8 max-w-3xl mx-auto leading-relaxed">
            Is uw taxibedrijf klaar voor Chiron? Gebruik deze checklist om te controleren of u 
            voldoet aan alle Vlaamse vereisten. Ontdek in 2 minuten of u compliant bent.
          </p>
        </div>
      </section>

      {/* What is Chiron Ready */}
      <section className="py-8 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <Card className="bg-muted/30">
            <CardContent className="pt-6">
              <h2 className="text-xl font-semibold text-foreground mb-4">
                Wat Betekent "Chiron Ready"?
              </h2>
              <p className="text-muted-foreground">
                <strong>Chiron Ready</strong> betekent dat uw taxibedrijf volledig voldoet aan de Vlaamse 
                wetgeving voor ritregistratie. U beschikt over alle vereiste documenten, API credentials 
                en software om elke rit automatisch te registreren bij het Chiron-overheidsportaal. 
                Bij een inspectie kunt u direct aantonen dat u compliant bent.
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Interactive Checklist */}
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-2xl md:text-3xl font-bold text-foreground">
              Uw Chiron Ready Checklist
            </h2>
            <Badge 
              variant={isComplete ? "default" : "outline"}
              className={isComplete ? "bg-green-500" : ""}
            >
              {checkedCount}/{totalItems} voltooid
            </Badge>
          </div>
          
          <div className="space-y-4">
            {checklistItems.map((item) => (
              <Card 
                key={item.id} 
                className={`cursor-pointer transition-all ${
                  checkedItems[item.id] 
                    ? 'border-primary/50 bg-primary/5' 
                    : 'hover:border-muted-foreground/30'
                }`}
                onClick={() => toggleItem(item.id)}
              >
                <CardContent className="pt-6">
                  <div className="flex items-start gap-4">
                    <Checkbox 
                      checked={checkedItems[item.id] || false}
                      onCheckedChange={() => toggleItem(item.id)}
                      className="mt-1"
                    />
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className={checkedItems[item.id] ? "text-primary" : "text-muted-foreground"}>
                          {item.icon}
                        </span>
                        <h3 className="font-semibold text-foreground">{item.title}</h3>
                        {checkedItems[item.id] && (
                          <CheckCircle2 className="w-4 h-4 text-primary" />
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground">{item.description}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          
          {/* Result Card */}
          <Card className={`mt-8 ${isComplete ? 'border-primary bg-primary/5' : 'border-destructive/30 bg-destructive/5'}`}>
            <CardContent className="pt-6">
              {isComplete ? (
                <div className="text-center">
                  <PartyPopper className="w-12 h-12 text-primary mx-auto mb-4" />
                  <h3 className="text-xl font-bold text-foreground mb-2">
                    Gefeliciteerd! U bent Chiron Ready!
                  </h3>
                  <p className="text-muted-foreground mb-4">
                    Uw taxibedrijf voldoet aan alle vereisten. Zorg dat u dit zo houdt met automatische registratie.
                  </p>
                  <Button asChild>
                    <Link to="/chiron-taxi-software">
                      Automatiseer met APEX Tracker
                    </Link>
                  </Button>
                </div>
              ) : (
                <div className="text-center">
                  <AlertTriangle className="w-12 h-12 text-destructive mx-auto mb-4" />
                  <h3 className="text-xl font-bold text-foreground mb-2">
                    Nog Niet Volledig Compliant
                  </h3>
                  <p className="text-muted-foreground mb-4">
                    U mist nog {totalItems - checkedCount} punt(en). Vink alle items af om Chiron Ready te zijn.
                  </p>
                  <Button variant="outline" asChild>
                    <WhatsAppLink topic="question" className="gap-2">
                      <WhatsAppIcon className="w-4 h-4 shrink-0" />Hulp nodig? Stuur ons een WhatsApp
                    </WhatsAppLink>
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Risks Section */}
      <section className="py-16 px-4 sm:px-6 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4 text-center">
            Niet Chiron Ready? Dit Zijn de Risico's
          </h2>
          <p className="text-center text-muted-foreground mb-12">
            Wat u riskeert als u niet volledig compliant bent met de Chiron wetgeving
          </p>
          
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <Card className="border-destructive/30 text-center">
              <CardContent className="pt-6">
                <XCircle className="w-10 h-10 text-destructive mx-auto mb-4" />
                <h3 className="font-bold text-lg text-destructive mb-1">Registratieplicht</h3>
                <p className="text-sm text-muted-foreground">Bij reservatie, start en einde</p>
              </CardContent>
            </Card>
            
            <Card className="border-destructive/30 text-center">
              <CardContent className="pt-6">
                <XCircle className="w-10 h-10 text-destructive mx-auto mb-4" />
                <h3 className="font-bold text-lg text-destructive mb-1">Strafsanctie</h3>
                <p className="text-sm text-muted-foreground">€26 tot €10.000 en/of gevangenisstraf</p>
              </CardContent>
            </Card>
            
            <Card className="border-destructive/30 text-center">
              <CardContent className="pt-6">
                <XCircle className="w-10 h-10 text-destructive mx-auto mb-4" />
                <h3 className="font-bold text-lg text-destructive mb-1">Onmiddellijke inning</h3>
                <p className="text-sm text-muted-foreground">Mogelijk met instemming ter plaatse</p>
              </CardContent>
            </Card>
            
            <Card className="border-destructive/30 text-center">
              <CardContent className="pt-6">
                <XCircle className="w-10 h-10 text-destructive mx-auto mb-4" />
                <h3 className="font-bold text-lg text-destructive mb-1">Vergunningmaatregel</h3>
                <p className="text-sm text-muted-foreground">Schorsing of intrekking door de gemeente</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* How to Become Chiron Ready */}
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4 text-center">
            Hoe Wordt U Chiron Ready in 5 Minuten?
          </h2>
          <p className="text-center text-muted-foreground mb-12">
            Met APEX Tracker automatiseert u uw Chiron registratie snel en eenvoudig
          </p>
          
          <div className="grid md:grid-cols-3 gap-8 mb-12">
            <div className="text-center">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl font-bold text-primary">1</span>
              </div>
              <h3 className="font-semibold text-foreground mb-2">Registreer</h3>
              <p className="text-sm text-muted-foreground">
                Maak gratis een account aan. Voer uw bedrijfsgegevens en Chiron API credentials in.
              </p>
            </div>
            
            <div className="text-center">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl font-bold text-primary">2</span>
              </div>
              <h3 className="font-semibold text-foreground mb-2">Configureer</h3>
              <p className="text-sm text-muted-foreground">
                Voeg voertuigen en chauffeurs toe. Installeer de simpele chauffeur app.
              </p>
            </div>
            
            <div className="text-center">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl font-bold text-primary">3</span>
              </div>
              <h3 className="font-semibold text-foreground mb-2">Klaar!</h3>
              <p className="text-sm text-muted-foreground">
                Uw chauffeurs tikken START/STOP. Wij registreren automatisch bij Chiron.
              </p>
            </div>
          </div>
          
          <div ref={formRef} className="text-center">
            <Button size="lg" asChild className="gap-2">
              <Link to={REGISTRATION_PATH}>
                Start 7 dagen gratis
                <ArrowRight className="w-4 h-4" />
              </Link>
            </Button>
            <p className="text-sm text-muted-foreground mt-4">
              7 dagen gratis • eerste afschrijving op dag 8 • opzegbaar op elk moment
            </p>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-16 px-4 sm:px-6 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-12 text-center">
            Veelgestelde Vragen
          </h2>
          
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

      {/* Internal Links */}
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-xl font-semibold text-foreground mb-6">
            Meer over Chiron Compliance
          </h2>
          
          <div className="flex flex-wrap justify-center gap-4">
            <Button variant="outline" asChild>
              <Link to="/chiron-taxi-software">Chiron Taxi Software</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/chiron-wetgeving">Chiron Wetgeving</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/chiron-ritregistratie">Chiron Ritregistratie</Link>
            </Button>
          </div>
        </div>
      </section>

      <Footer onScrollToForm={scrollToForm} />
    </div>
  );
};

export default ChironReadyTaxiPage;
