import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Car, LayoutDashboard, ArrowRight, Mail, Cookie, Phone, Building2, Shield, Clock } from "lucide-react";
import { showCookieConsentBanner } from "@/components/CookieConsentBanner";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { useTranslation } from "react-i18next";
import apexLogo from '@/assets/apex-logo.png';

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
              <Button size="lg" onClick={onScrollToForm} className="gap-2">
                {t('footer.registerNow')}
                <ArrowRight className="w-4 h-4" />
              </Button>
              <Button variant="outline" size="lg" className="gap-2" asChild>
                <Link to="/contact">
                  <Mail className="w-4 h-4" />
                  {t('footer.contactUs')}
                </Link>
              </Button>
            </div>
          </div>
        )}

        <div className="flex flex-col md:flex-row items-center justify-between gap-8">
          {/* Logo and tagline */}
          <div className="text-center md:text-left flex items-center gap-3">
            <img src={apexLogo} alt="APEX Tracker" className="h-10 w-10" />
            <div>
              <h4 className="text-2xl font-bold text-primary">APEX Tracker</h4>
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

        {/* Company Details - Credentials Bar */}
        <div className="mt-8 pt-8 border-t border-border/30">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-6">
            {/* Company Info with Flag */}
            <div className="flex items-center gap-4">
            {/* Belgian Flag */}
            <div className="w-10 h-10 rounded-lg bg-muted/50 flex items-center justify-center overflow-hidden flex-shrink-0">
              <div className="flex h-full w-full">
                <div className="w-1/3 h-full" style={{ backgroundColor: '#000' }}></div>
                <div className="w-1/3 h-full" style={{ backgroundColor: '#FDDA24' }}></div>
                <div className="w-1/3 h-full" style={{ backgroundColor: '#EF3340' }}></div>
              </div>
            </div>
              
              {/* Company Name & Credentials */}
              <div>
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-muted-foreground" />
                  <span className="font-semibold text-foreground">Frades BV</span>
                </div>
                <p className="text-sm text-muted-foreground">Gent, België</p>
                <p className="text-xs text-muted-foreground">
                  KBO: 1022.876.282 &nbsp; BTW: BE1022876282
                </p>
              </div>
            </div>

            {/* Contact Info */}
            <div className="flex flex-wrap items-center justify-center gap-4 text-sm text-muted-foreground">
              <a 
                href="mailto:info@apextracker.be" 
                className="flex items-center gap-1.5 hover:text-primary transition-colors"
              >
                <Mail className="w-4 h-4" />
                info@apextracker.be
              </a>
              <a 
                href="tel:+32495816006" 
                className="flex items-center gap-1.5 hover:text-primary transition-colors"
              >
                <Phone className="w-4 h-4" />
                +32 495 81 60 06
              </a>
            </div>

            {/* Trust Badges */}
            <div className="flex items-center gap-2">
              <Link 
                to="/sla"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border/50 bg-muted/30 text-xs font-medium text-muted-foreground hover:text-primary hover:border-primary/50 transition-colors"
              >
                <Clock className="w-3 h-3" />
                99,5% SLA
              </Link>
              <Link 
                to="/privacybeleid"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border/50 bg-muted/30 text-xs font-medium text-muted-foreground hover:text-primary hover:border-primary/50 transition-colors"
              >
                <Shield className="w-3 h-3" />
                GDPR
              </Link>
            </div>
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
              to="/chiron-wetgeving" 
              className="text-muted-foreground hover:text-primary transition-colors"
            >
              {t('footer.chiron')}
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
      </div>
    </footer>
  );
};

export default Footer;
