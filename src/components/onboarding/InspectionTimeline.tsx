import { FileSearch, AlertTriangle, Receipt, Ban } from "lucide-react";
import { useTranslation } from "react-i18next";

const InspectionTimeline = () => {
  const { t } = useTranslation();

  const steps = [
    {
      icon: FileSearch,
      step: "1",
      title: t('inspection.steps.request.title'),
      description: t('inspection.steps.request.description'),
    },
    {
      icon: AlertTriangle,
      step: "2",
      title: t('inspection.steps.missing.title'),
      description: t('inspection.steps.missing.description'),
    },
    {
      icon: Receipt,
      step: "3",
      title: t('inspection.steps.fine.title'),
      description: t('inspection.steps.fine.description'),
    },
    {
      icon: Ban,
      step: "4",
      title: t('inspection.steps.suspension.title'),
      description: t('inspection.steps.suspension.description'),
    },
  ];

  return (
    <section className="px-6 py-20 bg-muted/30">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-3">
            {t('inspection.title')}
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            {t('inspection.subtitle')}
          </p>
        </div>

        {/* Timeline */}
        <div className="relative">
          {/* Connecting line - hidden on mobile */}
          <div className="hidden md:block absolute top-10 left-0 right-0 h-0.5 bg-border" />
          
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {steps.map((step, index) => (
              <div key={index} className="relative">
                {/* Step indicator */}
                <div className="flex md:flex-col items-start md:items-center gap-4 md:gap-0">
                  {/* Icon circle */}
                  <div className={`relative z-10 w-16 h-16 md:w-20 md:h-20 rounded-full flex items-center justify-center flex-shrink-0 ${
                    index === steps.length - 1 
                      ? 'bg-destructive/10 border-2 border-destructive/30' 
                      : 'bg-card border-2 border-border'
                  }`}>
                    <step.icon className={`w-7 h-7 md:w-8 md:h-8 ${
                      index === steps.length - 1 ? 'text-destructive' : 'text-muted-foreground'
                    }`} />
                    <span className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-foreground text-background text-xs font-bold flex items-center justify-center">
                      {step.step}
                    </span>
                  </div>
                  
                  {/* Content */}
                  <div className="md:text-center md:mt-4">
                    <h3 className={`font-semibold mb-1 ${
                      index === steps.length - 1 ? 'text-destructive' : 'text-foreground'
                    }`}>
                      {step.title}
                    </h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {step.description}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom note */}
        <div className="mt-10 p-4 bg-destructive/5 border border-destructive/20 rounded-lg text-center">
          <p className="text-sm text-foreground">
            <span className="font-semibold">{t('inspection.note.prefix')}</span>{' '}
            {t('inspection.note.content')}
          </p>
        </div>
      </div>
    </section>
  );
};

export default InspectionTimeline;
