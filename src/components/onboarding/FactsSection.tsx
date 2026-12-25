import { useTranslation } from 'react-i18next';

const FactsSection = () => {
  const { t } = useTranslation();
  const facts = t('home.facts', { returnObjects: true }) as Array<{ title: string; text: string }>;

  return (
    <section className="border-b border-border">
      <dl className="mx-auto grid max-w-[84rem] gap-x-10 gap-y-6 px-5 py-10 sm:grid-cols-2 sm:px-8 md:py-12 lg:grid-cols-4">
        {facts.map((fact) => (
          <div key={fact.title}>
            <dt className="font-semibold">{fact.title}</dt>
            <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">{fact.text}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
};

export default FactsSection;
