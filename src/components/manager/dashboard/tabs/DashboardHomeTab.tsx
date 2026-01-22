import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Route, Euro, TrendingUp, TrendingDown, Calendar, Activity, Radio } from 'lucide-react';
import { useManagerDashboardStats } from '@/hooks/useManagerDashboardStats';
import { RevenueChart } from '../charts/RevenueChart';
import { MonthlyRevenueChart } from '../charts/MonthlyRevenueChart';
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
  trend?: number;
  trendLabel?: string;
  highlight?: boolean;
}

function StatCard({ title, value, subtitle, icon, trend, trendLabel, highlight }: StatCardProps) {
  const trendIsPositive = trend !== undefined && trend > 0;
  const trendIsNegative = trend !== undefined && trend < 0;

  return (
    <Card className={highlight ? 'ring-2 ring-primary/20' : ''}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        {icon}
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        {subtitle && (
          <p className="text-xs text-muted-foreground">{subtitle}</p>
        )}
        {trend !== undefined && (
          <div className={`flex items-center gap-1 text-xs mt-1 ${trendIsPositive ? 'text-green-600' : trendIsNegative ? 'text-red-500' : 'text-muted-foreground'}`}>
            {trendIsPositive && <TrendingUp className="h-3 w-3" />}
            {trendIsNegative && <TrendingDown className="h-3 w-3" />}
            <span>{trendIsPositive ? '+' : ''}{trend.toFixed(1)}%</span>
            {trendLabel && <span className="text-muted-foreground ml-1">{trendLabel}</span>}
          </div>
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
          <h1 className="text-2xl font-bold">
            {t('manager.home.welcome')}{companyName ? `, ${companyName}` : ''}
          </h1>
          <p className="text-muted-foreground">
            {t('manager.home.subtitle')}
          </p>
        </div>
        {stats.isRealtimeConnected && (
          <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/20 gap-1.5">
            <Radio className="h-3 w-3 animate-pulse" />
            {t('manager.home.live')}
          </Badge>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title={t('manager.home.totalRides')}
          value={stats.totalRides.toLocaleString(locale)}
          subtitle={t('manager.home.todayCount', { count: stats.ridesToday })}
          icon={<Route className="h-4 w-4 text-muted-foreground" />}
        />
        <StatCard
          title={t('manager.home.revenueThisWeek')}
          value={`€${stats.revenueThisWeek.toLocaleString(locale, { minimumFractionDigits: 2 })}`}
          subtitle={t('manager.home.ridesCount', { count: stats.ridesThisWeek })}
          icon={<Euro className="h-4 w-4 text-green-600" />}
          trend={stats.trends.weekTrend}
          trendLabel={t('manager.home.vsPreviousWeek')}
        />
        <StatCard
          title={t('manager.home.revenueThisMonth')}
          value={`€${stats.revenueThisMonth.toLocaleString(locale, { minimumFractionDigits: 2 })}`}
          subtitle={t('manager.home.ridesCount', { count: stats.ridesThisMonth })}
          icon={<Calendar className="h-4 w-4 text-muted-foreground" />}
          trend={stats.trends.monthTrend}
          trendLabel={t('manager.home.vsPreviousMonth')}
        />
        <StatCard
          title={t('manager.home.activeRides')}
          value={stats.activeRides}
          subtitle={t('manager.dashboard.onTheRoad')}
          icon={<Activity className="h-4 w-4 text-blue-500 animate-pulse" />}
          highlight={stats.activeRides > 0}
        />
      </div>

      {/* Charts Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        <RevenueChart data={stats.dailyRevenue} />
        <MonthlyRevenueChart data={stats.monthlyRevenue} />
      </div>

      {/* Leaderboard & Year Stats */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <DriverLeaderboard drivers={stats.driverLeaderboard} />
        </div>
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              {t('manager.home.yearOverview')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between items-center p-3 bg-muted/50 rounded-lg">
              <span className="text-muted-foreground">{t('manager.home.totalRevenueYear', { year: new Date().getFullYear() })}</span>
              <span className="font-bold text-lg text-green-600">
                €{stats.revenueThisYear.toLocaleString(locale, { minimumFractionDigits: 2 })}
              </span>
            </div>
            <div className="flex justify-between items-center p-3 bg-muted/50 rounded-lg">
              <span className="text-muted-foreground">{t('manager.home.revenueToday')}</span>
              <span className="font-semibold">
                €{stats.revenueToday.toLocaleString(locale, { minimumFractionDigits: 2 })}
              </span>
            </div>
            <div className="flex justify-between items-center p-3 bg-muted/50 rounded-lg">
              <span className="text-muted-foreground">{t('manager.home.averagePerRide')}</span>
              <span className="font-semibold">
                €{stats.totalRides > 0 
                  ? (stats.revenueThisYear / stats.totalRides).toLocaleString(locale, { minimumFractionDigits: 2 }) 
                  : '0.00'}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
