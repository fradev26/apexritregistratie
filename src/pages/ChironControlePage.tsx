import { REGISTRATION_PATH } from '@/config/signupLinks';
import { WhatsAppLink } from "@/components/WhatsAppLink";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, Shield, ClipboardCheck, FileText, Car, User, Smartphone, CheckCircle2, AlertTriangle, Clock, MapPin, HelpCircle } from "lucide-react";
import Navbar from "@/components/onboarding/Navbar";
import Footer from "@/components/onboarding/Footer";
import { PageSEO } from "@/components/seo/PageSEO";
import { BreadcrumbSchema, HowToSchema, FAQPageSchema } from "@/components/seo/JsonLd";

const ChironControlePage = () => {
  const scrollToSection = (sectionId: string) => {
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: "smooth" });
    }
  };

  const howToSteps = [
    {
      name: "Stap 1: Blijf kalm en stop veilig",
      text: "Wanneer een inspecteur u staande houdt, stop dan op een veilige plek. Zet uw motor af en blijf in uw voertuig tot de inspecteur naar u toe komt."
    },
    {
      name: "Stap 2: Toon uw documenten",
      text: "Houd uw chauffeurspas, rijbewijs en voertuigdocumenten gereed. De inspecteur zal deze als eerste opvragen."
    },
    {
      name: "Stap 3: Laat uw registratiesoftware zien",
      text: "Open uw APEX Tracker app of andere Chiron-software. Toon de huidige rit en recente registraties."
    },
    {
      name: "Stap 4: Beantwoord vragen eerlijk",
      text: "Geef eerlijke en duidelijke antwoorden. Bij twijfel mag u zeggen dat u iets niet weet."
    },
    {
      name: "Stap 5: Vraag om een kopie van het rapport",
      text: "Na afloop heeft u recht op een kopie van het inspectie-rapport of PV. Vraag hier altijd om."
    }
  ];

  const faqs = [
    {
      question: "Wat gebeurt er als de inspecteur een overtreding constateert?",
      answer: "Inbreuken worden vastgesteld in een proces-verbaal. Volg voor verdere stappen de procedure en termijn in de ontvangen kennisgeving."
    },
    {
      question: "Mag de inspecteur mijn telefoon doorzoeken?",
      answer: "De inspecteur mag uw Chiron-registratiesoftware controleren, maar mag niet door uw persoonlijke gegevens bladeren. U bent alleen verplicht de relevante app te tonen."
    },
    {
      question: "Wat als mijn app niet werkt tijdens de controle?",
      answer: "Leg uit dat er technische problemen zijn en toon dat u normaal gesproken wel registreert. Screenshots of exports van eerdere registraties kunnen helpen."
    },
    {
      question: "Kan ik weigeren mee te werken aan een controle?",
      answer: "Nee, medewerking aan een officiële inspectie is verplicht. Weigering kan leiden tot zwaardere sancties en zelfs strafvervolging."
    }
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* SEO */}
      <PageSEO
        title="Chiron Controle: Wat te Doen bij Inspectie? | APEX Tracker"
        description="Stap-voor-stap gids voor Chiron-inspecties. Leer wat u moet doen wanneer een inspecteur uw taxi controleert. Bereid u voor en voorkom problemen."
        canonical="/chiron-controle-wat-te-doen"
        type="article"
      />
      
      <BreadcrumbSchema
        items={[
          { name: "Home", url: "https://apextracker.be" },
          { name: "Chiron Wetgeving", url: "https://apextracker.be/chiron-wetgeving" },
          { name: "Chiron Controle", url: "https://apextracker.be/chiron-controle-wat-te-doen" }
        ]}
      />
      
      <HowToSchema
        name="Wat te doen bij een Chiron-controle"
        description="Stap-voor-stap handleiding voor taxichauffeurs tijdens een Chiron-inspectie"
        totalTime="PT10M"
        steps={howToSteps}
      />
      
      <FAQPageSchema faqs={faqs} />

      <Navbar onScrollToSection={scrollToSection} />

      {/* Hero Section */}
      <section className="pt-24 pb-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto text-center">
          <Badge variant="outline" className="mb-4">
            <ClipboardCheck className="w-3 h-3 mr-1" />
            Inspectiegids
          </Badge>
          
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-foreground mb-6">
            Chiron Controle: Wat te Doen bij Inspectie?
          </h1>
          
          <p className="text-lg md:text-xl text-muted-foreground mb-8 max-w-3xl mx-auto leading-relaxed">
            Een Chiron-controle hoeft geen stressmoment te zijn. Met de juiste voorbereiding 
            en kennis van uw rechten verloopt elke inspectie soepel. Deze gids helpt u daarbij.
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button size="lg" asChild className="gap-2">
              <Link to="/chiron-ready-taxi">
                Chiron Ready Checklist
                <ArrowRight className="w-4 h-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link to="/chiron-boetes-taxi">Lees over boetes</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Before the Inspection */}
      <section className="py-16 px-4 sm:px-6 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-8">
            Vóór de Controle: Wees Voorbereid
          </h2>
          
          <div className="grid md:grid-cols-2 gap-6">
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-start gap-4">
                  <FileText className="w-8 h-8 text-primary flex-shrink-0" />
                  <div>
                    <h3 className="font-semibold text-foreground mb-2">Documenten op Orde</h3>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      <li>✓ Geldige chauffeurspas</li>
                      <li>✓ Rijbewijs (geldig)</li>
                      <li>✓ Inschrijvingsbewijs voertuig</li>
                      <li>✓ Verzekeringsbewijs</li>
                      <li>✓ Keuringsbewijs voertuig</li>
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-start gap-4">
                  <Smartphone className="w-8 h-8 text-primary flex-shrink-0" />
                  <div>
                    <h3 className="font-semibold text-foreground mb-2">Software Gereed</h3>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      <li>✓ Chiron-app geïnstalleerd en werkend</li>
                      <li>✓ Ingelogd met correcte credentials</li>
                      <li>✓ Recente ritten zichtbaar</li>
                      <li>✓ GPS-tracking actief</li>
                      <li>✓ Batterij voldoende geladen</li>
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-start gap-4">
                  <Car className="w-8 h-8 text-primary flex-shrink-0" />
                  <div>
                    <h3 className="font-semibold text-foreground mb-2">Voertuig in Orde</h3>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      <li>✓ Taxilichten functioneel</li>
                      <li>✓ Tariefsticker zichtbaar</li>
                      <li>✓ Vergunningsnummer aanwezig</li>
                      <li>✓ Technische staat goed</li>
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-start gap-4">
                  <User className="w-8 h-8 text-primary flex-shrink-0" />
                  <div>
                    <h3 className="font-semibold text-foreground mb-2">Persoonlijke Voorbereiding</h3>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      <li>✓ Ken uw rechten en plichten</li>
                      <li>✓ Weet wat u moet tonen</li>
                      <li>✓ Blijf beleefd en professioneel</li>
                      <li>✓ Contactnummer bedrijf bij de hand</li>
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Step by Step Guide */}
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-8 text-center">
            Stap-voor-Stap: Tijdens de Controle
          </h2>
          
          <div className="space-y-6">
            {howToSteps.map((step, index) => (
              <Card key={index}>
                <CardContent className="pt-6">
                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <span className="text-primary font-bold">{index + 1}</span>
                    </div>
                    <div>
                      <h3 className="font-semibold text-foreground mb-2">{step.name}</h3>
                      <p className="text-muted-foreground">{step.text}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* What Inspectors Check */}
      <section className="py-16 px-4 sm:px-6 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-8">
            Wat Controleren Inspecteurs?
          </h2>
          
          <div className="grid md:grid-cols-3 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <User className="w-5 h-5 text-primary" />
                  Chauffeur
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="text-sm text-muted-foreground space-y-2">
                  <li>• Geldige chauffeurspas</li>
                  <li>• Rijbewijs B of hoger</li>
                  <li>• Identiteitscontrole</li>
                  <li>• Arbeidscontract (steekproef)</li>
                </ul>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Car className="w-5 h-5 text-primary" />
                  Voertuig
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="text-sm text-muted-foreground space-y-2">
                  <li>• Inschrijvingsbewijs</li>
                  <li>• Keuringsbewijs</li>
                  <li>• Verzekeringsbewijs</li>
                  <li>• Technische staat</li>
                </ul>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Smartphone className="w-5 h-5 text-primary" />
                  Chiron Registratie
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="text-sm text-muted-foreground space-y-2">
                  <li>• Huidige rit geregistreerd?</li>
                  <li>• Recente ritten controleren</li>
                  <li>• GPS-data correctheid</li>
                  <li>• Werkende API-verbinding</li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Your Rights */}
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-8">
            Uw Rechten Tijdens een Controle
          </h2>
          
          <div className="grid md:grid-cols-2 gap-6">
            <Card className="border-primary/30">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-primary">
                  <CheckCircle2 className="w-5 h-5" />
                  U Heeft Recht Op
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3 text-muted-foreground">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-1 flex-shrink-0" />
                    <span>Identificatie van de inspecteur (badge/legitimatie)</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-1 flex-shrink-0" />
                    <span>Kopie van het inspectie-rapport of PV</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-1 flex-shrink-0" />
                    <span>Respectvolle en professionele behandeling</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-1 flex-shrink-0" />
                    <span>Bezwaarmogelijkheid binnen 30 dagen</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-1 flex-shrink-0" />
                    <span>Contact opnemen met uw werkgever</span>
                  </li>
                </ul>
              </CardContent>
            </Card>
            
            <Card className="border-amber-500/30">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-amber-600">
                  <AlertTriangle className="w-5 h-5" />
                  U Bent Verplicht
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3 text-muted-foreground">
                  <li className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 mt-1 flex-shrink-0" />
                    <span>Mee te werken aan de controle</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 mt-1 flex-shrink-0" />
                    <span>Uw documenten te tonen</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 mt-1 flex-shrink-0" />
                    <span>Uw registratiesoftware te openen</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 mt-1 flex-shrink-0" />
                    <span>Eerlijke antwoorden te geven</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 mt-1 flex-shrink-0" />
                    <span>Ter plaatse te blijven tot het einde</span>
                  </li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* After the Inspection */}
      <section className="py-16 px-4 sm:px-6 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-8">
            Na de Controle
          </h2>
          
          <div className="space-y-6">
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-start gap-4">
                  <CheckCircle2 className="w-6 h-6 text-primary flex-shrink-0 mt-1" />
                  <div>
                    <h3 className="font-semibold text-foreground mb-2">Alles in Orde?</h3>
                    <p className="text-muted-foreground">
                      Bij een positieve controle ontvangt u geen verdere communicatie. 
                      Bewaar eventuele documenten voor uw administratie.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            <Card className="border-amber-500/30">
              <CardContent className="pt-6">
                <div className="flex items-start gap-4">
                  <AlertTriangle className="w-6 h-6 text-amber-600 flex-shrink-0 mt-1" />
                  <div>
                    <h3 className="font-semibold text-foreground mb-2">Overtreding Vastgesteld?</h3>
                    <p className="text-muted-foreground mb-4">
                      Inbreuken worden vastgesteld in een proces-verbaal. Volg voor verdere stappen de procedure en termijn in de ontvangen kennisgeving.
                    </p>
                    <Button variant="outline" size="sm" asChild>
                      <Link to="/chiron-boetes-taxi" className="gap-2">
                        Meer over boetes
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-8 text-center">
            Veelgestelde Vragen
          </h2>
          
          <div className="space-y-4">
            {faqs.map((faq, index) => (
              <Card key={index}>
                <CardHeader>
                  <CardTitle className="text-lg font-semibold flex items-start gap-2">
                    <HelpCircle className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
                    {faq.question}
                  </CardTitle>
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
            Altijd Voorbereid met APEX Tracker
          </h2>
          <p className="text-lg text-muted-foreground mb-8 max-w-2xl mx-auto">
            Met automatische Chiron-registratie houdt u ritgegevens en verzendstatussen overzichtelijk bij en bent u beter voorbereid op controles.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button size="lg" asChild className="gap-2">
              <Link to={REGISTRATION_PATH}>
                Start 7 dagen gratis
                <ArrowRight className="w-4 h-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <WhatsAppLink topic="question" className="gap-2">
                <WhatsAppIcon className="w-4 h-4 shrink-0" />
                Neem contact op
              </WhatsAppLink>
            </Button>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default ChironControlePage;
