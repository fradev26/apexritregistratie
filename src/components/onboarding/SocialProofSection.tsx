import { Shield, Lock, Award, Quote } from "lucide-react";

const stats = [
  { value: "100%", label: "Chiron compliant" },
  { value: "0", label: "Handmatige invoer" },
  { value: "24/7", label: "Automatisch actief" }
];

const badges = [
  { icon: Shield, text: "Chiron API Partner" },
  { icon: Lock, text: "GDPR Compliant" },
  { icon: Award, text: "SSL Beveiligd" }
];

const SocialProofSection = () => {
  return (
    <section className="px-6 py-24 bg-muted/30">
      <div className="max-w-6xl mx-auto">
        {/* Stats */}
        <div className="grid grid-cols-3 gap-8 mb-16">
          {stats.map((stat, index) => (
            <div key={index} className="text-center">
              <div className="text-4xl md:text-5xl font-bold text-primary mb-2">
                {stat.value}
              </div>
              <div className="text-muted-foreground font-medium">
                {stat.label}
              </div>
            </div>
          ))}
        </div>

        {/* Testimonial */}
        <div className="max-w-3xl mx-auto bg-card rounded-2xl border border-border/50 p-8 md:p-12 mb-16">
          <Quote className="w-12 h-12 text-primary/20 mb-6" />
          <blockquote className="text-lg md:text-xl text-foreground leading-relaxed mb-6">
            "Sinds we APEX gebruiken, heb ik geen enkele foutmelding meer gehad van Chiron. 
            De administratie kost me nu 15 minuten per week in plaats van 3 uur."
          </blockquote>
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
              <span className="text-primary font-bold">PV</span>
            </div>
            <div>
              <div className="font-semibold text-foreground">Peter V.</div>
              <div className="text-sm text-muted-foreground">Taxi Antwerpen</div>
            </div>
          </div>
        </div>

        {/* Trust badges */}
        <div className="flex flex-wrap justify-center gap-6">
          {badges.map((badge, index) => (
            <div 
              key={index}
              className="flex items-center gap-2 px-4 py-2 bg-card rounded-full border border-border/50"
            >
              <badge.icon className="w-4 h-4 text-primary" />
              <span className="text-sm font-medium text-foreground">{badge.text}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default SocialProofSection;
