import { Lock, Award, Car, MapPin, CheckCircle2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { usePublicStats } from "@/hooks/usePublicStats";
import { Skeleton } from "@/components/ui/skeleton";

const SocialProofSection = () => {
  const { t } = useTranslation();
  const { data: stats, isLoading } = usePublicStats();

  const formatNumber = (num: number) => {
    if (num >= 1000) {
      return `${Math.floor(num / 1000)}.${Math.floor((num % 1000) / 100)}00+`;
    }
    return `${num}+`;
  };

  const liveStats = [
    { 
      value: stats?.total_rides ? formatNumber(stats.total_rides) : "19.500+", 
      label: t('socialProof.liveStats.rides'),
      sublabel: t('socialProof.liveStats.ridesSub'),
      icon: MapPin
    },
    { 
      value: stats?.active_vehicles ? `${stats.active_vehicles}+` : "20+", 
      label: t('socialProof.liveStats.vehicles'),
      sublabel: t('socialProof.liveStats.vehiclesSub'),
      icon: Car
    },
  ];

  const badges = [
    { icon: Lock, text: t('socialProof.badges.gdpr') },
    { icon: Award, text: t('socialProof.badges.ssl') },
    { icon: CheckCircle2, text: t('socialProof.badges.sla') },
  ];

  return (
    <section className="px-6 py-12 bg-muted/30">
      <div className="max-w-4xl mx-auto">
        {/* Live Stats - Contextualized */}
        <div className="grid grid-cols-2 gap-8 mb-8">
          {liveStats.map((stat, index) => (
            <div key={index} className="text-center">
              <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-primary/10 mb-3">
                <stat.icon className="w-5 h-5 text-primary" />
              </div>
              {isLoading ? (
                <Skeleton className="h-10 w-24 mx-auto mb-2" />
              ) : (
                <div className="text-3xl md:text-4xl font-bold text-primary mb-1">
                  {stat.value}
                </div>
              )}
              <div className="text-sm text-foreground font-medium">
                {stat.label}
              </div>
              <div className="text-xs text-muted-foreground">
                {stat.sublabel}
              </div>
            </div>
          ))}
        </div>

        {/* Active since note */}
        <p className="text-center text-sm text-muted-foreground mb-6">
          {t('socialProof.activeSince')}
        </p>

        {/* Trust badges */}
        <div className="flex flex-wrap justify-center gap-3">
          {badges.map((badge, index) => (
            <div 
              key={index}
              className="flex items-center gap-2 px-3 py-1.5 bg-card rounded-full border border-border/50"
            >
              <badge.icon className="w-3.5 h-3.5 text-primary" />
              <span className="text-xs font-medium text-foreground">{badge.text}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default SocialProofSection;
