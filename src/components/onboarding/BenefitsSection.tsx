import { 
  Clock, 
  ShieldCheck, 
  BarChart3, 
  Smartphone, 
  Bell,
  CheckCircle2
} from "lucide-react";
import { useTranslation } from "react-i18next";

const benefitIcons = [Clock, ShieldCheck, BarChart3, CheckCircle2, Smartphone, Bell];

const BenefitsSection = () => {
  const { t } = useTranslation();

  const benefitTexts = t('benefits.items', { returnObjects: true }) as string[];
  
  const benefits = benefitTexts.map((text, index) => ({
    icon: benefitIcons[index],
    text
  }));

  return (
    <section className="px-6 py-24">
      <div className="max-w-6xl mx-auto">
        {/* Section header */}
        <div className="text-center mb-16 space-y-4">
          <h2 className="text-3xl md:text-4xl font-bold text-foreground">
            {t('benefits.title')}
          </h2>
          <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
            {t('benefits.subtitle')}
          </p>
        </div>

        {/* Benefits grid */}
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {benefits.map((benefit, index) => (
            <div 
              key={index} 
              className="flex items-center gap-4 p-6 bg-card rounded-xl border border-border/50 hover:border-primary/30 transition-colors"
            >
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                <benefit.icon className="w-6 h-6 text-primary" />
              </div>
              <p className="text-foreground font-medium text-lg">
                {benefit.text}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default BenefitsSection;
