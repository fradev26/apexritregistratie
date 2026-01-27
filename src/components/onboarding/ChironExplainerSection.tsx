import { ArrowRight, Smartphone, Server, Building2, Shield, Wifi, WifiOff, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

const ChironExplainerSection = () => {
  const { t } = useTranslation();

  const steps = [
    {
      icon: Smartphone,
      label: t('chironExplainer.steps.driverApp'),
      description: t('chironExplainer.steps.driverAppDesc'),
    },
    {
      icon: Server,
      label: t('chironExplainer.steps.apexApi'),
      description: t('chironExplainer.steps.apexApiDesc'),
    },
    {
      icon: Server,
      label: t('chironExplainer.steps.chironApi'),
      description: t('chironExplainer.steps.chironApiDesc'),
    },
    {
      icon: Building2,
      label: t('chironExplainer.steps.government'),
      description: t('chironExplainer.steps.governmentDesc'),
    },
  ];

  const guarantees = [
    {
      icon: Shield,
      title: t('chironExplainer.guarantees.validation.title'),
      description: t('chironExplainer.guarantees.validation.description'),
    },
    {
      icon: RefreshCw,
      title: t('chironExplainer.guarantees.retry.title'),
      description: t('chironExplainer.guarantees.retry.description'),
    },
    {
      icon: WifiOff,
      title: t('chironExplainer.guarantees.offline.title'),
      description: t('chironExplainer.guarantees.offline.description'),
    },
  ];

  return (
    <section className="px-6 py-24 bg-muted/30">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="text-center mb-16">
          <span className="inline-block px-3 py-1 bg-primary/10 text-primary text-sm font-medium rounded-full mb-4">
            {t('chironExplainer.badge')}
          </span>
          <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
            {t('chironExplainer.title')}
          </h2>
          <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
            {t('chironExplainer.subtitle')}
          </p>
        </div>

        {/* Flow Diagram */}
        <div className="mb-16">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4 md:gap-2">
            {steps.map((step, index) => (
              <div key={index} className="flex flex-col md:flex-row items-center gap-4 md:gap-2 w-full md:w-auto">
                {/* Step Card */}
                <div className="flex flex-col items-center p-6 bg-card rounded-xl border border-border/50 shadow-sm min-w-[160px]">
                  <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mb-3">
                    <step.icon className="w-6 h-6 text-primary" />
                  </div>
                  <span className="text-sm font-semibold text-foreground text-center">
                    {step.label}
                  </span>
                  <span className="text-xs text-muted-foreground text-center mt-1">
                    {step.description}
                  </span>
                </div>
                
                {/* Arrow (not after last item) */}
                {index < steps.length - 1 && (
                  <ArrowRight className="w-6 h-6 text-muted-foreground rotate-90 md:rotate-0 flex-shrink-0" />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Message Types */}
        <div className="grid md:grid-cols-2 gap-6 mb-16">
          <div className="p-6 bg-card rounded-xl border border-border/50">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                <ArrowRight className="w-5 h-5 text-primary" />
              </div>
              <h3 className="font-semibold text-foreground">{t('chironExplainer.messageTypes.departure.title')}</h3>
            </div>
            <p className="text-sm text-muted-foreground">
              {t('chironExplainer.messageTypes.departure.description')}
            </p>
            <div className="mt-3 p-3 bg-muted/50 rounded-lg text-xs font-mono text-muted-foreground">
              {t('chironExplainer.messageTypes.departure.data')}
            </div>
          </div>

          <div className="p-6 bg-card rounded-xl border border-border/50">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-full bg-secondary/50 flex items-center justify-center">
                <ArrowRight className="w-5 h-5 text-secondary-foreground rotate-180" />
              </div>
              <h3 className="font-semibold text-foreground">{t('chironExplainer.messageTypes.arrival.title')}</h3>
            </div>
            <p className="text-sm text-muted-foreground">
              {t('chironExplainer.messageTypes.arrival.description')}
            </p>
            <div className="mt-3 p-3 bg-muted/50 rounded-lg text-xs font-mono text-muted-foreground">
              {t('chironExplainer.messageTypes.arrival.data')}
            </div>
          </div>
        </div>

        {/* Guarantees */}
        <div className="grid md:grid-cols-3 gap-6 mb-12">
          {guarantees.map((guarantee, index) => (
            <div key={index} className="p-6 bg-card rounded-xl border border-border/50">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                <guarantee.icon className="w-5 h-5 text-primary" />
              </div>
              <h3 className="font-semibold text-foreground mb-2">{guarantee.title}</h3>
              <p className="text-sm text-muted-foreground">{guarantee.description}</p>
            </div>
          ))}
        </div>

        {/* Legal Disclaimer */}
        <div className="p-6 bg-primary/5 rounded-xl border border-primary/20 text-center">
          <p className="text-sm text-foreground mb-3">
            {t('chironExplainer.legalNote')}
          </p>
          <div className="flex flex-wrap justify-center gap-4 text-sm">
            <Link to="/sla" className="text-primary hover:underline">
              {t('chironExplainer.viewSla')}
            </Link>
            <Link to="/verwerkersovereenkomst" className="text-primary hover:underline">
              {t('chironExplainer.viewDpa')}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ChironExplainerSection;
