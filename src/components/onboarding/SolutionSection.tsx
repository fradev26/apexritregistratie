import { CheckCircle2, Radio, WifiOff, LayoutDashboard } from "lucide-react";

const pillars = [
  {
    icon: Radio,
    title: "Automatische ritregistratie",
    description: "Elke rit wordt direct en real-time doorgestuurd naar Chiron. Geen handwerk, geen fouten."
  },
  {
    icon: WifiOff,
    title: "Offline-modus",
    description: "Geen internetverbinding? Geen probleem. Ritten worden lokaal opgeslagen en automatisch gesynchroniseerd."
  },
  {
    icon: LayoutDashboard,
    title: "Centraal dashboard",
    description: "Alle voertuigen, chauffeurs en ritten op één plek. Volledig overzicht, altijd en overal."
  }
];

const SolutionSection = () => {
  return (
    <section className="px-6 py-24">
      <div className="max-w-6xl mx-auto">
        {/* Section header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 mb-6">
            <CheckCircle2 className="w-4 h-4 text-primary" />
            <span className="text-sm text-primary font-medium">De oplossing</span>
          </div>
          <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
            APEX Tracker lost dit allemaal op
          </h2>
          <p className="text-lg md:text-xl text-muted-foreground max-w-3xl mx-auto leading-relaxed">
            Een platform dat ritten automatisch, real-time en foutloos registreert bij Chiron. 
            Zonder dat u of uw chauffeurs er iets voor hoeven te doen.
          </p>
        </div>

        {/* Three pillars */}
        <div className="grid md:grid-cols-3 gap-8 mt-16">
          {pillars.map((pillar, index) => (
            <div 
              key={index}
              className="relative p-8 bg-card rounded-2xl border border-border/50 hover:border-primary/30 transition-colors"
            >
              <div className="w-14 h-14 rounded-xl bg-primary/10 flex items-center justify-center mb-6">
                <pillar.icon className="w-7 h-7 text-primary" />
              </div>
              <h3 className="text-xl font-semibold text-foreground mb-3">
                {pillar.title}
              </h3>
              <p className="text-muted-foreground leading-relaxed">
                {pillar.description}
              </p>
              <div className="absolute top-8 right-8">
                <CheckCircle2 className="w-6 h-6 text-primary/30" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default SolutionSection;
