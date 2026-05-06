import { LayoutDashboard, Radio, Sparkles, Users, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

const featureIcons = [Radio, Sparkles, Users, Plus];

const DispatchSection = () => {
  const { t } = useTranslation();

  const featureKeys = ['liveStatus', 'smartSuggest', 'crm', 'createRide'] as const;

  return (
    <section className="px-4 sm:px-6 py-16 md:py-24 bg-muted/20">
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-10">
          <span className="inline-flex items-center gap-2 bg-primary/10 text-primary px-4 py-2 rounded-full text-sm font-medium mb-4">
            <LayoutDashboard className="w-4 h-4" />
            {t('dispatch.badge')}
          </span>
          <h2 className="text-2xl md:text-3xl lg:text-4xl font-bold mb-4">
            {t('dispatch.title')}
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            {t('dispatch.subtitle')}
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-4 mb-8">
          {featureKeys.map((key, i) => {
            const Icon = featureIcons[i];
            return (
              <div
                key={key}
                className="flex items-start gap-3 p-4 rounded-lg bg-card border border-border/50"
              >
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <Icon className="w-5 h-5 text-primary" />
                </div>
                <p className="text-sm md:text-base text-foreground">
                  {t(`dispatch.features.${key}`)}
                </p>
              </div>
            );
          })}
        </div>

        <div className="text-center">
          <Button asChild size="lg" className="gap-2">
            <Link to="/manager">{t('dispatch.cta')}</Link>
          </Button>
        </div>
      </div>
    </section>
  );
};

export default DispatchSection;
