import { MapPin, Building2, Shield, Phone, Mail } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

const CompanyInfoSection = () => {
  const { t } = useTranslation();

  return (
    <section className="px-6 py-12 bg-muted/30 border-b border-border/50">
      <div className="max-w-4xl mx-auto">
        <div className="flex flex-col md:flex-row items-center justify-between gap-8">
          {/* Company Identity */}
          <div className="flex items-start gap-4">
            {/* Belgian Flag Icon */}
            <div className="flex-shrink-0 w-12 h-12 rounded-lg bg-card border border-border/50 flex items-center justify-center">
              <span className="text-2xl">🇧🇪</span>
            </div>
            <div>
              <h3 className="font-semibold text-foreground flex items-center gap-2">
                <Building2 className="w-4 h-4 text-primary" />
                {t('companyInfo.name')}
              </h3>
              <p className="text-sm text-muted-foreground mt-1">
                {t('companyInfo.address')}
              </p>
              <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs text-muted-foreground">
                <span>{t('companyInfo.kbo')}: 1022.876.282</span>
                <span>{t('companyInfo.btw')}: BE1022876282</span>
              </div>
            </div>
          </div>

          {/* Contact Info */}
          <div className="flex flex-col sm:flex-row gap-4 text-sm">
            <a 
              href="mailto:info@apextracker.be" 
              className="flex items-center gap-2 text-muted-foreground hover:text-primary transition-colors"
            >
              <Mail className="w-4 h-4" />
              info@apextracker.be
            </a>
            <a 
              href="https://wa.me/32495816007" 
              className="flex items-center gap-2 text-muted-foreground hover:text-primary transition-colors"
            >
              <Phone className="w-4 h-4" />
              0495 81 60 07
            </a>
          </div>

          {/* Legal Links */}
          <div className="flex flex-wrap gap-3 text-xs">
            <Link 
              to="/sla" 
              className="flex items-center gap-1 px-3 py-1.5 bg-card rounded-full border border-border/50 text-muted-foreground hover:text-primary hover:border-primary/50 transition-colors"
            >
              <Shield className="w-3 h-3" />
              {t('companyInfo.sla')}
            </Link>
            <Link 
              to="/verwerkersovereenkomst" 
              className="flex items-center gap-1 px-3 py-1.5 bg-card rounded-full border border-border/50 text-muted-foreground hover:text-primary hover:border-primary/50 transition-colors"
            >
              <Shield className="w-3 h-3" />
              {t('companyInfo.dpa')}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};

export default CompanyInfoSection;
