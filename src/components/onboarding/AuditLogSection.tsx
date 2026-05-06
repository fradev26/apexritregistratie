import { FileText, ArrowRight } from "lucide-react";
import { useTranslation } from "react-i18next";

const AuditLogSection = () => {
  const { t } = useTranslation();
  const events = ['departure', 'arrival', 'export'] as const;

  return (
    <section className="px-4 sm:px-6 py-16 md:py-20 bg-muted/30">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-10">
          <span className="inline-flex items-center gap-2 bg-primary/10 text-primary px-4 py-2 rounded-full text-sm font-medium mb-4">
            <FileText className="w-4 h-4" />
            {t('auditLog.badge')}
          </span>
          <h2 className="text-2xl md:text-3xl lg:text-4xl font-bold mb-4">
            {t('auditLog.title')}
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            {t('auditLog.subtitle')}
          </p>
        </div>

        <div className="flex flex-col md:flex-row items-center justify-center gap-3 md:gap-4">
          {events.map((key, i) => (
            <div key={key} className="flex flex-col md:flex-row items-center gap-3 md:gap-4">
              <div className="px-5 py-3 rounded-lg bg-card border border-border/50 text-sm md:text-base font-medium text-foreground">
                {t(`auditLog.events.${key}`)}
              </div>
              {i < events.length - 1 && (
                <ArrowRight className="w-5 h-5 text-muted-foreground rotate-90 md:rotate-0" />
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default AuditLogSection;
