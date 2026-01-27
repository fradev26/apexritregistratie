import { useState } from "react";
import { AlertTriangle, Clock, Eye, FileX, Users, XCircle, ChevronDown } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useIsMobile } from "@/hooks/use-mobile";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const problemIcons = [Clock, XCircle, AlertTriangle, FileX, Users, Eye];

const ProblemSection = () => {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const [showAll, setShowAll] = useState(false);

  const problems = (t('problem.items', { returnObjects: true }) as string[]).map((text, index) => ({
    icon: problemIcons[index],
    text
  }));

  const consequences = t('problem.consequences', { returnObjects: true }) as string[];

  // On mobile, show first 3 problems initially
  const visibleProblems = isMobile && !showAll ? problems.slice(0, 3) : problems;

  return (
    <section className="px-4 sm:px-6 py-16 md:py-24 bg-muted/30">
      <div className="max-w-6xl mx-auto">
        {/* Section header */}
        <div className="text-center mb-10 md:mb-16 space-y-3 md:space-y-4">
          <h2 className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-bold text-foreground">
            {t('problem.title')}
          </h2>
          <p className="text-sm md:text-base lg:text-lg text-muted-foreground max-w-2xl mx-auto">
            {t('problem.subtitle')}
          </p>
        </div>

        {/* Problems grid */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6 mb-8 md:mb-16">
          {visibleProblems.map((problem, index) => (
            <div 
              key={index} 
              className="flex items-start gap-3 md:gap-4 p-4 md:p-6 bg-card rounded-xl border border-border/50"
            >
              <div className="w-8 h-8 md:w-10 md:h-10 rounded-lg bg-destructive/10 flex items-center justify-center flex-shrink-0">
                <problem.icon className="w-4 h-4 md:w-5 md:h-5 text-destructive" />
              </div>
              <p className="text-sm md:text-base text-foreground font-medium">{problem.text}</p>
            </div>
          ))}
        </div>

        {/* Show more button - mobile only */}
        {isMobile && !showAll && problems.length > 3 && (
          <div className="flex justify-center mb-8">
            <Button
              variant="outline"
              onClick={() => setShowAll(true)}
              className="gap-2"
            >
              {t('common.showMore', 'Meer tonen')}
              <ChevronDown className="w-4 h-4" />
            </Button>
          </div>
        )}

        {/* Consequences box */}
        <div className="max-w-3xl mx-auto bg-destructive/5 border border-destructive/20 rounded-2xl p-5 md:p-8">
          <div className="flex items-center gap-3 mb-4 md:mb-6">
            <AlertTriangle className="w-5 h-5 md:w-6 md:h-6 text-destructive" />
            <h3 className="text-lg md:text-xl font-bold text-foreground">
              {t('problem.consequencesTitle')}
            </h3>
          </div>
          <ul className="space-y-2 md:space-y-3">
            {consequences.map((consequence, index) => (
              <li key={index} className="flex items-start gap-3">
                <XCircle className="w-4 h-4 md:w-5 md:h-5 text-destructive flex-shrink-0 mt-0.5" />
                <span className="text-sm md:text-base text-muted-foreground">{consequence}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
};

export default ProblemSection;
