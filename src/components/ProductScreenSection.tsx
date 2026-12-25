import { useTranslation } from 'react-i18next';
import { ScreenShot } from '@/components/onboarding/ScreenShot';

interface ProductScreenSectionProps {
  src: string;
  alt: string;
  height?: number;
}

/** Echt dashboardscherm onder de hero van een productpagina. */
export function ProductScreenSection({ src, alt, height = 1000 }: ProductScreenSectionProps) {
  const { t } = useTranslation();
  return (
    <section className="px-5 pt-12 sm:px-8 md:pt-16">
      <figure className="mx-auto max-w-4xl">
        <ScreenShot src={src} alt={alt} width={1600} height={height} />
        <figcaption className="mt-3 text-sm text-muted-foreground">{t('home.hero.caption')}</figcaption>
      </figure>
    </section>
  );
}
