import { useTranslation } from 'react-i18next';
import driverScreen from '@/assets/driver-app-screen.webp';
import { CheckList } from './CheckList';
import { ScreenShot } from './ScreenShot';
import { SectionHeading } from './SectionHeading';

const DriverAppSection = () => {
  const { t } = useTranslation();

  return (
    <section className="px-5 py-16 sm:px-8 md:py-24">
      <div className="mx-auto grid max-w-5xl items-center gap-12 md:grid-cols-[minmax(0,1fr)_300px] md:gap-20">
        <div>
          <SectionHeading title={t('home.driver.title')} subtitle={t('home.driver.subtitle')} />
          <CheckList items={t('home.driver.items', { returnObjects: true }) as string[]} className="mt-8" />
        </div>
        <ScreenShot
          src={driverScreen}
          alt={t('home.hero.driverAlt')}
          width={780}
          height={1688}
          className="mx-auto max-w-[270px] rounded-[2rem] border-[6px] border-[#0F1512] md:max-w-none"
        />
      </div>
    </section>
  );
};

export default DriverAppSection;
