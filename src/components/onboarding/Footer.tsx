import { WhatsAppLink } from "@/components/WhatsAppLink";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Car, LayoutDashboard, ArrowRight, Cookie } from "lucide-react";
import { showCookieConsentBanner } from "@/components/CookieConsentBanner";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { useTranslation } from "react-i18next";
import apexLogo from '@/assets/apex-logo.png';
import fradesLogo from '@/assets/frades-digital-logo.png';

interface FooterProps {
  onScrollToForm?: () => void;
}

const Footer = ({ onScrollToForm }: FooterProps) => {
  const { t } = useTranslation();

  return (
    <footer className="px-6 py-12 border-t border-border/50">
      <div className="max-w-6xl mx-auto">
        {/* Final CTA */}
        {onScrollToForm && (
          <div className="text-center py-8 mb-8 border-b border-border/30">
            <h3 className="text-2xl font-bold text-foreground mb-4">
              {t('footer.ctaTitle')}
            </h3>
            <div className="flex flex-wrap justify-center gap-4">
              <Button size="lg" onClick={() => onScrollToForm()} className="gap-2">
                {t('footer.registerNow')}
                <ArrowRight className="w-4 h-4" />
              </Button>
              <Button variant="outline" size="lg" className="gap-2" asChild>
                <WhatsAppLink topic="question">
                  <WhatsAppIcon className="w-4 h-4" />
                  {t('footer.whatsappUs')}
                </WhatsAppLink>
              </Button>
            </div>
          </div>
        )}

        <div className="flex flex-col md:flex-row items-center justify-between gap-8">
          {/* Logo and tagline */}
          <div className="text-center md:text-left flex items-center gap-3">
            <img src={apexLogo} alt="APEX Tracker" className="h-10 w-10" />
            <div>
              <h4 className="text-2xl font-bold text-primary whitespace-nowrap">APEX Tracker</h4>
              <p className="text-muted-foreground text-sm">
                {t('hero.tagline')}
              </p>
            </div>
          </div>

          {/* Quick links */}
          <div className="flex flex-wrap items-center justify-center gap-4">
            <LanguageSwitcher variant="outline" showLabel />
            <Button 
              variant="ghost" 
              size="sm"
              className="gap-1.5"
              asChild
            >
              <Link to="/manager">
                <LayoutDashboard className="w-4 h-4" />
                Manager
              </Link>
            </Button>
            <Button 
              variant="ghost" 
              size="sm"
              className="gap-1.5"
              asChild
            >
              <Link to="/driver">
                <Car className="w-4 h-4" />
                Driver
              </Link>
            </Button>
          </div>
        </div>

        {/* Company Details */}
        <div className="mt-8 pt-8 border-t border-border/30">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="text-center md:text-left">
              <p className="text-sm text-muted-foreground">
                <span className="font-medium text-foreground">Frades BV</span>
                <span className="mx-2">•</span>
                Gent, België
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                KBO: 1022.876.282 • BTW: BE1022876282
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-lg">🇧🇪</span>
              <span className="text-sm font-medium text-muted-foreground">
                {t('footer.belgianCompany')}
              </span>
            </div>
          </div>
        </div>

        {/* Product Links */}
        <div className="mt-6 pt-6 border-t border-border/30">
          <h4 className="text-sm font-semibold text-foreground mb-3">
            Oplossingen
          </h4>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-sm">
            <Link to="/taxi-software" className="text-muted-foreground hover:text-primary transition-colors">
              Taxi Software
            </Link>
            <Link to="/rittenregistratie" className="text-muted-foreground hover:text-primary transition-colors">
              Rittenregistratie
            </Link>
            <Link to="/fleet-management" className="text-muted-foreground hover:text-primary transition-colors">
              Fleet Management
            </Link>
            <Link to="/voertuigbeheer" className="text-muted-foreground hover:text-primary transition-colors">
              Voertuigbeheer
            </Link>
            <Link to="/dashboard" className="text-muted-foreground hover:text-primary transition-colors">
              Dashboard
            </Link>
            <Link to="/gps-tracking" className="text-muted-foreground hover:text-primary transition-colors">
              GPS Tracking
            </Link>
            <Link to="/api-integratie" className="text-muted-foreground hover:text-primary transition-colors">
              API Integratie
            </Link>
            <Link to="/taxibedrijven" className="text-muted-foreground hover:text-primary transition-colors">
              Voor Taxibedrijven
            </Link>
          </div>
        </div>

        {/* Bronnen Section */}
        <div className="mt-6 pt-6 border-t border-border/30">
          <h4 className="text-sm font-semibold text-foreground mb-3">
            {t('footer.knowledgeBase', 'Bronnen')}
          </h4>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-sm">
            <Link 
              to="/blog/chiron-wetgeving-belgie-2024" 
              className="text-muted-foreground hover:text-primary transition-colors"
            >
              {t('footer.blogLinks.legislation', 'Chiron Wetgeving')}
            </Link>
            <Link 
              to="/blog/automatische-ritregistratie-voordelen" 
              className="text-muted-foreground hover:text-primary transition-colors"
            >
              {t('footer.blogLinks.automation', 'Automatische Registratie')}
            </Link>
            <Link 
              to="/blog/chiron-boetes-vermijden" 
              className="text-muted-foreground hover:text-primary transition-colors"
            >
              {t('footer.blogLinks.fines', 'Boetes Vermijden')}
            </Link>
            <Link 
              to="/blog/taxi-compliance-vlaanderen" 
              className="text-muted-foreground hover:text-primary transition-colors"
            >
              {t('footer.blogLinks.compliance', 'Compliance Vlaanderen')}
            </Link>
            <Link 
              to="/blog/ritregistratie-verplicht-belgie" 
              className="text-muted-foreground hover:text-primary transition-colors"
            >
              Ritregistratie Verplicht
            </Link>
            <Link 
              to="/blog/exploitatievergunning-uitleg" 
              className="text-muted-foreground hover:text-primary transition-colors"
            >
              Exploitatievergunning
            </Link>
            <Link to="/taxibedrijf-starten" className="text-muted-foreground hover:text-primary transition-colors">
              Taxibedrijf starten
            </Link>
            <Link 
              to="/blog/taxi-boetes-belgie" 
              className="text-muted-foreground hover:text-primary transition-colors"
            >
              Taxi Boetes België
            </Link>
            <Link 
              to="/blog" 
              className="text-primary font-medium hover:underline transition-colors"
            >
              {t('footer.blogLinks.viewAll', 'Alle artikelen →')}
            </Link>
          </div>
        </div>

        {/* Copyright and Legal Links */}
        <div className="mt-6 pt-6 border-t border-border/30 text-center space-y-4">
          <div className="flex flex-wrap justify-center gap-4 text-sm">
            <Link 
              to="/contact" 
              className="text-muted-foreground hover:text-primary transition-colors"
            >
              {t('footer.contact')}
            </Link>
            <Link 
              to="/algemene-voorwaarden" 
              className="text-muted-foreground hover:text-primary transition-colors"
            >
              {t('footer.terms')}
            </Link>
            <Link 
              to="/privacybeleid" 
              className="text-muted-foreground hover:text-primary transition-colors"
            >
              {t('footer.privacy')}
            </Link>
            <Link 
              to="/cookiebeleid" 
              className="text-muted-foreground hover:text-primary transition-colors"
            >
              {t('footer.cookies')}
            </Link>
            <Link 
              to="/sla" 
              className="text-muted-foreground hover:text-primary transition-colors"
            >
              {t('footer.sla')}
            </Link>
            <Link 
              to="/verwerkersovereenkomst" 
              className="text-muted-foreground hover:text-primary transition-colors"
            >
              {t('footer.dpa')}
            </Link>
            <Link 
              to="/status" 
              className="text-muted-foreground hover:text-primary transition-colors"
            >
              {t('footer.status')}
            </Link>
            <Link 
              to="/blog" 
              className="text-muted-foreground hover:text-primary transition-colors"
            >
              {t('navbar.knowledgeBase', 'Bronnen')}
            </Link>
            <button
              onClick={showCookieConsentBanner}
              className="text-muted-foreground hover:text-primary transition-colors inline-flex items-center gap-1"
            >
              <Cookie className="w-3 h-3" />
              {t('footer.cookiePrefs')}
            </button>
          </div>
          <p className="text-sm text-muted-foreground">
            © {new Date().getFullYear()} APEX Tracker. {t('footer.copyright')}
          </p>
        </div>

        {/* Frades Digital Credit */}
        <div className="mt-6 pt-6 border-t border-border/30 text-center">
          <a 
            href="https://digital.frades.be" 
            target="_blank" 
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary transition-colors"
          >
            <span>Made with ❤️ by</span>
            <img src={fradesLogo} alt="Frades Digital" className="h-4 brightness-0 invert" />
          </a>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
