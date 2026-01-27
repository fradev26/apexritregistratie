import { Building2, Users, Car } from "lucide-react";
import { useTranslation } from "react-i18next";

const TargetAudienceBadge = () => {
  const { t } = useTranslation();

  const audiences = [
    { 
      icon: Building2, 
      title: t('targetAudience.owner', 'Zaakvoerders'),
      description: t('targetAudience.ownerDesc', 'die compliance willen zonder gedoe')
    },
    { 
      icon: Users, 
      title: t('targetAudience.planner', 'Planners'),
      description: t('targetAudience.plannerDesc', 'die overzicht nodig hebben')
    },
    { 
      icon: Car, 
      title: t('targetAudience.fleet', 'Fleet managers'),
      description: t('targetAudience.fleetDesc', 'die controle willen')
    },
  ];

  return (
    <section className="px-4 sm:px-6 py-8 md:py-12">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-6">
          <p className="text-sm text-muted-foreground uppercase tracking-wider font-medium">
            {t('targetAudience.label', 'APEX Tracker is gebouwd voor')}
          </p>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
          {audiences.map((audience, index) => (
            <div 
              key={index}
              className="flex flex-col items-center text-center p-4 md:p-6 bg-card rounded-xl border border-border/50"
            >
              <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mb-3">
                <audience.icon className="w-6 h-6 text-primary" />
              </div>
              <h3 className="font-semibold text-foreground mb-1">{audience.title}</h3>
              <p className="text-sm text-muted-foreground">{audience.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default TargetAudienceBadge;
