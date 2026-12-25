import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { WhatsAppIcon } from '@/components/WhatsAppIcon';
import { WhatsAppLink } from '@/components/WhatsAppLink';
import dashboardScreen from '@/assets/manager-overview-screen.webp';
import driverScreen from '@/assets/driver-app-screen.webp';
import { ScreenShot } from './ScreenShot';

interface HeroSectionProps {
  onRegister: () => void;
}

const HeroSection = ({ onRegister }: HeroSectionProps) => {
  const { t } = useTranslation();

  return (
    <section className="dark overflow-hidden bg-background text-foreground">
      <div className="mx-auto grid max-w-[84rem] items-center gap-12 px-5 pb-16 pt-28 sm:px-8 md:pb-24 md:pt-36 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-14">
        <div>
          <h1 className="text-balance text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl xl:text-6xl">
            {t('home.hero.title')}
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">{t('home.hero.subtitle')}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Button size="xl" onClick={() => onRegister()}>
              {t('hero.ctaPrimary')}
              <ArrowRight aria-hidden />
            </Button>
            <Button size="xl" variant="outline" className="bg-transparent" asChild>
              <WhatsAppLink topic="question">
                <WhatsAppIcon className="h-5 w-5" />
                {t('home.hero.whatsapp')}
              </WhatsAppLink>
            </Button>
          </div>
          <p className="mt-5 max-w-md text-sm leading-relaxed text-muted-foreground">{t('home.hero.note')}</p>
        </div>

        <figure>
          <div className="relative pb-10 pr-6 sm:pr-10">
            <ScreenShot src={dashboardScreen} alt={t('home.hero.dashboardAlt')} width={1600} height={900} priority />
            <ScreenShot
              src={driverScreen}
              alt={t('home.hero.driverAlt')}
              width={780}
              height={1688}
              priority
              className="absolute bottom-0 right-0 w-[24%] rounded-[1.1rem] border-2 shadow-2xl"
            />
          </div>
          <figcaption className="mt-4 text-sm text-muted-foreground">{t('home.hero.caption')}</figcaption>
        </figure>
      </div>
    </section>
  );
};

export default HeroSection;
