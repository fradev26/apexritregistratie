import { useTranslation } from 'react-i18next';
import dispatchScreen from '@/assets/manager-dispatch-screen.webp';
import { ScreenShot } from './ScreenShot';
import { SectionHeading } from './SectionHeading';

const ManagerWorkflowSection = () => {
  const { t } = useTranslation();
  const items = t('home.manager.items', { returnObjects: true }) as Array<{ title: string; text: string }>;

  return (
    <section className="bg-muted px-5 py-16 sm:px-8 md:py-24">
      <div className="mx-auto max-w-7xl">
        <SectionHeading title={t('home.manager.title')} subtitle={t('home.manager.subtitle')} />
        <ScreenShot
          src={dispatchScreen}
          alt={t('home.manager.screenAlt')}
          width={1600}
          height={1000}
          className="mt-10 md:mt-12"
        />
        <div className="mt-10 grid gap-8 md:grid-cols-3 md:gap-10">
          {items.map((item) => (
            <div key={item.title}>
              <h3 className="text-lg font-semibold">{item.title}</h3>
              <p className="mt-2 leading-relaxed text-muted-foreground">{item.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default ManagerWorkflowSection;
