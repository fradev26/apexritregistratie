import { REGISTRATION_PATH } from '@/config/signupLinks';
import { WhatsAppLink } from "@/components/WhatsAppLink";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";
import { useTranslation } from "react-i18next";

interface ArticleCTAProps {
  variant?: "default" | "minimal" | "banner";
}

const ArticleCTA = ({ variant = "default" }: ArticleCTAProps) => {
  const { t } = useTranslation();

  if (variant === "minimal") {
    return (
      <div className="my-8 p-4 bg-primary/5 rounded-lg border border-primary/20">
        <p className="text-sm text-muted-foreground mb-3">
          {t('blog.cta.miniText', 'Wilt u meer weten over automatische Chiron-registratie?')}
        </p>
        <Link to={REGISTRATION_PATH} className="text-primary hover:underline font-medium text-sm flex items-center gap-1">
          {t('blog.cta.startFree', 'Start nu')}
          <ArrowRight className="w-3 h-3" />
        </Link>
      </div>
    );
  }

  if (variant === "banner") {
    return (
      <div className="my-12 p-8 bg-gradient-to-r from-primary/10 via-primary/5 to-transparent rounded-xl border border-primary/20">
        <div className="max-w-2xl">
          <h3 className="text-xl font-bold text-foreground mb-2">
            {t('blog.cta.title', 'Klaar om te starten met automatische Chiron registratie?')}
          </h3>
          <p className="text-muted-foreground mb-4">
            {t('blog.cta.subtitle', 'Uw abonnement start meteen: u registreert uw betaalmethode (SEPA of kaart) en de eerste periode wordt bij de start afgeschreven. Opzegbaar op elk moment; de opzegging gaat in op het einde van de betaalde periode.')}
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild>
              <Link to={REGISTRATION_PATH} className="gap-2">
                {t('blog.cta.startFree', 'Start nu')}
                <ArrowRight className="w-4 h-4" />
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <WhatsAppLink topic="question" className="gap-2">
                <WhatsAppIcon className="w-4 h-4" />
                {t('blog.cta.whatsapp', 'WhatsApp ons')}
              </WhatsAppLink>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Default variant
  return (
    <div className="my-8 p-6 bg-muted/50 rounded-lg border border-border">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h4 className="font-semibold text-foreground mb-1">
            {t('blog.cta.boxTitle', 'Automatische Chiron-registratie nodig?')}
          </h4>
          <p className="text-sm text-muted-foreground">
            {t('blog.cta.boxSubtitle', 'APEX Tracker automatiseert uw wettelijke ritregistratie volledig.')}
          </p>
        </div>
        <Button asChild size="sm">
          <Link to={REGISTRATION_PATH} className="gap-2 whitespace-nowrap">
            {t('blog.cta.learnMore', 'Meer informatie')}
            <ArrowRight className="w-4 h-4" />
          </Link>
        </Button>
      </div>
    </div>
  );
};

export default ArticleCTA;
