import { REGISTRATION_PATH } from '@/config/signupLinks';
import { useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  CheckCircle2, 
  ArrowRight, 
  MapPin,
  Clock,
  User,
  Car,
  Euro,
  AlertTriangle,
  FileText,
  Zap,
  XCircle
} from "lucide-react";
import Navbar from "@/components/onboarding/Navbar";
import Footer from "@/components/onboarding/Footer";
import { PageSEO } from "@/components/seo/PageSEO";
import { BreadcrumbSchema, FAQPageSchema, WebPageSchema } from "@/components/seo/JsonLd";

const ChironRitregistratiePage = () => {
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
      question: "Wanneer moet een rit geregistreerd worden bij Chiron?",
      answer: "Elke rit moet bij aanvang en bij beëindiging worden geregistreerd. Bij start stuurt u vertrekgegevens (GPS, tijd, chauffeur, voertuig) en bij stop stuurt u aankomstgegevens (GPS, eindtijd, afstand, prijs). Dit moet in real-time of zo snel mogelijk gebeuren."
    },
    {
      question: "Welke gegevens zijn verplicht bij Chiron registratie?",
      answer: "Verplichte gegevens zijn: GPS-coördinaten (vertrek en aankomst), tijdstippen, chauffeur bestuurderspasnummer, voertuig nummerplaat, uniek ritnummer, gereden afstand in kilometers en ritprijs. Incomplete registraties worden niet geaccepteerd."
    },
    {
      question: "Wat gebeurt er als ik een rit vergeet te registreren?",
      answer: "Een inbreuk op het Taxidecreet of de uitvoeringsbesluiten kan door de politierechtbank worden bestraft met een geldboete van €26 tot €10.000 en/of een gevangenisstraf van 8 dagen tot 3 maanden. De gemeente kan de vergunning schorsen of intrekken als de exploitatievoorwaarden niet worden nageleefd."
    },
    {
      question: "Kan ik ritten achteraf handmatig invoeren?",
      answer: "Technisch gezien ja, maar dit is niet aanbevolen. Handmatige invoer is foutgevoelig en bij controle kan een inspecteur zien dat de registratie niet real-time was. Automatische software registreert direct bij start/stop."
    },
    {
      question: "Hoe weet ik of mijn registraties correct zijn aangekomen?",
      answer: "Bij elke registratie ontvangt u een bevestiging (correlation ID) van Chiron. In het APEX Tracker dashboard ziet u de status van elke rit: verzonden, bevestigd of fout. Bij problemen ontvangt u direct een melding."
    }
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* SEO */}
      <PageSEO
        title="Chiron Ritregistratie | Wettelijke Verplichting Taxi's Vlaanderen"
        description="Alles over Chiron-ritregistratie: de wettelijke plicht, vereiste ritgegevens en mogelijke sancties volgens de officiële Vlaamse regelgeving."
        canonical="/chiron-ritregistratie"
        type="article"
      />
      
      <BreadcrumbSchema
        items={[
          { name: "Home", url: "https://apextracker.be" },
          { name: "Chiron Ritregistratie", url: "https://apextracker.be/chiron-ritregistratie" }
        ]}
      />
      
      <WebPageSchema
        name="Chiron Ritregistratie Gids"
        description="Complete gids over Chiron ritregistratie voor Vlaamse taxibedrijven. Wettelijke vereisten, technische specificaties en praktische tips."
        url="https://apextracker.be/chiron-ritregistratie"
        datePublished="2025-01-01"
        dateModified="2025-01-29"
      />
      
      <FAQPageSchema faqs={faqs} />

      <Navbar onScrollToSection={scrollToSection} />

      {/* Hero Section */}
      <section className="pt-24 pb-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto text-center">
          <Badge variant="outline" className="mb-4">
            Complete Gids
          </Badge>
          
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-foreground mb-6">
            Chiron Ritregistratie: Complete Gids voor Taxibedrijven
          </h1>
          
          <p className="text-lg md:text-xl text-muted-foreground mb-8 max-w-3xl mx-auto leading-relaxed">
            Alles wat u moet weten over de wettelijk verplichte Chiron ritregistratie. 
            Welke gegevens? Hoe registreren? Wat zijn de vereisten? En hoe voorkomt u boetes?
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button size="lg" asChild className="gap-2">
              <Link to="/chiron-taxi-software">
                Automatiseer uw registratie
                <ArrowRight className="w-4 h-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link to="/chiron-wetgeving">Bekijk de wetgeving</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* What is Chiron Registration */}
      <section className="py-16 px-4 sm:px-6 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-6">
            Wat is Chiron Ritregistratie?
          </h2>
          
          <div className="prose prose-lg max-w-none text-muted-foreground space-y-4">
            <p>
              <strong>Chiron ritregistratie</strong> is het verplicht registreren van elke taxirit bij het 
              Vlaamse overheidsportaal Chiron. Sinds het <em>Decreet van 29 maart 2019</em> moeten alle 
              taxibedrijven met een Vlaamse exploitatievergunning elke rit digitaal vastleggen.
            </p>
            
            <p>
              Het systeem is opgezet om transparantie te creëren in de taxisector, zwartwerk tegen te gaan 
              en eerlijke concurrentie te waarborgen. Inspecteurs kunnen via Chiron direct zien welke ritten 
              een taxibedrijf heeft uitgevoerd en controleren of alles correct is geregistreerd.
            </p>
            
            <p>
              Registratie gebeurt via de <strong>Chiron API</strong> — een technische koppeling waarmee 
              software automatisch ritgegevens doorstuurt naar de overheid. U kunt handmatig registreren 
              via het Chiron-webportaal, maar dit is tijdrovend en foutgevoelig.
            </p>
          </div>
        </div>
      </section>

      {/* Required Data Section */}
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4 text-center">
            Welke Gegevens Moet U Registreren?
          </h2>
          <p className="text-center text-muted-foreground mb-12">
            Bij elke rit moeten de volgende gegevens worden doorgestuurd naar Chiron
          </p>
          
          <div className="grid md:grid-cols-2 gap-8">
            {/* Departure Data */}
            <Card className="border-primary/30">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-primary">
                  <Zap className="w-5 h-5" />
                  Bij Vertrek (Rit Start)
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-foreground">GPS-coördinaten</p>
                    <p className="text-sm text-muted-foreground">Exacte locatie bij aanvang rit</p>
                  </div>
                </div>
                
                <div className="flex items-start gap-3">
                  <Clock className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-foreground">Starttijdstip</p>
                    <p className="text-sm text-muted-foreground">Datum en tijd van vertrek</p>
                  </div>
                </div>
                
                <div className="flex items-start gap-3">
                  <User className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-foreground">Chauffeur ID</p>
                    <p className="text-sm text-muted-foreground">Bestuurderspasnummer</p>
                  </div>
                </div>
                
                <div className="flex items-start gap-3">
                  <Car className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-foreground">Voertuig</p>
                    <p className="text-sm text-muted-foreground">Nummerplaat van het voertuig</p>
                  </div>
                </div>
                
                <div className="flex items-start gap-3">
                  <FileText className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-foreground">Ritnummer</p>
                    <p className="text-sm text-muted-foreground">Uniek identificatienummer</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            {/* Arrival Data */}
            <Card className="border-primary/30">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-primary">
                  <CheckCircle2 className="w-5 h-5" />
                  Bij Aankomst (Rit Einde)
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-foreground">GPS-coördinaten</p>
                    <p className="text-sm text-muted-foreground">Exacte locatie bij aankomst</p>
                  </div>
                </div>
                
                <div className="flex items-start gap-3">
                  <Clock className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-foreground">Eindtijdstip</p>
                    <p className="text-sm text-muted-foreground">Datum en tijd van aankomst</p>
                  </div>
                </div>
                
                <div className="flex items-start gap-3">
                  <Car className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-foreground">Gereden afstand</p>
                    <p className="text-sm text-muted-foreground">Totaal aantal kilometers</p>
                  </div>
                </div>
                
                <div className="flex items-start gap-3">
                  <Euro className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-foreground">Ritprijs</p>
                    <p className="text-sm text-muted-foreground">Totaalbedrag inclusief BTW</p>
                  </div>
                </div>
                
                <div className="flex items-start gap-3">
                  <FileText className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-foreground">Ritnummer</p>
                    <p className="text-sm text-muted-foreground">Zelfde nummer als bij start</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Common Mistakes */}
      <section className="py-16 px-4 sm:px-6 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4 text-center">
            Veelgemaakte Fouten bij Chiron Registratie
          </h2>
          <p className="text-center text-muted-foreground mb-12">
            Deze fouten zien we vaak — en ze kunnen u duur komen te staan
          </p>
          
          <div className="grid sm:grid-cols-2 gap-6">
            <Card className="border-destructive/30">
              <CardContent className="pt-6">
                <div className="flex items-start gap-3">
                  <XCircle className="w-6 h-6 text-destructive flex-shrink-0" />
                  <div>
                    <h3 className="font-semibold text-foreground mb-1">Vergeten te stoppen</h3>
                    <p className="text-sm text-muted-foreground">
                      Chauffeur vergeet de rit te beëindigen. Resultaat: incomplete registratie, mogelijk boete.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            <Card className="border-destructive/30">
              <CardContent className="pt-6">
                <div className="flex items-start gap-3">
                  <XCircle className="w-6 h-6 text-destructive flex-shrink-0" />
                  <div>
                    <h3 className="font-semibold text-foreground mb-1">Onjuiste GPS-data</h3>
                    <p className="text-sm text-muted-foreground">
                      GPS uitgeschakeld of slechte ontvangst. Chiron wijst de registratie af.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            <Card className="border-destructive/30">
              <CardContent className="pt-6">
                <div className="flex items-start gap-3">
                  <XCircle className="w-6 h-6 text-destructive flex-shrink-0" />
                  <div>
                    <h3 className="font-semibold text-foreground mb-1">Verkeerde chauffeur</h3>
                    <p className="text-sm text-muted-foreground">
                      Rit geregistreerd op naam van verkeerde chauffeur. Frauderisico bij controle.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            <Card className="border-destructive/30">
              <CardContent className="pt-6">
                <div className="flex items-start gap-3">
                  <XCircle className="w-6 h-6 text-destructive flex-shrink-0" />
                  <div>
                    <h3 className="font-semibold text-foreground mb-1">Te late registratie</h3>
                    <p className="text-sm text-muted-foreground">
                      Ritten pas uren of dagen later invoeren. Bij controle zichtbaar als "niet real-time".
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            <Card className="border-destructive/30">
              <CardContent className="pt-6">
                <div className="flex items-start gap-3">
                  <XCircle className="w-6 h-6 text-destructive flex-shrink-0" />
                  <div>
                    <h3 className="font-semibold text-foreground mb-1">Ontbrekende prijs</h3>
                    <p className="text-sm text-muted-foreground">
                      Ritprijs vergeten in te voeren of op €0 gezet. Wekt argwaan bij inspectie.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            <Card className="border-destructive/30">
              <CardContent className="pt-6">
                <div className="flex items-start gap-3">
                  <XCircle className="w-6 h-6 text-destructive flex-shrink-0" />
                  <div>
                    <h3 className="font-semibold text-foreground mb-1">Dubbele ritnummers</h3>
                    <p className="text-sm text-muted-foreground">
                      Zelfde ritnummer voor meerdere ritten. Chiron wijst duplicaten af.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
          
          <div className="mt-12 text-center">
            <p className="text-muted-foreground mb-4">
              Al deze fouten worden automatisch voorkomen met professionele Chiron software.
            </p>
            <Button asChild>
              <Link to="/chiron-taxi-software" className="gap-2">
                Bekijk APEX Tracker
                <ArrowRight className="w-4 h-4" />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* How to Automate */}
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-6 text-center">
            Hoe Automatiseert U Chiron Ritregistratie?
          </h2>
          
          <div className="grid md:grid-cols-3 gap-6 mb-12">
            <Card className="text-center">
              <CardContent className="pt-6">
                <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                  <span className="text-2xl font-bold text-primary">1</span>
                </div>
                <h3 className="font-semibold text-foreground mb-2">Registreer</h3>
                <p className="text-sm text-muted-foreground">
                  Maak een account aan bij APEX Tracker. Voer uw bedrijfsgegevens en Chiron API credentials in.
                </p>
              </CardContent>
            </Card>
            
            <Card className="text-center">
              <CardContent className="pt-6">
                <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                  <span className="text-2xl font-bold text-primary">2</span>
                </div>
                <h3 className="font-semibold text-foreground mb-2">Configureer</h3>
                <p className="text-sm text-muted-foreground">
                  Voeg voertuigen en chauffeurs toe. Installeer de chauffeur app op smartphones.
                </p>
              </CardContent>
            </Card>
            
            <Card className="text-center">
              <CardContent className="pt-6">
                <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                  <span className="text-2xl font-bold text-primary">3</span>
                </div>
                <h3 className="font-semibold text-foreground mb-2">Klaar</h3>
                <p className="text-sm text-muted-foreground">
                  Chauffeurs tikken START/STOP. Wij registreren automatisch bij Chiron. U ziet alles in het dashboard.
                </p>
              </CardContent>
            </Card>
          </div>
          
          <div className="text-center">
            <Button size="lg" asChild>
              <Link to={REGISTRATION_PATH} className="gap-2">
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
      <section className="py-16 px-4 sm:px-6 bg-muted/30" id="faq">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4 text-center">
            Veelgestelde Vragen over Chiron Ritregistratie
          </h2>
          
          <div className="space-y-6 mt-12">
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
            Gerelateerde Onderwerpen
          </h2>
          
          <div className="flex flex-wrap justify-center gap-4">
            <Button variant="outline" asChild>
              <Link to="/chiron-taxi-software">Chiron Taxi Software</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/chiron-wetgeving">Chiron Wetgeving</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/chiron-ready-taxi">Chiron Ready Checklist</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/chiron-koppeling">Chiron API Koppeling</Link>
            </Button>
          </div>
        </div>
      </section>

      <Footer onScrollToForm={scrollToForm} />
    </div>
  );
};

export default ChironRitregistratiePage;
