import { Shield, User, Users } from "lucide-react";
import { useTranslation } from "react-i18next";

const ResponsibilitySection = () => {
  const { t } = useTranslation();

  const sections = [
    {
      icon: Shield,
      title: t('responsibility.weGuarantee.title'),
      color: 'primary',
      items: t('responsibility.weGuarantee.items', { returnObjects: true }) as string[],
    },
    {
      icon: User,
      title: t('responsibility.youAreResponsible.title'),
      color: 'muted',
      items: t('responsibility.youAreResponsible.items', { returnObjects: true }) as string[],
    },
    {
      icon: Users,
      title: t('responsibility.shared.title'),
      color: 'secondary',
      items: t('responsibility.shared.items', { returnObjects: true }) as string[],
    },
  ];

  const getColorClasses = (color: string) => {
    switch (color) {
      case 'primary':
        return {
          bg: 'bg-primary/10',
          border: 'border-primary/20',
          icon: 'text-primary',
          bullet: 'bg-primary',
        };
      case 'secondary':
        return {
          bg: 'bg-secondary',
          border: 'border-secondary-foreground/10',
          icon: 'text-secondary-foreground',
          bullet: 'bg-secondary-foreground/50',
        };
      default:
        return {
          bg: 'bg-muted',
          border: 'border-border',
          icon: 'text-muted-foreground',
          bullet: 'bg-muted-foreground',
        };
    }
  };

  return (
    <section className="px-6 py-16">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="text-center mb-10">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-3">
            {t('responsibility.title')}
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            {t('responsibility.subtitle')}
          </p>
        </div>

        {/* Three columns */}
        <div className="grid md:grid-cols-3 gap-6">
          {sections.map((section, index) => {
            const colors = getColorClasses(section.color);
            return (
              <div 
                key={index}
                className={`p-6 rounded-xl border ${colors.border} ${colors.bg}`}
              >
                <div className="flex items-center gap-3 mb-4">
                  <div className={`w-10 h-10 rounded-lg ${colors.bg} flex items-center justify-center`}>
                    <section.icon className={`w-5 h-5 ${colors.icon}`} />
                  </div>
                  <h3 className="font-semibold text-foreground">{section.title}</h3>
                </div>
                <ul className="space-y-2">
                  {section.items.map((item, itemIndex) => (
                    <li key={itemIndex} className="flex items-start gap-2 text-sm">
                      <span className={`w-1.5 h-1.5 rounded-full ${colors.bullet} mt-2 flex-shrink-0`} />
                      <span className="text-muted-foreground">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default ResponsibilitySection;
