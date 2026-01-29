import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  ArrowRight, 
  AlertTriangle, 
  Euro,
  Shield,
  Scale,
  FileWarning,
  Car,
  Clock,
  CheckCircle2,
  XCircle,
  Info
} from "lucide-react";
import Navbar from "@/components/onboarding/Navbar";
import Footer from "@/components/onboarding/Footer";
import { PageSEO } from "@/components/seo/PageSEO";
import { BreadcrumbSchema, FAQPageSchema, WebPageSchema } from "@/components/seo/JsonLd";

const ChironBoetesTaxiPage = () => {
  const scrollToSection = (sectionId: string) => {
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: "smooth" });
    }
  };

  const faqs = [
    {
      question: "Hoeveel bedraagt de boete voor een niet-geregistreerde rit?",
      answer: "Een eerste overtreding resulteert in een boete van €250 tot €500 per niet-geregistreerde rit. Bij herhaalde overtredingen kan dit oplopen tot €2.500 per rit."
    },
    {
      question: "Kan mijn vergunning worden ingetrokken?",
      answer: "Ja, bij ernstige of herhaalde overtredingen kan de Vlaamse overheid uw exploitatievergunning schorsen of intrekken. Dit betekent dat u tijdelijk of permanent geen taxidiensten meer mag aanbieden."
    },
    {
      question: "Hoe vaak worden controles uitgevoerd?",
      answer: "De Vlaamse Belastingdienst en lokale politie voeren regelmatig onaangekondigde controles uit, zowel op straat als via administratieve audits. De frequentie is toegenomen sinds 2023."
    },
    {
      question: "Wat als de Chiron API niet werkt tijdens mijn rit?",
      answer: "U bent verplicht ritten alsnog te registreren zodra de verbinding hersteld is. Met APEX Tracker worden ritten automatisch in een wachtrij geplaatst en binnen 72 uur alsnog verzonden."
    },
    {
      question: "Kan ik bezwaar maken tegen een Chiron-boete?",
      answer: "Ja, u kunt bezwaar aantekenen binnen 30 dagen na ontvangst van de boete. U moet dan aantonen dat de rit wel degelijk geregistreerd was of dat er technische overmacht was."
    }
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* SEO */}
      <PageSEO
        title="Chiron Boetes Taxi | Sancties bij Niet-Naleving 2025 - APEX Tracker"
        description="Ontdek welke boetes u riskeert bij niet-naleving van de Chiron ritregistratieplicht. €250-€2.500 per overtreding. Leer hoe u sancties voorkomt."
        canonical="/chiron-boetes-taxi"
        type="article"
      />
      
      <BreadcrumbSchema
        items={[
          { name: "Home", url: "https://apextracker.be" },
          { name: "Chiron Wetgeving", url: "https://apextracker.be/chiron-wetgeving" },
          { name: "Chiron Boetes Taxi", url: "https://apextracker.be/chiron-boetes-taxi" }
        ]}
      />
      
      <WebPageSchema
        name="Chiron Boetes Taxi | Sancties bij Niet-Naleving"
        description="Volledige informatie over boetes en sancties bij niet-naleving van de Chiron ritregistratieplicht voor Belgische taxibedrijven."
        url="https://apextracker.be/chiron-boetes-taxi"
        datePublished="2025-01-29"
        dateModified="2025-01-29"
      />
      
      <FAQPageSchema faqs={faqs} />

      <Navbar onScrollToSection={scrollToSection} />

      {/* Hero Section */}
      <section className="pt-24 pb-16 px-4 sm:px-6 bg-destructive/5">
        <div className="max-w-4xl mx-auto text-center">
          <Badge variant="destructive" className="mb-4">
            <AlertTriangle className="w-3 h-3 mr-1" />
            Wettelijke Sancties
          </Badge>
          
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-foreground mb-6">
            Chiron Boetes Taxi: Wat Riskeert U bij Niet-Naleving?
          </h1>
          
          <p className="text-lg md:text-xl text-muted-foreground mb-8 max-w-3xl mx-auto leading-relaxed">
            De Vlaamse overheid handhaaft streng op de Chiron-registratieplicht. Boetes variëren van 
            €250 tot €2.500 per overtreding, en bij ernstige gevallen kan uw vergunning worden ingetrokken.
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button size="lg" asChild className="gap-2">
              <Link to="/">
                Voorkom boetes met APEX Tracker
                <ArrowRight className="w-4 h-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link to="/chiron-wetgeving">Lees de wetgeving</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Fine Overview */}
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-8 text-center">
            Overzicht Boetebedragen
          </h2>
          
          <div className="grid md:grid-cols-3 gap-6">
            <Card className="border-amber-500/30 bg-amber-500/5">
              <CardHeader className="text-center">
                <CardTitle className="flex flex-col items-center gap-2">
                  <Euro className="w-8 h-8 text-amber-600" />
                  <span className="text-amber-600">Eerste Overtreding</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="text-center">
                <p className="text-3xl font-bold text-foreground mb-2">€250 - €500</p>
                <p className="text-sm text-muted-foreground">Per niet-geregistreerde rit</p>
              </CardContent>
            </Card>
            
            <Card className="border-orange-500/30 bg-orange-500/5">
              <CardHeader className="text-center">
                <CardTitle className="flex flex-col items-center gap-2">
                  <Euro className="w-8 h-8 text-orange-600" />
                  <span className="text-orange-600">Herhaalde Overtreding</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="text-center">
                <p className="text-3xl font-bold text-foreground mb-2">€500 - €2.500</p>
                <p className="text-sm text-muted-foreground">Verhoogde boete bij recidive</p>
              </CardContent>
            </Card>
            
            <Card className="border-destructive/30 bg-destructive/5">
              <CardHeader className="text-center">
                <CardTitle className="flex flex-col items-center gap-2">
                  <FileWarning className="w-8 h-8 text-destructive" />
                  <span className="text-destructive">Ernstige Gevallen</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="text-center">
                <p className="text-2xl font-bold text-foreground mb-2">Schorsing</p>
                <p className="text-sm text-muted-foreground">Intrekking exploitatievergunning</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Types of Violations */}
      <section className="py-16 px-4 sm:px-6 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-8">
            Welke Overtredingen Leiden tot Boetes?
          </h2>
          
          <div className="space-y-6">
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-start gap-4">
                  <XCircle className="w-6 h-6 text-destructive flex-shrink-0 mt-1" />
                  <div>
                    <h3 className="font-semibold text-foreground mb-2">Niet-geregistreerde ritten</h3>
                    <p className="text-muted-foreground">
                      Elke rit die niet via het Chiron-systeem wordt gemeld is een overtreding. 
                      Dit geldt ook voor "vergeten" ritten of ritten die later nog moesten worden ingevoerd.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-start gap-4">
                  <XCircle className="w-6 h-6 text-destructive flex-shrink-0 mt-1" />
                  <div>
                    <h3 className="font-semibold text-foreground mb-2">Onvolledige registraties</h3>
                    <p className="text-muted-foreground">
                      Registraties met ontbrekende gegevens (geen GPS, verkeerde tijd, ontbrekende prijs) 
                      worden als ongeldig beschouwd en kunnen tot boetes leiden.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-start gap-4">
                  <XCircle className="w-6 h-6 text-destructive flex-shrink-0 mt-1" />
                  <div>
                    <h3 className="font-semibold text-foreground mb-2">Vervalste gegevens</h3>
                    <p className="text-muted-foreground">
                      Het bewust invoeren van onjuiste gegevens (verkeerde locatie, gemanipuleerde afstanden) 
                      wordt beschouwd als fraude en leidt tot zwaardere sancties.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-start gap-4">
                  <XCircle className="w-6 h-6 text-destructive flex-shrink-0 mt-1" />
                  <div>
                    <h3 className="font-semibold text-foreground mb-2">Te late registraties</h3>
                    <p className="text-muted-foreground">
                      Ritten moeten real-time of zo snel mogelijk na afloop worden geregistreerd. 
                      Structureel te late registraties (dagen later) kunnen als overtreding worden gezien.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* How Inspections Work */}
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-8">
            Hoe Werken Chiron-Controles?
          </h2>
          
          <div className="grid md:grid-cols-2 gap-8">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Car className="w-5 h-5 text-primary" />
                  Controle op Straat
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-muted-foreground">
                <p>Inspecteurs van de Vlaamse Belastingdienst kunnen uw taxi staande houden en:</p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Uw chauffeurspas controleren</li>
                  <li>De huidige rit verifiëren in Chiron</li>
                  <li>Recente registraties opvragen</li>
                  <li>Uw registratiesoftware inspecteren</li>
                </ul>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Scale className="w-5 h-5 text-primary" />
                  Administratieve Audit
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-muted-foreground">
                <p>De overheid kan ook administratieve controles uitvoeren:</p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Vergelijking Chiron-data met boekhouding</li>
                  <li>Analyse van patronen en afwijkingen</li>
                  <li>Controle op ontbrekende registraties</li>
                  <li>Verificatie van API-verbindingen</li>
                </ul>
              </CardContent>
            </Card>
          </div>
          
          <Card className="mt-8 border-primary/30">
            <CardContent className="pt-6">
              <div className="flex items-start gap-4">
                <Info className="w-6 h-6 text-primary flex-shrink-0 mt-1" />
                <div>
                  <h3 className="font-semibold text-foreground mb-2">
                    Meer weten over wat te doen bij een controle?
                  </h3>
                  <p className="text-muted-foreground mb-4">
                    Lees onze uitgebreide gids over hoe u zich kunt voorbereiden op een Chiron-inspectie.
                  </p>
                  <Button variant="outline" size="sm" asChild>
                    <Link to="/chiron-controle-wat-te-doen" className="gap-2">
                      Lees de controlegids
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* How to Avoid Fines */}
      <section className="py-16 px-4 sm:px-6 bg-primary/5">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4 text-center">
            Hoe Voorkomt U Chiron-Boetes?
          </h2>
          <p className="text-center text-muted-foreground mb-12 max-w-2xl mx-auto">
            Met automatische registratiesoftware elimineert u het risico op menselijke fouten
          </p>
          
          <div className="grid md:grid-cols-2 gap-6">
            <Card>
              <CardContent className="pt-6">
                <CheckCircle2 className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">Automatische Registratie</h3>
                <p className="text-sm text-muted-foreground">
                  APEX Tracker registreert elke rit automatisch bij start en stop. 
                  Geen handmatige invoer, geen vergeten ritten.
                </p>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <Clock className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">Real-time Synchronisatie</h3>
                <p className="text-sm text-muted-foreground">
                  Gegevens worden direct naar Chiron verzonden. 
                  Geen vertraging, geen te late registraties.
                </p>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <Shield className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">Offline Backup</h3>
                <p className="text-sm text-muted-foreground">
                  Geen internet? Geen probleem. Ritten worden lokaal opgeslagen 
                  en automatisch verzonden zodra er verbinding is.
                </p>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <Scale className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">Audit-Ready Dashboard</h3>
                <p className="text-sm text-muted-foreground">
                  Export uw complete rithistorie in één klik. 
                  Altijd voorbereid op administratieve controles.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-8 text-center">
            Veelgestelde Vragen over Chiron Boetes
          </h2>
          
          <div className="space-y-4">
            {faqs.map((faq, index) => (
              <Card key={index}>
                <CardHeader>
                  <CardTitle className="text-lg font-semibold">{faq.question}</CardTitle>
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
      <section className="py-16 px-4 sm:px-6 bg-muted/30">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4">
            Voorkom Boetes met Automatische Registratie
          </h2>
          <p className="text-lg text-muted-foreground mb-8 max-w-2xl mx-auto">
            APEX Tracker zorgt ervoor dat elke rit correct en op tijd wordt geregistreerd. 
            0 boetes bij onze klanten sinds de lancering.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button size="lg" asChild className="gap-2">
              <Link to="/">
                Start 7 dagen gratis
                <ArrowRight className="w-4 h-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link to="/chiron-ready-taxi">Chiron Ready Checklist</Link>
            </Button>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default ChironBoetesTaxiPage;
