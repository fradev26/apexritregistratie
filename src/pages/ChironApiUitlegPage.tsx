import { REGISTRATION_PATH } from '@/config/signupLinks';
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  ArrowRight, 
  Code,
  Shield,
  Zap,
  Server,
  Lock,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Database,
  Wifi,
  Clock,
  FileCode,
  Key
} from "lucide-react";
import Navbar from "@/components/onboarding/Navbar";
import Footer from "@/components/onboarding/Footer";
import { PageSEO } from "@/components/seo/PageSEO";
import { BreadcrumbSchema, FAQPageSchema, WebPageSchema } from "@/components/seo/JsonLd";

const ChironApiUitlegPage = () => {
  const scrollToSection = (sectionId: string) => {
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: "smooth" });
    }
  };

  const faqs = [
    {
      question: "Hoe krijg ik toegang tot de Chiron API?",
      answer: "U vraagt uw API credentials aan via het Vlaamse Mobiliteitsportaal. Na goedkeuring van uw exploitatievergunning ontvangt u een Client ID en Client Secret. Deze voert u in bij APEX Tracker en wij regelen de rest."
    },
    {
      question: "Moet ik technische kennis hebben om de API te gebruiken?",
      answer: "Nee, APEX Tracker handelt alle technische communicatie met de Chiron API af. U hoeft alleen uw credentials in te voeren. Wij zorgen voor authenticatie, dataformattering en foutafhandeling."
    },
    {
      question: "Wat gebeurt er als de Chiron API niet beschikbaar is?",
      answer: "APEX Tracker heeft een ingebouwde retry-mechanisme. Berichten worden tot 72 uur in een wachtrij bewaard en automatisch verzonden zodra de API weer beschikbaar is. U ontvangt een notificatie bij langdurige storingen."
    },
    {
      question: "Zijn mijn API credentials veilig bij APEX Tracker?",
      answer: "Ja, wij slaan credentials versleuteld op met AES-256 encryptie. Alleen de noodzakelijke systemen hebben toegang en alle verbindingen verlopen via HTTPS/TLS 1.3."
    },
    {
      question: "Kan ik de ruwe API responses zien?",
      answer: "Ja, in het Manager Dashboard kunt u per rit de Chiron-status en eventuele foutmeldingen bekijken. Voor debugging-doeleinden kunnen we ook ruwe API logs ter beschikking stellen."
    }
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* SEO */}
      <PageSEO
        title="Chiron API Uitleg | Technische Integratie voor Taxi's - APEX Tracker"
        description="Technische uitleg over de Chiron API voor taxibedrijven. Leer hoe de API werkt, welke data wordt verzonden, en hoe APEX Tracker de integratie voor u regelt."
        canonical="/chiron-api-uitleg"
        type="article"
      />
      
      <BreadcrumbSchema
        items={[
          { name: "Home", url: "https://apextracker.be" },
          { name: "Chiron Koppeling", url: "https://apextracker.be/chiron-koppeling" },
          { name: "Chiron API Uitleg", url: "https://apextracker.be/chiron-api-uitleg" }
        ]}
      />
      
      <WebPageSchema
        name="Chiron API Uitleg | Technische Integratie"
        description="Technische documentatie over de Chiron API voor beslissers en IT-verantwoordelijken bij taxibedrijven."
        url="https://apextracker.be/chiron-api-uitleg"
        datePublished="2025-01-29"
        dateModified="2025-01-29"
      />
      
      <FAQPageSchema faqs={faqs} />

      <Navbar onScrollToSection={scrollToSection} />

      {/* Hero Section */}
      <section className="pt-24 pb-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto text-center">
          <Badge variant="outline" className="mb-4">
            <Code className="w-3 h-3 mr-1" />
            Technische Documentatie
          </Badge>
          
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-foreground mb-6">
            Chiron API Uitleg: Technische Integratie voor Taxi's
          </h1>
          
          <p className="text-lg md:text-xl text-muted-foreground mb-8 max-w-3xl mx-auto leading-relaxed">
            De Chiron API is de technische brug tussen uw registratiesoftware en het Vlaamse overheidsportaal. 
            Deze pagina legt uit hoe de API werkt en hoe APEX Tracker de integratie voor u afhandelt.
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button size="lg" asChild className="gap-2">
              <Link to="/chiron-koppeling">
                Koppeling opzetten
                <ArrowRight className="w-4 h-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link to="/chiron-taxi-software">Bekijk onze software</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* What is the API */}
      <section className="py-16 px-4 sm:px-6 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-6">
            Wat is de Chiron API?
          </h2>
          
          <div className="prose prose-lg max-w-none text-muted-foreground space-y-4">
            <p>
              De <strong>Chiron API</strong> (Application Programming Interface) is een technische interface 
              die door de Vlaamse overheid wordt aangeboden. Via deze API kunnen goedgekeurde softwareleveranciers 
              ritgegevens automatisch doorsturen naar het centrale Chiron-registratiesysteem.
            </p>
            
            <p>
              De API werkt volgens het <strong>REST-principe</strong> en communiceert via beveiligde HTTPS-verbindingen. 
              Elke aanroep bevat een OAuth 2.0 access token voor authenticatie en ritgegevens in JSON-formaat.
            </p>
          </div>
          
          <Card className="mt-8">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Server className="w-5 h-5 text-primary" />
                API Endpoints
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4 font-mono text-sm">
                <div className="p-3 bg-muted rounded-lg">
                  <code className="text-primary">POST /api/v1/rides/start</code>
                  <p className="text-muted-foreground mt-1 font-sans">Registreer het begin van een rit</p>
                </div>
                <div className="p-3 bg-muted rounded-lg">
                  <code className="text-primary">POST /api/v1/rides/end</code>
                  <p className="text-muted-foreground mt-1 font-sans">Registreer het einde van een rit</p>
                </div>
                <div className="p-3 bg-muted rounded-lg">
                  <code className="text-primary">GET /api/v1/rides/{'{rideId}'}</code>
                  <p className="text-muted-foreground mt-1 font-sans">Opvragen status van een rit</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Data Flow */}
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-8 text-center">
            Hoe Stroomt Data naar Chiron?
          </h2>
          
          <div className="grid md:grid-cols-4 gap-4">
            <Card className="text-center">
              <CardContent className="pt-6">
                <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                  <span className="text-primary font-bold text-xl">1</span>
                </div>
                <h3 className="font-semibold text-foreground mb-2">Chauffeur App</h3>
                <p className="text-sm text-muted-foreground">
                  Chauffeur start/stopt rit via APEX Tracker
                </p>
              </CardContent>
            </Card>
            
            <Card className="text-center">
              <CardContent className="pt-6">
                <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                  <span className="text-primary font-bold text-xl">2</span>
                </div>
                <h3 className="font-semibold text-foreground mb-2">APEX Backend</h3>
                <p className="text-sm text-muted-foreground">
                  Data wordt gevalideerd en geformatteerd
                </p>
              </CardContent>
            </Card>
            
            <Card className="text-center">
              <CardContent className="pt-6">
                <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                  <span className="text-primary font-bold text-xl">3</span>
                </div>
                <h3 className="font-semibold text-foreground mb-2">Chiron API</h3>
                <p className="text-sm text-muted-foreground">
                  Beveiligde verbinding naar overheidsserver
                </p>
              </CardContent>
            </Card>
            
            <Card className="text-center">
              <CardContent className="pt-6">
                <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                  <span className="text-primary font-bold text-xl">4</span>
                </div>
                <h3 className="font-semibold text-foreground mb-2">Registratie</h3>
                <p className="text-sm text-muted-foreground">
                  Rit officieel geregistreerd bij Vlaanderen
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Data Structure */}
      <section className="py-16 px-4 sm:px-6 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-8">
            Welke Data Wordt Verzonden?
          </h2>
          
          <div className="grid md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Zap className="w-5 h-5 text-primary" />
                  Bij Ritstart
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-muted-foreground">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-1" />
                    <span><strong>Tijdstip:</strong> ISO 8601 timestamp</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-1" />
                    <span><strong>GPS:</strong> Latitude/Longitude (6 decimalen)</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-1" />
                    <span><strong>Voertuig:</strong> Nummerplaat + vergunning</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-1" />
                    <span><strong>Chauffeur:</strong> Bestuurderspasnummer</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-1" />
                    <span><strong>Ritnummer:</strong> Unieke identifier</span>
                  </li>
                </ul>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Database className="w-5 h-5 text-primary" />
                  Bij Ritstop
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-muted-foreground">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-1" />
                    <span><strong>Eindtijd:</strong> ISO 8601 timestamp</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-1" />
                    <span><strong>Eind-GPS:</strong> Latitude/Longitude</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-1" />
                    <span><strong>Afstand:</strong> Gereden kilometers</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-1" />
                    <span><strong>Prijs:</strong> Totaalbedrag in EUR</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-1" />
                    <span><strong>Correlatie-ID:</strong> Koppeling met startbericht</span>
                  </li>
                </ul>
              </CardContent>
            </Card>
          </div>
          
          <Card className="mt-8">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileCode className="w-5 h-5 text-primary" />
                Voorbeeld JSON Payload
              </CardTitle>
            </CardHeader>
            <CardContent>
              <pre className="p-4 bg-muted rounded-lg overflow-x-auto text-sm">
{`{
  "rideId": "RT-2025-001234",
  "timestamp": "2025-01-29T14:30:00+01:00",
  "location": {
    "latitude": 51.2194475,
    "longitude": 4.4024643
  },
  "vehicle": {
    "licensePlate": "1-ABC-123",
    "permitNumber": "VL-TAXI-00001"
  },
  "driver": {
    "driverPassNumber": "BP-123456"
  },
  "eventType": "START"
}`}
              </pre>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Security */}
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-8">
            Beveiliging & Authenticatie
          </h2>
          
          <div className="grid md:grid-cols-2 gap-6">
            <Card>
              <CardContent className="pt-6">
                <Lock className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">OAuth 2.0 Authenticatie</h3>
                <p className="text-sm text-muted-foreground">
                  Elke API-aanroep vereist een geldig access token. APEX Tracker beheert 
                  automatisch token-verversing zodat uw verbinding nooit onderbroken wordt.
                </p>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <Shield className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">TLS 1.3 Encryptie</h3>
                <p className="text-sm text-muted-foreground">
                  Alle data wordt versleuteld verzonden via HTTPS met de nieuwste 
                  TLS-standaard. Man-in-the-middle aanvallen zijn onmogelijk.
                </p>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <Key className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">AES-256 Credential Storage</h3>
                <p className="text-sm text-muted-foreground">
                  Uw API credentials worden versleuteld opgeslagen met industriestandaard 
                  AES-256 encryptie. Alleen geautoriseerde systemen hebben toegang.
                </p>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <RefreshCw className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">Automatische Retry</h3>
                <p className="text-sm text-muted-foreground">
                  Bij tijdelijke API-storingen worden berichten automatisch opnieuw verzonden. 
                  Tot 72 uur bewaring in beveiligde wachtrij.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Error Handling */}
      <section className="py-16 px-4 sm:px-6 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-8">
            Foutafhandeling & Monitoring
          </h2>
          
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
                Veelvoorkomende API Fouten
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="p-3 bg-muted rounded-lg flex items-start gap-4">
                  <code className="text-destructive font-bold">401</code>
                  <div>
                    <p className="font-semibold">Unauthorized</p>
                    <p className="text-sm text-muted-foreground">
                      Token verlopen of ongeldige credentials. APEX Tracker vernieuwt automatisch.
                    </p>
                  </div>
                </div>
                <div className="p-3 bg-muted rounded-lg flex items-start gap-4">
                  <code className="text-amber-600 font-bold">429</code>
                  <div>
                    <p className="font-semibold">Rate Limited</p>
                    <p className="text-sm text-muted-foreground">
                      Te veel verzoeken. Berichten worden in wachtrij geplaatst en later verzonden.
                    </p>
                  </div>
                </div>
                <div className="p-3 bg-muted rounded-lg flex items-start gap-4">
                  <code className="text-destructive font-bold">500</code>
                  <div>
                    <p className="font-semibold">Server Error</p>
                    <p className="text-sm text-muted-foreground">
                      Chiron-server niet beschikbaar. Automatische retry na 5 minuten.
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-start gap-4">
                <Wifi className="w-8 h-8 text-primary flex-shrink-0" />
                <div>
                  <h3 className="font-semibold text-foreground mb-2">Real-time Status Monitoring</h3>
                  <p className="text-muted-foreground mb-4">
                    In uw Manager Dashboard ziet u real-time de Chiron-status van elke rit. 
                    Bij problemen ontvangt u direct een notificatie via de app.
                  </p>
                  <Button variant="outline" size="sm" asChild>
                    <Link to="/status" className="gap-2">
                      Bekijk systeemstatus
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-8 text-center">
            Veelgestelde Technische Vragen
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
      <section className="py-16 px-4 sm:px-6 bg-primary/5">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4">
            Laat de Techniek aan Ons Over
          </h2>
          <p className="text-lg text-muted-foreground mb-8 max-w-2xl mx-auto">
            APEX Tracker regelt de complete Chiron API-integratie. U hoeft alleen uw credentials 
            in te voeren – wij zorgen voor de rest.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button size="lg" asChild className="gap-2">
              <Link to={REGISTRATION_PATH}>
                Start 7 dagen gratis
                <ArrowRight className="w-4 h-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link to="/chiron-koppeling">Koppeling opzetten</Link>
            </Button>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default ChironApiUitlegPage;
