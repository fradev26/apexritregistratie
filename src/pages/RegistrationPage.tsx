import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CookieSettingsButton } from '@/components/CookieSettingsButton';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import RegistrationForm from '@/components/onboarding/RegistrationForm';
import { PageSEO } from '@/components/seo/PageSEO';
import { Button } from '@/components/ui/button';
import { WhatsAppIcon } from '@/components/WhatsAppIcon';
import { WhatsAppLink } from '@/components/WhatsAppLink';
import { COMPANY } from '@/config/company';
import { readSignupPlan, type SignupPlan } from '@/lib/signupPlan';
import apexLogo from '@/assets/apex-logo.png';

/** Korte registratiepagina: enkel plan, prijs, formulier en WhatsApp. Alle startknoppen leiden hierheen. */
const RegistrationPage = () => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const nextSteps = t('home.register.items', { returnObjects: true }) as string[];

  // Andere parameters (gclid, utm_*) blijven staan: daarmee wordt de herkomst gemeten.
  const selectPlan = ({ plan, billing }: SignupPlan) => {
    const next = new URLSearchParams(searchParams);
    next.set('plan', plan);
    next.set('billing', billing);
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="min-h-screen bg-background">
      <PageSEO
        title={`${t('home.register.title')} | APEX Tracker`}
        description={t('home.register.intro')}
        canonical="/registreren"
        type="website"
      />
      <header className="border-b border-border pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
          <Link to="/" className="flex items-center gap-2">
            <img src={apexLogo} alt="" className="h-8 w-8" />
            <span className="whitespace-nowrap text-lg font-bold">APEX Tracker</span>
          </Link>
          <div className="flex items-center gap-1">
            <LanguageSwitcher variant="ghost" />
            <Button variant="ghost" asChild>
              <Link to="/manager">{t('navbar.login')}</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-x-16 gap-y-6 px-5 py-8 sm:px-8 md:py-14 lg:grid-rows-[auto_1fr] lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="lg:pt-4">
          <h1 className="text-balance text-3xl font-bold leading-tight tracking-tight md:text-[2.5rem]">{t('home.register.title')}</h1>
          <p className="mt-3 text-muted-foreground md:text-lg">{t('home.register.intro')}</p>
        </div>

        <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <RegistrationForm
            selection={readSignupPlan(searchParams)}
            hasChosenPlan={searchParams.has('plan')}
            onSelectionChange={selectPlan}
          />
        </div>

        <div className="mt-4 lg:mt-0">
          <h2 className="font-semibold">{t('home.register.next')}</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-muted-foreground marker:font-semibold marker:text-primary">
            {nextSteps.map((step) => <li key={step} className="pl-1">{step}</li>)}
          </ol>
          <p className="mt-8 text-muted-foreground">{t('home.register.doubt')}</p>
          <Button variant="outline" size="lg" className="mt-3" asChild>
            <WhatsAppLink topic="question">
              <WhatsAppIcon className="h-5 w-5" />
              {t('footer.whatsappUs')}
            </WhatsAppLink>
          </Button>
        </div>
      </main>

      <footer className="border-t border-border px-5 pb-28 pt-8 text-sm text-muted-foreground sm:px-8 md:pb-10">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 md:flex-row md:items-center md:justify-between md:pr-20">
          <p>{COMPANY.legalName}, {COMPANY.streetAddress}, {COMPANY.postalCode} {COMPANY.addressLocality}. KBO {COMPANY.kbo}</p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link to="/algemene-voorwaarden" className="hover:text-foreground">{t('footer.terms')}</Link>
            <Link to="/privacybeleid" className="hover:text-foreground">{t('footer.privacy')}</Link>
            <CookieSettingsButton />
          </div>
        </div>
      </footer>
    </div>
  );
};

export default RegistrationPage;
