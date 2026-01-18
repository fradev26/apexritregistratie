import { Shield, Lock, Award } from "lucide-react";
import { useTranslation } from "react-i18next";

const SocialProofSection = () => {
  const { t } = useTranslation();

  const stats = [
    { value: "100%", label: t('socialProof.stats.compliant') },
    { value: "0", label: t('socialProof.stats.manualEntry') },
    { value: "✓", label: t('socialProof.stats.offline') }
  ];

  const badges = [
    { icon: Shield, text: t('socialProof.badges.chironPartner') },
    { icon: Lock, text: t('socialProof.badges.gdpr') },
    { icon: Award, text: t('socialProof.badges.ssl') }
  ];

  return (
    <section className="px-6 py-24 bg-muted/30">
      <div className="max-w-6xl mx-auto">
        {/* Stats */}
        <div className="grid grid-cols-3 gap-8 mb-16">
          {stats.map((stat, index) => (
            <div key={index} className="text-center">
              <div className="text-4xl md:text-5xl font-bold text-primary mb-2">
                {stat.value}
              </div>
              <div className="text-muted-foreground font-medium">
                {stat.label}
              </div>
            </div>
          ))}
        </div>

        {/* Trust badges */}
        <div className="flex flex-wrap justify-center gap-6">
          {badges.map((badge, index) => (
            <div 
              key={index}
              className="flex items-center gap-2 px-4 py-2 bg-card rounded-full border border-border/50"
            >
              <badge.icon className="w-4 h-4 text-primary" />
              <span className="text-sm font-medium text-foreground">{badge.text}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default SocialProofSection;
