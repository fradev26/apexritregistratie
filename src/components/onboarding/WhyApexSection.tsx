import { Check, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const WhyApexSection = () => {
  const { t } = useTranslation();

  const comparisonItems = [
    { 
      feature: t('whyApex.features.pricing', 'Prijsmodel'),
      others: t('whyApex.comparison.perDriver', 'Per chauffeur'),
      apex: t('whyApex.comparison.perVehicle', 'Per voertuig'),
      apexBetter: true
    },
    { 
      feature: t('whyApex.features.dashboard', 'Dashboard'),
      others: t('whyApex.comparison.registrationOnly', 'Alleen registratie'),
      apex: t('whyApex.comparison.fullDashboard', 'Volledig beheer'),
      apexBetter: true
    },
    { 
      feature: t('whyApex.features.support', 'Support'),
      others: t('whyApex.comparison.basicSupport', 'Basis support'),
      apex: t('whyApex.comparison.belgianSupport', 'Belgische support'),
      apexBetter: true
    },
    { 
      feature: t('whyApex.features.offline', 'Offline modus'),
      others: t('whyApex.comparison.noOffline', 'Niet beschikbaar'),
      apex: t('whyApex.comparison.fullOffline', 'Volledige offline'),
      apexBetter: true
    },
    { 
      feature: t('whyApex.features.driverApp', 'Chauffeur app'),
      others: t('whyApex.comparison.complex', 'Complex'),
      apex: t('whyApex.comparison.simple', '1 knop interface'),
      apexBetter: true
    },
    { 
      feature: t('whyApex.features.startPrice', 'Startprijs'),
      others: "€40+/chauffeur",
      apex: "€39,95/voertuig",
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
