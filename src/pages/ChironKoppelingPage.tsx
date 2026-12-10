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
  Zap, 
  Shield, 
  Clock, 
  CheckCircle, 
  Smartphone,
  ExternalLink,
  Settings,
  RefreshCw,
  AlertTriangle,
  Timer
} from "lucide-react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { HowToSchema, BreadcrumbSchema } from "@/components/seo/JsonLd";
import apexLogo from '@/assets/apex-logo.png';

const ChironKoppelingPage = () => {
  const { t, i18n } = useTranslation();
  const currentLang = i18n.language?.split('-')[0] || 'nl';
  const baseUrl = 'https://apextracker.be';

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Get meta content based on language
  const metaTitle = {
    nl: 'Chiron Koppeling in 5 Minuten | Automatische API Integratie | APEX Tracker',
    en: 'Chiron Connection in 5 Minutes | Automatic API Integration | APEX Tracker',
    fr: 'Connexion Chiron en 5 Minutes | Intégration API Automatique | APEX Tracker',
  }[currentLang] || 'Chiron Koppeling in 5 Minuten | APEX Tracker';

  const metaDescription = {
    nl: 'Koppel uw taxibedrijf in 5 minuten aan Chiron. Automatische ritregistratie, geen technische kennis nodig. Opzegbaar op elk moment.',
    en: 'Connect your taxi company to Chiron in 5 minutes. Automatic trip registration, no technical knowledge required. Cancel anytime.',
    fr: 'Connectez votre entreprise de taxi à Chiron en 5 minutes. Enregistrement automatique des trajets, aucune connaissance technique requise. Résiliable à tout moment.',
  }[currentLang] || 'Koppel uw taxibedrijf in 5 minuten aan Chiron.';

  // HowTo steps for structured data
  const howToSteps = [
    {
      name: t('chironConnect.steps.step1.title'),
      text: t('chironConnect.steps.step1.desc'),
    },
    {
      name: t('chironConnect.steps.step2.title'),
      text: t('chironConnect.steps.step2.desc'),
    },
    {
      name: t('chironConnect.steps.step3.title'),
      text: t('chironConnect.steps.step3.desc'),
    },
    {
      name: t('chironConnect.steps.step4.title'),
      text: t('chironConnect.steps.step4.desc'),
    },
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* SEO Meta Tags */}
      <Helmet>
        <title>{metaTitle}</title>
        <meta name="description" content={metaDescription} />
        <meta name="robots" content="index, follow" />
        <link rel="canonical" href={`${baseUrl}/chiron-koppeling`} />
        <meta property="og:title" content={metaTitle} />
        <meta property="og:description" content={metaDescription} />
        <meta property="og:type" content="article" />
        <meta property="og:url" content={`${baseUrl}/chiron-koppeling`} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={metaTitle} />
        <meta name="twitter:description" content={metaDescription} />
        <meta name="keywords" content="chiron koppelen, chiron api, chiron verbinding taxi, chiron ritregistratie app, chiron software taxi, taxi chiron integratie, vlaamse taxi registratie" />
      </Helmet>

      {/* Structured Data */}
      <HowToSchema
        name={t('chironConnect.hero.title')}
        description={metaDescription}
        totalTime="PT5M"
        steps={howToSteps}
      />
      <BreadcrumbSchema
        items={[
          { name: 'Home', url: baseUrl },
          { name: t('chironConnect.hero.badge'), url: `${baseUrl}/chiron-koppeling` },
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
              <Link to={REGISTRATION_PATH}>{t('chironConnect.cta.register')}</Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="px-6 py-16 md:py-24 bg-gradient-to-b from-primary/5 to-background">
        <div className="max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-primary/10 rounded-full mb-6">
            <Zap className="w-4 h-4 text-primary" />
            <span className="text-sm font-medium text-primary">
              {t('chironConnect.hero.badge')}
            </span>
          </div>
          <h1 className="text-3xl md:text-5xl font-bold text-foreground mb-6">
            {t('chironConnect.hero.title')}
          </h1>
          <p className="text-lg md:text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
            {t('chironConnect.hero.subtitle')}
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <Button size="lg" asChild>
              <Link to={REGISTRATION_PATH} className="gap-2">
                {t('chironConnect.cta.startNow')}
                <ArrowRight className="w-4 h-4" />
              </Link>
            </Button>
            <Button variant="outline" size="lg" asChild>
              <Link to="/chiron-wetgeving" className="gap-2">
                {t('chironConnect.cta.learnMore')}
                <ExternalLink className="w-4 h-4" />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Problem Section - Why manual connection is difficult */}
      <section className="px-6 py-16 bg-destructive/5">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center">
              <AlertTriangle className="w-6 h-6 text-destructive" />
            </div>
            <h2 className="text-2xl md:text-3xl font-bold text-foreground">
              {t('chironConnect.problem.title')}
            </h2>
          </div>
          
          <div className="grid md:grid-cols-2 gap-6">
            {[
              { icon: Settings, title: t('chironConnect.problem.technical.title'), desc: t('chironConnect.problem.technical.desc') },
              { icon: Clock, title: t('chironConnect.problem.time.title'), desc: t('chironConnect.problem.time.desc') },
              { icon: RefreshCw, title: t('chironConnect.problem.maintenance.title'), desc: t('chironConnect.problem.maintenance.desc') },
              { icon: AlertTriangle, title: t('chironConnect.problem.errors.title'), desc: t('chironConnect.problem.errors.desc') },
            ].map((item, index) => (
              <Card key={index} className="border-destructive/20">
                <CardContent className="pt-6">
                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 rounded-full bg-destructive/10 flex items-center justify-center flex-shrink-0">
                      <item.icon className="w-5 h-5 text-destructive" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-foreground mb-1">{item.title}</h3>
                      <p className="text-sm text-muted-foreground">{item.desc}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Step-by-step Guide */}
      <section className="px-6 py-16">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
              <Timer className="w-6 h-6 text-primary" />
            </div>
            <h2 className="text-2xl md:text-3xl font-bold text-foreground">
              {t('chironConnect.steps.title')}
            </h2>
          </div>

          <div className="space-y-6">
            {[1, 2, 3, 4].map((step) => (
              <div key={step} className="flex gap-4">
                <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center flex-shrink-0 text-primary-foreground font-bold">
                  {step}
                </div>
                <Card className="flex-1">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-lg">
                      {t(`chironConnect.steps.step${step}.title`)}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-muted-foreground">
                      {t(`chironConnect.steps.step${step}.desc`)}
                    </p>
                    <p className="text-sm text-primary mt-2">
                      ⏱️ {t(`chironConnect.steps.step${step}.time`)}
                    </p>
                  </CardContent>
                </Card>
              </div>
            ))}
          </div>

          <div className="mt-8 p-6 bg-primary/10 rounded-xl text-center">
            <p className="text-lg font-semibold text-foreground">
              {t('chironConnect.steps.totalTime')}
            </p>
            <p className="text-3xl font-bold text-primary mt-2">
              &lt; 5 {t('chironConnect.steps.minutes')}
            </p>
          </div>
        </div>
      </section>

      {/* Benefits Section */}
      <section className="px-6 py-16 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
              <CheckCircle className="w-6 h-6 text-primary" />
            </div>
            <h2 className="text-2xl md:text-3xl font-bold text-foreground">
              {t('chironConnect.benefits.title')}
            </h2>
          </div>
          
          <div className="grid md:grid-cols-2 gap-6">
            {[
              { icon: Smartphone, title: t('chironConnect.benefits.app.title'), desc: t('chironConnect.benefits.app.desc') },
              { icon: Shield, title: t('chironConnect.benefits.security.title'), desc: t('chironConnect.benefits.security.desc') },
              { icon: RefreshCw, title: t('chironConnect.benefits.sync.title'), desc: t('chironConnect.benefits.sync.desc') },
              { icon: Zap, title: t('chironConnect.benefits.speed.title'), desc: t('chironConnect.benefits.speed.desc') },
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

      {/* Comparison Section */}
      <section className="px-6 py-16">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-8 text-center">
            {t('chironConnect.compare.title')}
          </h2>
          
          <div className="grid md:grid-cols-2 gap-6">
            {/* Manual Connection */}
            <Card className="border-destructive/30">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-destructive">
                  <AlertTriangle className="w-5 h-5" />
                  {t('chironConnect.compare.manual.title')}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="flex items-start gap-2 text-muted-foreground">
                    <span className="text-destructive">✗</span>
                    <span>{t(`chironConnect.compare.manual.item${i}`)}</span>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* APEX Tracker */}
            <Card className="border-primary/30 bg-primary/5">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-primary">
                  <CheckCircle className="w-5 h-5" />
                  {t('chironConnect.compare.apex.title')}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="flex items-start gap-2 text-foreground">
                    <span className="text-primary">✓</span>
                    <span>{t(`chironConnect.compare.apex.item${i}`)}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
          
          {/* Link to Digital vs Physical page */}
          <div className="mt-8 text-center">
            <Link 
              to="/chiron-digitaal-vs-fysiek" 
              className="inline-flex items-center gap-2 text-primary hover:underline font-medium"
            >
              {t('chironConnect.compare.digitalVsPhysicalLink')}
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="px-6 py-16 bg-primary/5">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4">
            {t('chironConnect.cta.title')}
          </h2>
          <p className="text-lg text-muted-foreground mb-8 max-w-xl mx-auto">
            {t('chironConnect.cta.subtitle')}
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <Button size="lg" asChild>
              <Link to={REGISTRATION_PATH} className="gap-2">
                {t('chironConnect.cta.startNow')}
                <ArrowRight className="w-4 h-4" />
              </Link>
            </Button>
            <Button variant="outline" size="lg" asChild>
              <WhatsAppLink topic="question" className="gap-2"><WhatsAppIcon className="w-4 h-4 shrink-0" />{t('chironConnect.cta.contact')}</WhatsAppLink>
            </Button>
          </div>
          <p className="text-sm text-muted-foreground mt-4">
            {t('chironConnect.cta.trial')}
          </p>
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
            <Link to="/chiron-wetgeving" className="text-muted-foreground hover:text-primary">
              {t('chiron.hero.badge')}
            </Link>
            <Link to="/algemene-voorwaarden" className="text-muted-foreground hover:text-primary">
              {t('footer.terms')}
            </Link>
            <Link to="/privacybeleid" className="text-muted-foreground hover:text-primary">
              {t('footer.privacy')}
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

export default ChironKoppelingPage;
