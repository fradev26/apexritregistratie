import { useState } from "react";
import { FileSearch, AlertTriangle, Receipt, Ban, ChevronDown } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useIsMobile } from "@/hooks/use-mobile";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";

const InspectionTimeline = () => {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const [openSteps, setOpenSteps] = useState<number[]>([]);

  const toggleStep = (index: number) => {
    setOpenSteps(prev => 
      prev.includes(index) 
        ? prev.filter(i => i !== index)
        : [...prev, index]
    );
  };

  const steps = [
    {
      icon: FileSearch,
      step: "1",
      title: t('inspection.steps.request.title'),
      description: t('inspection.steps.request.description'),
    },
    {
      icon: AlertTriangle,
      step: "2",
      title: t('inspection.steps.missing.title'),
      description: t('inspection.steps.missing.description'),
    },
    {
      icon: Receipt,
      step: "3",
      title: t('inspection.steps.fine.title'),
      description: t('inspection.steps.fine.description'),
    },
    {
      icon: Ban,
      step: "4",
      title: t('inspection.steps.suspension.title'),
      description: t('inspection.steps.suspension.description'),
    },
  ];

  return (
    <section id="how-it-works" className="px-4 sm:px-6 py-16 md:py-20 bg-muted/30">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8 md:mb-12">
          <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-foreground mb-2 md:mb-3">
            {t('inspection.title')}
          </h2>
          <p className="text-sm md:text-base text-muted-foreground max-w-2xl mx-auto">
            {t('inspection.subtitle')}
          </p>
        </div>

        {/* Timeline - Mobile: Vertical collapsible / Desktop: Horizontal */}
        {isMobile ? (
          // Mobile: Vertical collapsible timeline
          <div className="space-y-3">
            {steps.map((step, index) => (
              <Collapsible 
                key={index} 
                open={openSteps.includes(index)}
                onOpenChange={() => toggleStep(index)}
              >
                <CollapsibleTrigger className="w-full">
                  <div className={cn(
                    "flex items-center gap-3 p-4 rounded-lg border transition-colors",
                    index === steps.length - 1 
                      ? 'bg-destructive/5 border-destructive/20' 
                      : 'bg-card border-border/50',
                    openSteps.includes(index) && "border-primary/50"
                  )}>
                    <div className={cn(
                      "w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0",
                      index === steps.length - 1 
                        ? 'bg-destructive/10' 
                        : 'bg-muted'
                    )}>
                      <step.icon className={cn(
                        "w-5 h-5",
                        index === steps.length - 1 ? 'text-destructive' : 'text-muted-foreground'
                      )} />
                    </div>
                    <div className="flex-1 text-left">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-muted-foreground">
                          {step.step}
                        </span>
                        <h3 className={cn(
                          "font-semibold text-sm",
                          index === steps.length - 1 ? 'text-destructive' : 'text-foreground'
                        )}>
                          {step.title}
                        </h3>
                      </div>
                    </div>
                    <ChevronDown className={cn(
                      "w-4 h-4 text-muted-foreground transition-transform",
                      openSteps.includes(index) && "rotate-180"
                    )} />
                  </div>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <div className="px-4 pb-4 pt-2 ml-13">
                    <p className="text-sm text-muted-foreground leading-relaxed pl-[52px]">
                      {step.description}
                    </p>
                  </div>
                </CollapsibleContent>
              </Collapsible>
            ))}
          </div>
        ) : (
          // Desktop: Horizontal timeline
          <div className="relative">
            {/* Connecting line */}
            <div className="hidden md:block absolute top-10 left-0 right-0 h-0.5 bg-border" />
            
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              {steps.map((step, index) => (
                <div key={index} className="relative">
                  <div className="flex md:flex-col items-start md:items-center gap-4 md:gap-0">
                    <div className={`relative z-10 w-16 h-16 md:w-20 md:h-20 rounded-full flex items-center justify-center flex-shrink-0 ${
                      index === steps.length - 1 
                        ? 'bg-destructive/10 border-2 border-destructive/30' 
                        : 'bg-card border-2 border-border'
                    }`}>
                      <step.icon className={`w-7 h-7 md:w-8 md:h-8 ${
                        index === steps.length - 1 ? 'text-destructive' : 'text-muted-foreground'
                      }`} />
                      <span className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-foreground text-background text-xs font-bold flex items-center justify-center">
                        {step.step}
                      </span>
                    </div>
                    
                    <div className="md:text-center md:mt-4">
                      <h3 className={`font-semibold mb-1 ${
                        index === steps.length - 1 ? 'text-destructive' : 'text-foreground'
                      }`}>
                        {step.title}
                      </h3>
                      <p className="text-sm text-muted-foreground leading-relaxed">
                        {step.description}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Bottom note */}
        <div className="mt-8 md:mt-10 p-4 bg-destructive/5 border border-destructive/20 rounded-lg text-center">
          <p className="text-sm text-foreground">
            <span className="font-semibold">{t('inspection.note.prefix')}</span>{' '}
            {t('inspection.note.content')}
          </p>
        </div>
      </div>
    </section>
  );
};

export default InspectionTimeline;
