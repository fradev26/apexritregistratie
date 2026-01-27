import { Button } from "@/components/ui/button";
import { AlertTriangle, ArrowRight, Phone, Building2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useIsMobile } from "@/hooks/use-mobile";
import apexLogo from '@/assets/apex-logo.png';
import { Badge } from "@/components/ui/badge";

interface HeroSectionProps {
  onScrollToForm: () => void;
}

const HeroSection = ({ onScrollToForm }: HeroSectionProps) => {
  const { t } = useTranslation();
  const isMobile = useIsMobile();

  return (
    <section className="relative min-h-[85vh] md:min-h-[80vh] flex flex-col items-center justify-center px-4 sm:px-6 py-20 pt-24">
      {/* Subtle background */}
      <div className="absolute inset-0 bg-gradient-to-b from-muted/20 to-transparent" />
      
      <div className="relative z-10 max-w-3xl mx-auto text-center space-y-6 md:space-y-8">
        {/* Target Audience Badge - NEW */}
        <Badge variant="outline" className="gap-2 px-4 py-2 text-sm border-primary/30 bg-primary/5">
          <Building2 className="w-4 h-4 text-primary" />
          {t('hero.targetAudience', 'Voor zaakvoerders, planners en fleet managers')}
        </Badge>

        {/* Logo with branding - compact on mobile */}
        <div className="flex items-center justify-center gap-2 md:gap-3">
          <img src={apexLogo} alt="APEX Tracker" className="w-10 h-10 md:w-14 md:h-14" />
          <div className="text-left">
            <h2 className="text-xl md:text-2xl font-bold text-foreground">APEX Tracker</h2>
            <p className="text-xs md:text-sm text-muted-foreground">{t('hero.tagline')}</p>
          </div>
        </div>

        {/* Main headline - Updated copy */}
        <div className="space-y-3 md:space-y-4">
          <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold text-foreground leading-tight">
            {t('hero.headline1', 'Ritregistratie is verplicht.')}{" "}
            <span className="text-primary">{t('hero.headline2', 'Inspectie-boetes zijn vermijdbaar.')}</span>
          </h1>
          {/* Subtext - visible on all devices now */}
          <p className="text-sm sm:text-base md:text-lg lg:text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            {t('hero.subtext', 'APEX Tracker automatiseert uw wettelijke Chiron-registratie. Geen handwerk, geen fouten, geen stress bij controles.')}
          </p>
        </div>

        {/* Legal risk warning - always visible, critical info */}
        <div className="flex items-start sm:items-center justify-center gap-3 py-3 md:py-4 px-4 md:px-6 bg-amber-500/10 border border-amber-500/30 rounded-lg max-w-xl mx-auto">
          <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5 sm:mt-0" />
          <p className="text-sm text-foreground text-left sm:text-center">
            <span className="font-semibold">{t('hero.warning.prefix')}</span>{' '}
            {t('hero.warning.content')}
          </p>
        </div>

        {/* Primary CTA - Updated text */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 md:gap-4 pt-2 md:pt-4">
          <Button 
            size="lg" 
            onClick={onScrollToForm}
            className="w-full sm:w-auto text-base md:text-lg px-6 md:px-8 py-5 md:py-6 gap-2"
          >
            {t('hero.ctaPrimary', 'Maak uw registratie inspectie-proof')}
            <ArrowRight className="w-5 h-5" />
          </Button>
          {/* Secondary CTA - visible on sm+ */}
          <Button 
            variant="outline" 
            size="lg"
            className="hidden sm:flex text-base md:text-lg px-6 md:px-8 py-5 md:py-6 gap-2"
            asChild
          >
            <a href="tel:+32495816006">
              <Phone className="w-4 h-4" />
              {t('hero.ctaSecondary', '+32 495 81 60 06')}
            </a>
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
