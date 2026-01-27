import { Button } from "@/components/ui/button";
import { AlertTriangle, ArrowRight, Phone } from "lucide-react";
import { useTranslation } from "react-i18next";
import apexLogo from '@/assets/apex-logo.png';

interface HeroSectionProps {
  onScrollToForm: () => void;
}

const HeroSection = ({ onScrollToForm }: HeroSectionProps) => {
  const { t } = useTranslation();

  return (
    <section className="relative min-h-[85vh] flex flex-col items-center justify-center px-6 py-24 pt-24">
      {/* Subtle background - removed gradient animation */}
      <div className="absolute inset-0 bg-gradient-to-b from-muted/20 to-transparent" />
      
      <div className="relative z-10 max-w-3xl mx-auto text-center space-y-8">
        {/* Logo with branding */}
        <div className="flex items-center justify-center gap-3 mb-2">
          <img src={apexLogo} alt="APEX Tracker" className="w-14 h-14" />
          <div className="text-left">
            <h2 className="text-2xl font-bold text-foreground">APEX Tracker</h2>
            <p className="text-sm text-muted-foreground">{t('hero.tagline')}</p>
          </div>
        </div>

        {/* Main headline - Legal problem first */}
        <div className="space-y-4">
          <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold text-foreground leading-tight">
            {t('hero.headline1')}{" "}
            <span className="text-primary">{t('hero.headline2')}</span>
          </h1>
          <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            {t('hero.subtext')}
          </p>
        </div>

        {/* Legal risk warning */}
        <div className="flex items-center justify-center gap-3 py-4 px-6 bg-amber-500/10 border border-amber-500/30 rounded-lg max-w-xl mx-auto">
          <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0" />
          <p className="text-sm text-foreground">
            <span className="font-semibold">{t('hero.warning.prefix')}</span>{' '}
            {t('hero.warning.content')}
          </p>
        </div>

        {/* Single primary CTA */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
          <Button 
            size="lg" 
            onClick={onScrollToForm}
            className="text-lg px-8 py-6 gap-2"
          >
            {t('hero.ctaPrimary')}
            <ArrowRight className="w-5 h-5" />
          </Button>
          <Button 
            variant="outline" 
            size="lg"
            className="text-lg px-8 py-6 gap-2"
            asChild
          >
            <a href="tel:+32495816006">
              <Phone className="w-4 h-4" />
              {t('hero.ctaSecondary')}
            </a>
          </Button>
        </div>

        {/* Company credentials */}
        <div className="pt-8 border-t border-border/30 max-w-md mx-auto">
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
