import { Button } from "@/components/ui/button";
import { Shield, ArrowRight, Zap, Users, LayoutDashboard, Car } from "lucide-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import apexLogo from '@/assets/apex-logo.png';
import ProductHeroVisual from "./ProductHeroVisual";

interface HeroSectionProps {
  onScrollToForm: () => void;
}

const HeroSection = ({ onScrollToForm }: HeroSectionProps) => {
  const { t } = useTranslation();

  const trustIndicators = [
    { icon: Shield, text: t('trustIndicators.compliant') },
    { icon: Zap, text: t('trustIndicators.noTechKnowledge') },
    { icon: Users, text: t('trustIndicators.personalSupport') }
  ];

  return (
    <section className="relative min-h-screen flex flex-col items-center justify-center px-6 py-24 pt-safe overflow-hidden">
      {/* Top navigation buttons - with safe area padding for iOS */}
      <div className="absolute top-4 mt-safe left-4 right-4 flex justify-between z-20">
        <Button size="sm" className="gap-1.5 bg-primary hover:bg-primary/90 text-primary-foreground shadow-md" asChild>
          <Link to="/manager">
            <LayoutDashboard className="w-4 h-4" />
            Manager
          </Link>
        </Button>
        <Button size="sm" className="gap-1.5 bg-primary hover:bg-primary/90 text-primary-foreground shadow-md" asChild>
          <Link to="/driver">
            <Car className="w-4 h-4" />
            Driver
          </Link>
        </Button>
      </div>

      {/* Background gradient */}
      <div className="absolute inset-0 hero-gradient" />
      
      <div className="relative z-10 max-w-4xl mx-auto text-center space-y-8 mt-16">
        {/* Logo with branding */}
        <div className="flex items-center justify-center gap-4">
          <img src={apexLogo} alt="APEX Tracker" className="w-16 h-16" />
          <div className="text-left">
            <h2 className="text-3xl font-bold text-primary">APEX Tracker</h2>
            <p className="text-muted-foreground">{t('hero.tagline')}</p>
          </div>
        </div>
        

        {/* Headline */}
        <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-foreground leading-tight">
          {t('hero.headline1')}{" "}
          <span className="text-primary">{t('hero.headline2')}</span>
          <br />
          <span className="text-muted-foreground">{t('hero.headline3')}</span>
        </h1>

        {/* Subtext */}
        <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed">
          {t('hero.subtext')}
        </p>

        {/* CTA Buttons */}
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
            className="text-lg px-8 py-6"
            onClick={() => {
              document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' });
            }}
          >
            {t('hero.ctaSecondary')}
          </Button>
        </div>

        {/* Trust indicators */}
        <div className="flex flex-wrap justify-center gap-6 pt-8">
          {trustIndicators.map((indicator, index) => (
            <div key={index} className="flex items-center gap-2 text-sm text-muted-foreground">
              <indicator.icon className="w-4 h-4 text-primary" />
              <span>{indicator.text}</span>
            </div>
          ))}
        </div>

        {/* Product Visual - Laptop Mockup */}
        <ProductHeroVisual />

        {/* Pricing teaser */}
        <div className="mt-8 text-center">
          <p className="text-muted-foreground text-sm">
            {t('hero.pricingTeaser')} <span className="text-primary font-bold text-lg">€39,95</span>{t('hero.perVehicleMonth')}
          </p>
          <p className="text-primary text-sm font-medium mt-1">
            {t('hero.pricingTeaserSuffix')}
          </p>
          <button
            onClick={() => document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' })}
            className="text-primary text-sm underline underline-offset-4 hover:text-primary/80 transition-colors mt-2"
          >
            {t('hero.viewAllPrices')}
          </button>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
