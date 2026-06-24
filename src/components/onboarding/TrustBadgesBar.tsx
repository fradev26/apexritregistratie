import { Shield, Lock, Server, CheckCircle, FileText, Receipt } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useBillingProvider } from "@/hooks/useBillingProvider";

const TrustBadgesBar = () => {
  const { t } = useTranslation();
  const { provider } = useBillingProvider();
  const peppolDesc =
    provider === 'billit'
      ? t('trustBadges.peppolDescBillit', 'Conform Belgische e-invoicing 2026 via Billit-Peppol')
      : t('trustBadges.peppolDescStripe', 'Conform Belgische e-invoicing 2026');

  const badges = [
    {
      icon: <span className="text-lg">🇧🇪</span>,
      text: t('trustBadges.belgian'),
      description: t('trustBadges.belgianDesc')
    },
    {
      icon: <CheckCircle className="w-4 h-4 text-primary" />,
      text: t('trustBadges.chiron'),
      description: t('trustBadges.chironDesc')
    },
    {
      icon: <Receipt className="w-4 h-4 text-primary" />,
      text: t('trustBadges.peppol'),
      description: peppolDesc
    },
    {
      icon: <FileText className="w-4 h-4 text-primary" />,
      text: t('trustBadges.audit'),
      description: t('trustBadges.auditDesc')
    },
    {
      icon: <Shield className="w-4 h-4 text-primary" />,
      text: t('trustBadges.gdpr'),
      description: t('trustBadges.gdprDesc')
    },
    {
      icon: <Lock className="w-4 h-4 text-primary" />,
      text: t('trustBadges.encryption'),
      description: t('trustBadges.encryptionDesc')
    },
    {
      icon: <Server className="w-4 h-4 text-primary" />,
      text: t('trustBadges.uptime'),
      description: t('trustBadges.uptimeDesc')
    },
  ];

  return (
    <section className="px-6 py-8 bg-card border-y border-border/50">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-wrap justify-center gap-4 md:gap-6">
          {badges.map((badge, index) => (
            <div 
              key={index}
              className="group flex items-center gap-2 px-4 py-2 bg-muted/50 rounded-lg border border-border/30 hover:border-primary/30 transition-colors cursor-default"
              title={badge.description}
            >
              {badge.icon}
              <span className="text-sm font-medium text-foreground">
                {badge.text}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default TrustBadgesBar;
