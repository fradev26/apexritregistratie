import { useTranslation } from 'react-i18next';
import { SectionHeading } from './SectionHeading';

const StepsSection = () => {
  const { t } = useTranslation();
  const steps = t('home.steps.items', { returnObjects: true }) as Array<{ title: string; text: string }>;

  return (
    <section id="how-it-works" className="scroll-mt-20 px-5 py-16 sm:px-8 md:py-24">
      <div className="mx-auto max-w-7xl">
        <SectionHeading title={t('home.steps.title')} subtitle={t('home.steps.subtitle')} />
        <ol className="mt-10 grid gap-8 md:mt-14 md:grid-cols-3 md:gap-10">
          {steps.map((step, index) => (
            <li key={step.title} className="border-t-2 border-primary pt-5">
              <span className="text-3xl font-bold tabular-nums text-primary" aria-hidden>{index + 1}</span>
              <h3 className="mt-3 text-xl font-semibold">{step.title}</h3>
              <p className="mt-2 leading-relaxed text-muted-foreground">{step.text}</p>
            </li>
          ))}
        </ol>
        <p className="mt-10 max-w-3xl text-sm text-muted-foreground">
          * {t('activation.footnote')}
        </p>
      </div>
    </section>
  );
};

export default StepsSection;
