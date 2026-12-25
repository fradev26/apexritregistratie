import { ExternalLink } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import ridesScreen from '@/assets/manager-rides-screen.webp';
import { CheckList } from './CheckList';
import { ScreenShot } from './ScreenShot';
import { SectionHeading } from './SectionHeading';

const SOURCES = [
  { key: 'sourceChiron', href: 'https://www.vlaanderen.be/taxi/rittendatabank-chiron' },
  { key: 'sourceDecree', href: 'https://codex.vlaanderen.be/PrintDocument.ashx?id=1031682' },
] as const;

const InspectionSection = () => {
  const { t } = useTranslation();

  return (
    <section className="dark bg-background px-5 py-16 text-foreground sm:px-8 md:py-24">
      <div className="mx-auto max-w-7xl">
        <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-14">
          <div>
            <SectionHeading title={t('home.inspection.title')} subtitle={t('home.inspection.subtitle')} />
            <CheckList items={t('home.inspection.items', { returnObjects: true }) as string[]} className="mt-8" />
          </div>
          <ScreenShot src={ridesScreen} alt={t('home.inspection.screenAlt')} width={1600} height={1000} />
        </div>

        <div className="mt-14 grid gap-6 border-t border-border pt-10 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] md:gap-14">
          <div>
            <h3 className="text-lg font-semibold">{t('home.inspection.lawTitle')}</h3>
            <p className="mt-2 max-w-2xl leading-relaxed text-muted-foreground">{t('home.inspection.lawText')}</p>
          </div>
          <div>
            <h3 className="text-lg font-semibold">{t('home.inspection.sources')}</h3>
            <ul className="mt-2 space-y-2">
              {SOURCES.map((source) => (
                <li key={source.key}>
                  <a
                    href={source.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-start gap-2 text-primary underline-offset-4 hover:underline"
                  >
                    {t(`home.inspection.${source.key}`)}
                    <ExternalLink className="mt-1 h-3.5 w-3.5 shrink-0" aria-hidden />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
};

export default InspectionSection;
