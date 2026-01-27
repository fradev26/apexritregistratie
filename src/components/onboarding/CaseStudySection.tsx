import { Quote, CheckCircle, Clock, TrendingDown } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Card, CardContent } from "@/components/ui/card";

const CaseStudySection = () => {
  const { t } = useTranslation();

  const results = [
    { 
      icon: CheckCircle, 
      value: "0", 
      label: t('caseStudy.results.fines', 'boetes bij controles'),
      color: "text-green-500"
    },
    { 
      icon: Clock, 
      value: "16", 
      label: t('caseStudy.results.hours', 'uur/maand bespaard'),
      color: "text-primary"
    },
    { 
      icon: TrendingDown, 
      value: "€3.200", 
      label: t('caseStudy.results.savings', 'aan boetes vermeden'),
      color: "text-amber-500"
    },
  ];

  return (
    <section className="px-4 sm:px-6 py-16 md:py-24">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <h2 className="text-2xl md:text-3xl lg:text-4xl font-bold mb-4">
            {t('caseStudy.title', 'Resultaten bij onze klanten')}
          </h2>
          <p className="text-muted-foreground">
            {t('caseStudy.subtitle', 'Concrete resultaten na 3 maanden gebruik')}
          </p>
        </div>

        {/* Case Study Card */}
        <Card className="border-primary/20 bg-gradient-to-br from-card to-primary/5">
          <CardContent className="p-6 md:p-10">
            {/* Quote */}
            <div className="relative mb-8">
              <Quote className="absolute -top-2 -left-2 w-10 h-10 text-primary/20" />
              <blockquote className="text-xl md:text-2xl font-medium text-foreground pl-8 md:pl-10 italic">
                "{t('caseStudy.quote', 'Van 4 uur handmatige invoer per week naar volledig automatisch. Geen stress meer bij controles.')}"
              </blockquote>
            </div>

            {/* Attribution */}
            <div className="flex items-center gap-4 mb-8 pl-8 md:pl-10">
              <div className="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center">
                <span className="text-lg font-bold text-primary">AK</span>
              </div>
              <div>
                <p className="font-semibold text-foreground">
                  {t('caseStudy.author', 'Ahmed K.')}
                </p>
                <p className="text-sm text-muted-foreground">
                  {t('caseStudy.role', 'Zaakvoerder, Taxi Brussel')}
                </p>
              </div>
            </div>

            {/* Results Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:gap-6 pt-6 border-t border-border/50">
              {results.map((result, index) => (
                <div key={index} className="text-center p-4">
                  <div className="flex items-center justify-center gap-2 mb-2">
                    <result.icon className={`w-5 h-5 ${result.color}`} />
                    <span className={`text-2xl md:text-3xl font-bold ${result.color}`}>
                      {result.value}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground">{result.label}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </section>
  );
};

export default CaseStudySection;
