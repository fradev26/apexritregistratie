import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Route, Activity, Radio, Calendar } from 'lucide-react';
import { useManagerDashboardStats } from '@/hooks/useManagerDashboardStats';
import { DriverLeaderboard } from '../charts/DriverLeaderboard';

interface DashboardHomeTabProps {
  companyId: string;
  companyName?: string;
}

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ReactNode;
  highlight?: boolean;
}

function StatCard({ title, value, subtitle, icon, highlight }: StatCardProps) {
  return (
    <Card className={highlight ? 'border-primary/40' : undefined}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        {icon}
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-bold tabular-nums tracking-tight">{value}</div>
        {subtitle && (
          <p className="text-xs text-muted-foreground">{subtitle}</p>
        )}
      </CardContent>
    </Card>
  );
}

export function DashboardHomeTab({ companyId, companyName }: DashboardHomeTabProps) {
  const { t, i18n } = useTranslation();
  const stats = useManagerDashboardStats(companyId);
  
  const locale = i18n.language === 'nl' ? 'nl-BE' : i18n.language === 'fr' ? 'fr-BE' : 'en-GB';

  if (stats.isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i}>
              <CardContent className="p-6">
                <div className="h-20 animate-pulse bg-muted rounded" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Welcome header with live indicator */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
            {t('manager.home.welcome')}{companyName ? `, ${companyName}` : ''}
          </h1>
          <p className="text-muted-foreground">
            {t('manager.home.subtitle')}
          </p>
        </div>
        {stats.isRealtimeConnected && (
          <Badge variant="outline" className="bg-success/10 text-success border-success/20 gap-1.5">
            <Radio className="h-3 w-3 animate-pulse" />
            {t('manager.home.live')}
          </Badge>
        )}
      </div>

      {/* KPI Cards - Simplified to rides only */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title={t('manager.home.totalRides')}
          value={stats.totalRides.toLocaleString(locale)}
          subtitle={t('manager.home.todayCount', { count: stats.ridesToday })}
          icon={<Route className="h-4 w-4 text-muted-foreground" />}
        />
        <StatCard
          title={t('manager.home.ridesThisWeek')}
          value={stats.ridesThisWeek.toLocaleString(locale)}
          icon={<Calendar className="h-4 w-4 text-muted-foreground" />}
        />
        <StatCard
          title={t('manager.home.ridesThisMonth')}
          value={stats.ridesThisMonth.toLocaleString(locale)}
          icon={<Calendar className="h-4 w-4 text-muted-foreground" />}
        />
        <StatCard
          title={t('manager.home.activeRides')}
          value={stats.activeRides}
          subtitle={t('manager.dashboard.onTheRoad')}
          icon={<Activity className="h-4 w-4 text-primary" />}
          highlight={stats.activeRides > 0}
        />
      </div>

      {/* Leaderboard */}
      <DriverLeaderboard drivers={stats.driverLeaderboard} />
    </div>
  );
}
