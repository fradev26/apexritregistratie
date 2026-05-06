import { CheckCircle2, Radio, Headphones, Receipt, WifiOff, FileCheck } from "lucide-react";
import { useTranslation } from "react-i18next";

const pillarIcons = [Radio, Headphones, Receipt, WifiOff, FileCheck];

const SolutionSection = () => {
  const { t } = useTranslation();

  const pillarsData = t('solution.pillars', { returnObjects: true }) as Array<{ title: string; description: string }>;

  const pillars = pillarsData.map((pillar, index) => ({
    icon: pillarIcons[index] ?? CheckCircle2,
    title: pillar.title,
    description: pillar.description
  }));

  return (
    <section className="px-6 py-24">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-6">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 mb-6">
            <CheckCircle2 className="w-4 h-4 text-primary" />
            <span className="text-sm text-primary font-medium">{t('solution.badge')}</span>
          </div>
          <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
            {t('solution.title')}
          </h2>
          <p className="text-lg md:text-xl text-muted-foreground max-w-3xl mx-auto leading-relaxed">
            {t('solution.subtitle')}
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 mt-16">
          {pillars.map((pillar, index) => (
            <div
              key={index}
              className="relative p-8 bg-card rounded-2xl border border-border/50 hover:border-primary/30 transition-colors"
            >
              <div className="w-14 h-14 rounded-xl bg-primary/10 flex items-center justify-center mb-6">
                <pillar.icon className="w-7 h-7 text-primary" />
              </div>
              <h3 className="text-xl font-semibold text-foreground mb-3">
                {pillar.title}
              </h3>
              <p className="text-muted-foreground leading-relaxed">
                {pillar.description}
              </p>
              <div className="absolute top-8 right-8">
                <CheckCircle2 className="w-6 h-6 text-primary/30" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default SolutionSection;
