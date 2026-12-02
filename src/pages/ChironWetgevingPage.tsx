import { REGISTRATION_PATH } from '@/config/signupLinks';
import { WhatsAppLink } from "@/components/WhatsAppLink";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import { CookieSettingsButton } from '@/components/CookieSettingsButton';
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Helmet } from "react-helmet-async";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { 
  ArrowRight, 
  FileText, 
  Shield, 
  AlertTriangle, 
  CheckCircle, 
  Clock, 
  Building2,
  Smartphone,
  ExternalLink,
  Scale,
  Euro
} from "lucide-react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { FAQPageSchema, ArticleSchema, BreadcrumbSchema } from "@/components/seo/JsonLd";
import apexLogo from '@/assets/apex-logo.png';

const ChironWetgevingPage = () => {
  const { t, i18n } = useTranslation();
  const currentLang = i18n.language?.split('-')[0] || 'nl';
  const baseUrl = 'https://apextracker.be';

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Prepare FAQ data for structured data
  const faqs = [1, 2, 3, 4, 5].map((num) => ({
    question: t(`chiron.faq.q${num}.question`),
    answer: t(`chiron.faq.q${num}.answer`),
  }));

  // Get meta content based on language
  const metaTitle = {
    nl: 'Chiron Wetgeving België | Ritregistratie Taxibedrijven | APEX Tracker',
    en: 'Chiron Legislation Belgium | Ride Registration for Taxi Companies | APEX Tracker',
    fr: 'Législation Chiron Belgique | Enregistrement des Trajets pour Taxis | APEX Tracker',
  }[currentLang] || 'Chiron Wetgeving België | APEX Tracker';

  const metaDescription = {
    nl: 'Alles over de Chiron-registratieplicht en de mogelijke sancties volgens de officiële Vlaamse regelgeving.',
    en: 'Everything about the Chiron registration obligation and possible sanctions under official Flemish regulations.',
    fr: 'Tout sur l’obligation d’enregistrement Chiron et les sanctions possibles selon la réglementation flamande officielle.',
  }[currentLang] || 'Alles over de Chiron ritregistratieplicht voor taxibedrijven in Vlaanderen.';

  return (
    <div className="min-h-screen bg-background">
      {/* SEO Meta Tags */}
      <Helmet>
        <title>{metaTitle}</title>
        <meta name="description" content={metaDescription} />
        <meta name="robots" content="index, follow" />
        <link rel="canonical" href={`${baseUrl}/chiron-wetgeving`} />
        <meta property="og:title" content={metaTitle} />
        <meta property="og:description" content={metaDescription} />
        <meta property="og:type" content="article" />
        <meta property="og:url" content={`${baseUrl}/chiron-wetgeving`} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={metaTitle} />
        <meta name="twitter:description" content={metaDescription} />
      </Helmet>

      {/* Structured Data */}
      <FAQPageSchema faqs={faqs} />
      <ArticleSchema
        headline={t('chiron.hero.title')}
        description={metaDescription}
        datePublished="2024-01-15"
        dateModified="2025-01-27"
        author={{ name: 'APEX Tracker BV', url: baseUrl }}
        publisher={{ name: 'APEX Tracker', logo: `${baseUrl}/apex-logo.png` }}
        url={`${baseUrl}/chiron-wetgeving`}
      />
      <BreadcrumbSchema
        items={[
          { name: 'Home', url: baseUrl },
          { name: t('chiron.hero.badge'), url: `${baseUrl}/chiron-wetgeving` },
        ]}
      />
      {/* Header */}
      <header className="sticky top-0 z-50 bg-background/95 backdrop-blur border-b border-border">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <img src={apexLogo} alt="APEX Tracker" className="h-8 w-8" />
            <span className="font-bold text-xl text-primary">APEX Tracker</span>
          </Link>
          <div className="flex items-center gap-2">
            <LanguageSwitcher variant="ghost" />
            <ThemeToggle />
            <Button asChild>
              <Link to={REGISTRATION_PATH}>{t('chiron.cta.register')}</Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="px-6 py-16 md:py-24 bg-gradient-to-b from-primary/5 to-background">
        <div className="max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-primary/10 rounded-full mb-6">
            <Scale className="w-4 h-4 text-primary" />
            <span className="text-sm font-medium text-primary">
              {t('chiron.hero.badge')}
            </span>
          </div>
          <h1 className="text-3xl md:text-5xl font-bold text-foreground mb-6">
            {t('chiron.hero.title')}
          </h1>
          <p className="text-lg md:text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
            {t('chiron.hero.subtitle')}
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <Button size="lg" asChild>
              <Link to={REGISTRATION_PATH} className="gap-2">
                {t('chiron.cta.startNow')}
                <ArrowRight className="w-4 h-4" />
              </Link>
            </Button>
            <Button variant="outline" size="lg" asChild>
              <a 
                href="https://www.vlaanderen.be/individueel-bezoldigd-personenvervoer" 
                target="_blank" 
                rel="noopener noreferrer"
                className="gap-2"
              >
                {t('chiron.cta.officialInfo')}
                <ExternalLink className="w-4 h-4" />
              </a>
            </Button>
          </div>
        </div>
      </section>

      {/* What is Chiron */}
      <section className="px-6 py-16 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
              <Building2 className="w-6 h-6 text-primary" />
            </div>
            <h2 className="text-2xl md:text-3xl font-bold text-foreground">
              {t('chiron.whatIs.title')}
            </h2>
          </div>
          <div className="prose prose-lg dark:prose-invert max-w-none">
            <p className="text-muted-foreground leading-relaxed">
              {t('chiron.whatIs.description')}
            </p>
          </div>
          
          <div className="mt-8 p-6 bg-card rounded-xl border border-border">
            <h3 className="font-semibold text-foreground mb-4 flex items-center gap-2">
              <FileText className="w-5 h-5 text-primary" />
              {t('chiron.whatIs.legalBasis')}
            </h3>
            <ul className="space-y-3 text-muted-foreground">
              <li className="flex items-start gap-3">
                <CheckCircle className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                <span>{t('chiron.whatIs.decree1')}</span>
              </li>
              <li className="flex items-start gap-3">
                <CheckCircle className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                <span>{t('chiron.whatIs.decree2')}</span>
              </li>
              <li className="flex items-start gap-3">
                <CheckCircle className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                <span>{t('chiron.whatIs.decree3')}</span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Who Must Comply */}
      <section className="px-6 py-16">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
              <AlertTriangle className="w-6 h-6 text-primary" />
            </div>
            <h2 className="text-2xl md:text-3xl font-bold text-foreground">
              {t('chiron.whoMust.title')}
            </h2>
          </div>
          
          <div className="grid md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <CheckCircle className="w-5 h-5 text-green-500" />
                  {t('chiron.whoMust.mustComply')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-muted-foreground">
                  <li>• {t('chiron.whoMust.taxi')}</li>
                  <li>• {t('chiron.whoMust.vvb')}</li>
                  <li>• {t('chiron.whoMust.uber')}</li>
                  <li>• {t('chiron.whoMust.bolt')}</li>
                </ul>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Clock className="w-5 h-5 text-orange-500" />
                  {t('chiron.whoMust.whatToRegister')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-muted-foreground">
                  <li>• {t('chiron.whoMust.departure')}</li>
                  <li>• {t('chiron.whoMust.arrival')}</li>
                  <li>• {t('chiron.whoMust.location')}</li>
                  <li>• {t('chiron.whoMust.price')}</li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Consequences of Non-Compliance */}
      <section className="px-6 py-16 bg-destructive/5">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center">
              <Euro className="w-6 h-6 text-destructive" />
            </div>
            <h2 className="text-2xl md:text-3xl font-bold text-foreground">
              {t('chiron.consequences.title')}
            </h2>
          </div>
          
          <div className="p-6 bg-card rounded-xl border border-destructive/20 space-y-4">
            <p className="text-muted-foreground">Een inbreuk op het Taxidecreet of de uitvoeringsbesluiten kan door de politierechtbank worden bestraft met een geldboete van €26 tot €10.000 en/of een gevangenisstraf van 8 dagen tot 3 maanden.</p>
            <p className="text-muted-foreground">Controleurs en politie kunnen, met instemming van de overtreder, ter plaatse een geldsom innen. De gemeente kan de vergunning schorsen of intrekken als de exploitatievoorwaarden niet worden nageleefd.</p>
            <p className="text-sm text-muted-foreground">Bronnen: <a href="https://codex.vlaanderen.be/PrintDocument.ashx?id=1031682" target="_blank" rel="noreferrer" className="text-primary hover:underline">Taxidecreet</a> en <a href="https://codex.vlaanderen.be/PrintDocument.ashx?id=1038524" target="_blank" rel="noreferrer" className="text-primary hover:underline">besluit van 9 juni 2023</a>.</p>
          </div>
        </div>
      </section>

      {/* How APEX Tracker Helps */}
      <section className="px-6 py-16">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
              <Smartphone className="w-6 h-6 text-primary" />
            </div>
            <h2 className="text-2xl md:text-3xl font-bold text-foreground">
              {t('chiron.howApex.title')}
            </h2>
          </div>
          
          <p className="text-lg text-muted-foreground mb-8">
            {t('chiron.howApex.intro')}
          </p>
          
          <div className="grid md:grid-cols-2 gap-6">
            {[
              { icon: Smartphone, title: t('chiron.howApex.feature1.title'), desc: t('chiron.howApex.feature1.desc') },
              { icon: Shield, title: t('chiron.howApex.feature2.title'), desc: t('chiron.howApex.feature2.desc') },
              { icon: Clock, title: t('chiron.howApex.feature3.title'), desc: t('chiron.howApex.feature3.desc') },
              { icon: CheckCircle, title: t('chiron.howApex.feature4.title'), desc: t('chiron.howApex.feature4.desc') },
            ].map((feature, index) => (
              <Card key={index}>
                <CardContent className="pt-6">
                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <feature.icon className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-foreground mb-1">{feature.title}</h3>
                      <p className="text-sm text-muted-foreground">{feature.desc}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="px-6 py-16 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-8 text-center">
            {t('chiron.faq.title')}
          </h2>
          
          <div className="space-y-4">
            {[1, 2, 3, 4, 5].map((num) => (
              <Card key={num}>
                <CardHeader>
                  <CardTitle className="text-lg font-semibold">
                    {t(`chiron.faq.q${num}.question`)}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground">
                    {t(`chiron.faq.q${num}.answer`)}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="px-6 py-16 bg-primary/5">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4">
            {t('chiron.cta.title')}
          </h2>
          <p className="text-lg text-muted-foreground mb-8 max-w-xl mx-auto">
            {t('chiron.cta.subtitle')}
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <Button size="lg" asChild>
              <Link to={REGISTRATION_PATH} className="gap-2">
                {t('chiron.cta.startNow')}
                <ArrowRight className="w-4 h-4" />
              </Link>
            </Button>
            <Button variant="outline" size="lg" asChild>
              <WhatsAppLink topic="question" className="gap-2"><WhatsAppIcon className="w-4 h-4 shrink-0" />{t('chiron.cta.contact')}</WhatsAppLink>
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="px-6 py-8 border-t border-border">
        <div className="max-w-4xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <img src={apexLogo} alt="APEX Tracker" className="h-6 w-6" />
            <span className="text-sm text-muted-foreground">
              © {new Date().getFullYear()} APEX Tracker BV
            </span>
          </div>
          <div className="flex flex-wrap justify-center gap-4 text-sm">
            <Link to="/algemene-voorwaarden" className="text-muted-foreground hover:text-primary">
              {t('footer.terms')}
            </Link>
            <Link to="/privacybeleid" className="text-muted-foreground hover:text-primary">
              {t('footer.privacy')}
            </Link>
            <Link to="/sla" className="text-muted-foreground hover:text-primary">
              {t('footer.sla')}
            </Link>
            <button onClick={scrollToTop} className="text-muted-foreground hover:text-primary">
              ↑ {t('chiron.backToTop')}
            </button>
          </div>
        </div>
        <div className="flex justify-center mt-4"><CookieSettingsButton /></div>
      </footer>
    </div>
  );
};

export default ChironWetgevingPage;
