import { Check, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useBillingProvider } from "@/hooks/useBillingProvider";

const WhyApexSection = () => {
  const { t } = useTranslation();
  const { provider } = useBillingProvider();
  const peppolApex =
    provider === 'billit'
      ? t('whyApex.comparison.peppolBillit', 'Peppol via Billit (native)')
      : t('whyApex.comparison.peppolStripe', 'Conforme e-facturatie (native)');

  const comparisonItems = [
    {
      feature: t('whyApex.features.pricing'),
      others: t('whyApex.comparison.perDriver'),
      apex: t('whyApex.comparison.perVehicle'),
      apexBetter: true
    },
    {
      feature: t('whyApex.features.dashboard'),
      others: t('whyApex.comparison.registrationOnly'),
      apex: t('whyApex.comparison.fullDashboard'),
      apexBetter: true
    },
    {
      feature: t('whyApex.features.billing'),
      others: t('whyApex.comparison.noBilling'),
      apex: peppolApex,
      apexBetter: true
    },
    {
      feature: t('whyApex.features.support'),
      others: t('whyApex.comparison.basicSupport'),
      apex: t('whyApex.comparison.belgianSupport'),
      apexBetter: true
    },
    {
      feature: t('whyApex.features.offline'),
      others: t('whyApex.comparison.noOffline'),
      apex: t('whyApex.comparison.fullOffline'),
      apexBetter: true
    },
    {
      feature: t('whyApex.features.driverApp'),
      others: t('whyApex.comparison.complex'),
      apex: t('whyApex.comparison.simple'),
      apexBetter: true
    },
  ];

  return (
    <section className="px-4 sm:px-6 py-16 md:py-24 bg-muted/30">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <h2 className="text-2xl md:text-3xl lg:text-4xl font-bold mb-4">
            {t('whyApex.title', 'Waarom APEX Tracker?')}
          </h2>
          <p className="text-muted-foreground">
            {t('whyApex.subtitle', 'Vergelijk en ontdek het verschil')}
          </p>
        </div>

        {/* Comparison Table */}
        <Card className="overflow-hidden">
          <CardHeader className="grid grid-cols-3 gap-4 bg-muted/50 border-b border-border py-4">
            <div className="text-sm font-medium text-muted-foreground">
              {t('whyApex.tableHeader.feature', 'Functie')}
            </div>
            <div className="text-sm font-medium text-muted-foreground text-center">
              {t('whyApex.tableHeader.others', 'Andere systemen')}
            </div>
            <div className="text-sm font-medium text-primary text-center">
              APEX Tracker
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {comparisonItems.map((item, index) => (
              <div 
                key={index}
                className={`grid grid-cols-3 gap-4 px-4 md:px-6 py-4 ${
                  index !== comparisonItems.length - 1 ? 'border-b border-border/50' : ''
                }`}
              >
                <div className="text-sm font-medium text-foreground">
                  {item.feature}
                </div>
                <div className="text-sm text-muted-foreground text-center flex items-center justify-center gap-1">
                  <X className="w-4 h-4 text-red-400 hidden sm:block" />
                  <span className="truncate">{item.others}</span>
                </div>
                <div className="text-sm text-primary text-center flex items-center justify-center gap-1 font-medium">
                  <Check className="w-4 h-4 text-green-500 hidden sm:block" />
                  <span className="truncate">{item.apex}</span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Bottom Note */}
        <p className="text-center text-sm text-muted-foreground mt-6">
          {t('whyApex.note', '* Vergelijking met gangbare alternatieven in de Vlaamse markt')}
        </p>
      </div>
    </section>
  );
};

export default WhyApexSection;
