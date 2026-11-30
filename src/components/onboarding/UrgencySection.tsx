import { Button } from "@/components/ui/button";
import { AlertTriangle, ArrowRight } from "lucide-react";
import { useTranslation } from "react-i18next";

interface UrgencySectionProps {
  onScrollToForm: () => void;
}

const UrgencySection = ({ onScrollToForm }: UrgencySectionProps) => {
  const { t } = useTranslation();

  return (
    <section className="px-6 py-16">
      <div className="max-w-4xl mx-auto">
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-8 md:p-12">
          <div className="flex items-start gap-4 mb-6">
            <div className="w-12 h-12 rounded-xl bg-amber-500/20 flex items-center justify-center flex-shrink-0">
              <AlertTriangle className="w-6 h-6 text-amber-600" />
            </div>
            <div>
              <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-2">
                {t('urgency.title')}
              </h2>
            </div>
          </div>
          
          <p className="text-lg text-muted-foreground mb-8 leading-relaxed">
            {t('urgency.description')} <strong className="text-foreground">{t('urgency.highlight')}</strong>
          </p>

          <Button 
            size="lg" 
            onClick={() => onScrollToForm()}
            className="w-full sm:w-auto text-base sm:text-lg px-6 sm:px-8 py-5 sm:py-6 gap-2"
          >
            {t('urgency.button')}
            <ArrowRight className="w-5 h-5 flex-shrink-0" />
          </Button>
        </div>
      </div>
    </section>
  );
};

export default UrgencySection;
