import { REGISTRATION_PATH } from '@/config/signupLinks';
import { Link } from "react-router-dom";
import { AlertTriangle, ArrowRight, Banknote, FileText, Landmark, Scale, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Navbar from "@/components/onboarding/Navbar";
import Footer from "@/components/onboarding/Footer";
import { PageSEO } from "@/components/seo/PageSEO";
import { BreadcrumbSchema, FAQPageSchema, WebPageSchema } from "@/components/seo/JsonLd";

const TAX_DECREE_URL = "https://codex.vlaanderen.be/PrintDocument.ashx?id=1031682";
const EXECUTIVE_DECREE_URL = "https://codex.vlaanderen.be/PrintDocument.ashx?id=1038524";
const CHIRON_URL = "https://www.vlaanderen.be/taxi/rittendatabank-chiron";

const ChironBoetesTaxiPage = () => {
  const scrollToSection = (sectionId: string) => {
    document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth" });
  };

  const faqs = [
    {
      question: "Welke strafsanctie vermeldt het Taxidecreet?",
      answer: "Een inbreuk op het Taxidecreet of de uitvoeringsbesluiten kan door de politierechtbank worden bestraft met een geldboete van €26 tot €10.000 en/of een gevangenisstraf van 8 dagen tot 3 maanden."
    },
    {
      question: "Kan er ter plaatse een bedrag worden geïnd?",
      answer: "Ja. Controleurs en politie kunnen, met instemming van de overtreder, ter plaatse een geldsom innen. Het toepasselijke bedrag volgt uit de officiële regeling."
    },
    {
      question: "Kan mijn vergunning worden geschorst of ingetrokken?",
      answer: "De gemeente kan de vergunning voor een bepaalde tijd schorsen of intrekken als de exploitatievoorwaarden niet worden nageleefd of gevraagde gegevens bij een controle niet worden voorgelegd."
    },
    {
      question: "Wanneer moeten ritgegevens worden bezorgd?",
      answer: "De vergunninghouder bezorgt de ritgegevens aan de gegevensbank bij de reservatie, bij de start en bij het einde van de rit."
    }
  ];

  return (
    <div className="min-h-screen bg-background">
      <PageSEO
        title="Chiron-sancties voor taxi's | Officiële regels - APEX Tracker"
        description="Lees welke registratieplicht en sancties het Vlaamse Taxidecreet vermeldt, met links naar de officiële bronnen."
        canonical="/chiron-boetes-taxi"
        type="article"
      />
      <BreadcrumbSchema items={[
        { name: "Home", url: "https://apextracker.be" },
        { name: "Chiron Wetgeving", url: "https://apextracker.be/chiron-wetgeving" },
        { name: "Chiron-sancties", url: "https://apextracker.be/chiron-boetes-taxi" }
      ]} />
      <WebPageSchema
        name="Chiron-sancties volgens de officiële Vlaamse regelgeving"
        description="Feitelijk overzicht van de registratieplicht, strafsancties, onmiddellijke inning en mogelijke vergunningmaatregelen."
        url="https://apextracker.be/chiron-boetes-taxi"
        datePublished="2025-01-29"
        dateModified="2026-10-07"
      />
      <FAQPageSchema faqs={faqs} />
      <Navbar onScrollToSection={scrollToSection} />

      <section className="pt-24 pb-16 px-4 sm:px-6 bg-destructive/5">
        <div className="max-w-4xl mx-auto text-center">
          <Badge variant="destructive" className="mb-4"><AlertTriangle className="w-3 h-3 mr-1" />Wettelijke sancties</Badge>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-foreground mb-6">Chiron-sancties: wat zegt de officiële regelgeving?</h1>
          <p className="text-lg md:text-xl text-muted-foreground mb-8 max-w-3xl mx-auto leading-relaxed">
            De vergunninghouder moet ritgegevens bij de reservatie, bij de start en bij het einde van de rit aan de gegevensbank bezorgen. Bij een inbreuk gelden de sancties uit het Taxidecreet en de uitvoeringsbesluiten.
          </p>
          <Button size="lg" asChild><a href={TAX_DECREE_URL} target="_blank" rel="noreferrer">Lees het Taxidecreet<ArrowRight className="w-4 h-4 ml-2" /></a></Button>
        </div>
      </section>

      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-8 text-center">Mogelijke gevolgen van een inbreuk</h2>
          <div className="grid md:grid-cols-3 gap-6">
            <Card><CardHeader><CardTitle className="flex items-center gap-2"><Landmark className="w-6 h-6 text-destructive" />Politierechtbank</CardTitle></CardHeader><CardContent className="text-muted-foreground">Een geldboete van €26 tot €10.000 en/of een gevangenisstraf van 8 dagen tot 3 maanden.</CardContent></Card>
            <Card><CardHeader><CardTitle className="flex items-center gap-2"><Banknote className="w-6 h-6 text-destructive" />Onmiddellijke inning</CardTitle></CardHeader><CardContent className="text-muted-foreground">Controleurs en politie kunnen, met instemming van de overtreder, ter plaatse een geldsom innen.</CardContent></Card>
            <Card><CardHeader><CardTitle className="flex items-center gap-2"><Shield className="w-6 h-6 text-destructive" />Vergunning</CardTitle></CardHeader><CardContent className="text-muted-foreground">De gemeente kan de vergunning schorsen of intrekken wanneer de exploitatievoorwaarden niet worden nageleefd.</CardContent></Card>
          </div>
        </div>
      </section>

      <section className="py-16 px-4 sm:px-6 bg-muted/30">
        <div className="max-w-4xl mx-auto grid md:grid-cols-2 gap-8">
          <div>
            <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4">Registratieplicht</h2>
            <p className="text-muted-foreground leading-relaxed">Artikel 31 §3 bepaalt dat de vergunninghouder de ritgegevens aan de gegevensbank bezorgt bij de reservatie, bij de start en bij het einde van de rit.</p>
          </div>
          <div>
            <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4">Proces-verbaal en inhouding</h2>
            <p className="text-muted-foreground leading-relaxed">Inbreuken worden vastgesteld in een proces-verbaal. Een controleur kan de vergunning inhouden tot de inbreuk ophoudt.</p>
          </div>
        </div>
      </section>

      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-6">Officiële bronnen</h2>
          <div className="space-y-3">
            <a className="flex items-center gap-3 text-primary hover:underline" href={TAX_DECREE_URL} target="_blank" rel="noreferrer"><Scale className="w-5 h-5" />Taxidecreet van 29 maart 2019</a>
            <a className="flex items-center gap-3 text-primary hover:underline" href={EXECUTIVE_DECREE_URL} target="_blank" rel="noreferrer"><FileText className="w-5 h-5" />Besluit van de Vlaamse Regering van 9 juni 2023</a>
            <a className="flex items-center gap-3 text-primary hover:underline" href={CHIRON_URL} target="_blank" rel="noreferrer"><FileText className="w-5 h-5" />Rittendatabank Chiron — Vlaanderen.be</a>
          </div>
        </div>
      </section>

      <section className="py-16 px-4 sm:px-6 bg-primary/5">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4">Beperk ontbrekende registraties</h2>
          <p className="text-lg text-muted-foreground mb-8 max-w-2xl mx-auto">APEX Tracker helpt ritgegevens vast te leggen en de verzendstatus op te volgen.</p>
          <Button size="lg" asChild><Link to={REGISTRATION_PATH}>Start 7 dagen gratis<ArrowRight className="w-4 h-4 ml-2" /></Link></Button>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default ChironBoetesTaxiPage;
