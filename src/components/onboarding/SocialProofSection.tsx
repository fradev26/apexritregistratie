import { Lock, Award, Car, Building2, MapPin } from "lucide-react";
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
      icon: MapPin
    },
    { 
      value: stats?.active_vehicles ? `${stats.active_vehicles}+` : "20+", 
      label: t('socialProof.liveStats.vehicles'),
      icon: Car
    },
    { 
      value: stats?.active_companies ? `${stats.active_companies}` : "4", 
      label: t('socialProof.liveStats.companies'),
      icon: Building2
    }
  ];

  const badges = [
    { icon: Lock, text: t('socialProof.badges.gdpr') },
    { icon: Award, text: t('socialProof.badges.ssl') }
  ];

  return (
    <section className="px-6 py-16 bg-muted/30">
      <div className="max-w-6xl mx-auto">
        {/* Live Stats */}
        <div className="grid grid-cols-3 gap-4 md:gap-8 mb-12">
          {liveStats.map((stat, index) => (
            <div key={index} className="text-center">
              <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-primary/10 mb-3">
                <stat.icon className="w-5 h-5 text-primary" />
              </div>
              {isLoading ? (
                <Skeleton className="h-12 w-24 mx-auto mb-2" />
              ) : (
                <div className="text-3xl md:text-5xl font-bold text-primary mb-2">
                  {stat.value}
                </div>
              )}
              <div className="text-sm md:text-base text-muted-foreground font-medium">
                {stat.label}
              </div>
            </div>
          ))}
        </div>

        {/* Trust badges */}
        <div className="flex flex-wrap justify-center gap-4">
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
