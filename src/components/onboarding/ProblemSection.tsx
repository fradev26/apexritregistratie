import { AlertTriangle, Clock, Eye, FileX, Users, XCircle } from "lucide-react";
import { useTranslation } from "react-i18next";

const problemIcons = [Clock, XCircle, AlertTriangle, FileX, Users, Eye];

const ProblemSection = () => {
  const { t } = useTranslation();

  const problems = (t('problem.items', { returnObjects: true }) as string[]).map((text, index) => ({
    icon: problemIcons[index],
    text
  }));

  const consequences = t('problem.consequences', { returnObjects: true }) as string[];

  return (
    <section className="px-6 py-24 bg-muted/30">
      <div className="max-w-6xl mx-auto">
        {/* Section header */}
        <div className="text-center mb-16 space-y-4">
          <h2 className="text-3xl md:text-4xl font-bold text-foreground">
            {t('problem.title')}
          </h2>
          <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
            {t('problem.subtitle')}
          </p>
        </div>

        {/* Problems grid */}
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 mb-16">
          {problems.map((problem, index) => (
            <div 
              key={index} 
              className="flex items-start gap-4 p-6 bg-card rounded-xl border border-border/50"
            >
              <div className="w-10 h-10 rounded-lg bg-destructive/10 flex items-center justify-center flex-shrink-0">
                <problem.icon className="w-5 h-5 text-destructive" />
              </div>
              <p className="text-foreground font-medium">{problem.text}</p>
            </div>
          ))}
        </div>

        {/* Consequences box */}
        <div className="max-w-3xl mx-auto bg-destructive/5 border border-destructive/20 rounded-2xl p-8">
          <div className="flex items-center gap-3 mb-6">
            <AlertTriangle className="w-6 h-6 text-destructive" />
            <h3 className="text-xl font-bold text-foreground">
              {t('problem.consequencesTitle')}
            </h3>
          </div>
          <ul className="space-y-3">
            {consequences.map((consequence, index) => (
              <li key={index} className="flex items-start gap-3">
                <XCircle className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />
                <span className="text-muted-foreground">{consequence}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
};

export default ProblemSection;
