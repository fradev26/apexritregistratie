import { REGISTRATION_PATH } from '@/config/signupLinks';
import Footer from "@/components/onboarding/Footer";
import Navbar from "@/components/onboarding/Navbar";
import { WhatsAppLink } from "@/components/WhatsAppLink";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import { Link } from "react-router-dom";
import { PRICING_TIERS } from '@/config/pricing';
import { formatPrice } from '@/lib/signupPlan';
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
import { HowToSchema, BreadcrumbSchema } from "@/components/seo/JsonLd";

const ChironKoppelingPage = () => {
  const { t, i18n } = useTranslation();
  const currentLang = i18n.language?.split('-')[0] || 'nl';
  const baseUrl = 'https://apextracker.be';


  // Get meta content based on language
  const metaTitle = {
    nl: 'Chiron-koppeling voor taxi’s binnen 1 werkdag | APEX Tracker',
    en: 'Chiron connection for taxis within 1 business day | APEX Tracker',
    fr: 'Connexion Chiron pour taxis sous 1 jour ouvrable | APEX Tracker',
  }[currentLang] || 'Chiron-koppeling voor taxi’s | APEX Tracker';

  const metaDescription = {
    nl: 'Koppel uw taxibedrijf aan Chiron binnen 1 werkdag, zodra alle gegevens volledig zijn. €69,95 per maand voor 1 wagen, excl. btw.',
    en: 'Connect your taxi company to Chiron within 1 business day once all details are complete. €69.95 per month for 1 car, excl. VAT.',
    fr: 'Connectez votre entreprise de taxi à Chiron sous 1 jour ouvrable, dès que toutes les données sont complètes. 69,95 € par mois pour 1 voiture, hors TVA.',
  }[currentLang] || 'Koppel uw taxibedrijf aan Chiron.';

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
        totalTime="P1D"
        steps={howToSteps}
      />
      <BreadcrumbSchema
        items={[
          { name: 'Home', url: baseUrl },
          { name: t('chironConnect.hero.badge'), url: `${baseUrl}/chiron-koppeling` },
        ]}
      />

      {/* Header */}
      <Navbar />

      {/* Hero Section */}
      <section className="dark bg-background px-5 pb-16 pt-28 text-foreground sm:px-8 md:pb-24 md:pt-36">
        <div className="max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-primary/10 rounded-full mb-6">
            <Zap className="w-4 h-4 text-primary" />
            <span className="text-sm font-medium text-primary">
              {t('chironConnect.hero.badge')}
            </span>
          </div>
          <h1 className="mb-6 max-w-4xl text-balance text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl md:text-6xl">
            {t('chironConnect.hero.title')}
          </h1>
          <p className="text-lg md:text-xl text-muted-foreground mb-8 max-w-2xl">
            {t('chironConnect.hero.subtitle')}
          </p>
          <div className="flex flex-wrap  gap-4">
            <Button size="xl" asChild>
              <Link to={REGISTRATION_PATH} className="gap-2">
                {t('chironConnect.cta.startNow')}
                <ArrowRight className="w-4 h-4" />
              </Link>
            </Button>
            <Button variant="outline" size="xl" className="bg-transparent" asChild>
              <Link to="/chiron-wetgeving" className="gap-2">
                {t('chironConnect.cta.learnMore')}
                <ExternalLink className="w-4 h-4" />
              </Link>
            </Button>
          </div>
          <p className="mt-6 text-lg font-semibold" data-testid="chiron-price">
            {t('chironConnect.price', { price: `€${formatPrice(PRICING_TIERS.starter.monthly, currentLang)}` })}{' '}
            <Link to="/#pricing" className="text-primary underline underline-offset-4">{t('chironConnect.allPrices')}</Link>
          </p>
          <p className="mt-3 max-w-2xl text-sm text-muted-foreground">* {t('activation.footnote')}</p>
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
              {t('chironConnect.steps.minutes')}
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
      <Footer />
    </div>
  );
};

export default ChironKoppelingPage;
