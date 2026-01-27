import { WifiOff, ServerOff, AlertCircle, Clock } from "lucide-react";
import { useTranslation } from "react-i18next";

const WhatHappensWhenSection = () => {
  const { t } = useTranslation();

  const scenarios = [
    {
      icon: WifiOff,
      question: t('whatHappensWhen.offline.question'),
      answer: t('whatHappensWhen.offline.answer'),
    },
    {
      icon: ServerOff,
      question: t('whatHappensWhen.apiDown.question'),
      answer: t('whatHappensWhen.apiDown.answer'),
    },
    {
      icon: AlertCircle,
      question: t('whatHappensWhen.incomplete.question'),
      answer: t('whatHappensWhen.incomplete.answer'),
    },
    {
      icon: Clock,
      question: t('whatHappensWhen.forgot.question'),
      answer: t('whatHappensWhen.forgot.answer'),
    },
  ];

  return (
    <section className="px-6 py-16">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="text-center mb-10">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-3">
            {t('whatHappensWhen.title')}
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            {t('whatHappensWhen.subtitle')}
          </p>
        </div>

        {/* Scenarios grid */}
        <div className="grid md:grid-cols-2 gap-6">
          {scenarios.map((scenario, index) => (
            <div 
              key={index}
              className="p-6 bg-card rounded-xl border border-border/50"
            >
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <scenario.icon className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold text-foreground mb-2">
                    {scenario.question}
                  </h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {scenario.answer}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default WhatHappensWhenSection;
