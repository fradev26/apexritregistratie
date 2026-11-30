import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useIsMobile } from "@/hooks/use-mobile";
import apexLogo from '@/assets/apex-logo.png';

interface HeroSectionProps {
  onScrollToForm: () => void;
}

const HeroSection = ({ onScrollToForm }: HeroSectionProps) => {
  const { t } = useTranslation();
  const isMobile = useIsMobile();

  return (
    <section className="relative min-h-[85vh] md:min-h-[80vh] flex flex-col items-center justify-center px-4 sm:px-6 py-20 pt-20">
      {/* Subtle background */}
      <div className="absolute inset-0 bg-gradient-to-b from-muted/20 to-transparent" />
      
      <div className="relative z-10 max-w-3xl mx-auto text-center space-y-6 md:space-y-8">
        {/* Logo with branding - always horizontal */}
        <div className="flex items-center justify-center gap-2 md:gap-3">
          <img src={apexLogo} alt="APEX Tracker" className="w-10 h-10 md:w-14 md:h-14 shrink-0" />
          <div className="text-left">
            <h2 className="text-xl md:text-2xl font-bold text-foreground whitespace-nowrap">APEX Tracker</h2>
            <p className="text-xs md:text-sm text-muted-foreground">{t('hero.tagline')}</p>
          </div>
        </div>

        {/* Main headline */}
        <div className="space-y-3 md:space-y-4">
          <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold text-foreground leading-tight">
            {t('hero.seoHeadline')}{" "}
            <span className="text-primary">{t('hero.seoHeadlineSub')}</span>
          </h1>
          <p className="text-sm sm:text-base md:text-lg lg:text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            {t('hero.seoSubtext')}
          </p>
        </div>

        {/* Benefit bullets */}
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 md:gap-3 max-w-2xl mx-auto text-left pt-2">
          {(['chiron', 'peppol', 'offline', 'audit', 'activation'] as const).map((key) => (
            <li key={key} className="flex items-start gap-2 text-sm md:text-base text-muted-foreground">
              <span className="text-primary mt-0.5">✓</span>
              <span>{t(`hero.benefitBullets.${key}`)}</span>
            </li>
          ))}
        </ul>

        <p className="text-xs text-muted-foreground max-w-2xl mx-auto">* {t('activation.footnote')} <a href="/algemene-voorwaarden" className="underline">{t('registration.labels.termsLink')}</a></p>

        {/* Primary CTA */}
        <div className="flex justify-center pt-2 md:pt-4">
          <Button
            size="lg"
            onClick={() => onScrollToForm()}
            className="w-full sm:w-auto text-base md:text-lg px-6 md:px-8 py-5 md:py-6 gap-2"
          >
            {t('hero.ctaPrimary')}
            <ArrowRight className="w-5 h-5" />
          </Button>
        </div>

        {/* Company credentials - hidden on mobile */}
        <div className="hidden sm:block pt-6 md:pt-8 border-t border-border/30 max-w-md mx-auto">
          <p className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground">Frades BV</span>
            <span className="mx-2">•</span>
            Gent, België
            <span className="mx-2">•</span>
            KBO 1022.876.282
          </p>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
