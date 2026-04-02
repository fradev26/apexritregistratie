import { useMemo } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { 
  AlertTriangle, 
  TrendingUp, 
  TrendingDown, 
  Minus,
  BarChart3,
  Clock,
  Repeat
} from 'lucide-react';

interface ErrorLog {
  id: string;
  error_message: string;
  severity: string;
  resolved: boolean;
  created_at: string;
}

interface ErrorLogsStatsProps {
  logs: ErrorLog[];
}

export function ErrorLogsStats({ logs }: ErrorLogsStatsProps) {
  const stats = useMemo(() => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterday = new Date(today.getTime() - 86400000);
    const weekAgo = new Date(today.getTime() - 7 * 86400000);

    // Errors today vs yesterday
    const todayCount = logs.filter(l => new Date(l.created_at) >= today).length;
    const yesterdayCount = logs.filter(l => {
      const d = new Date(l.created_at);
      return d >= yesterday && d < today;
    }).length;

    // Last 7 days
    const last7Days = logs.filter(l => new Date(l.created_at) >= weekAgo).length;

    // Trend: compare this week vs previous week
    const twoWeeksAgo = new Date(today.getTime() - 14 * 86400000);
    const prevWeekCount = logs.filter(l => {
      const d = new Date(l.created_at);
      return d >= twoWeeksAgo && d < weekAgo;
    }).length;

    const trendDirection = last7Days > prevWeekCount ? 'up' : last7Days < prevWeekCount ? 'down' : 'flat';
    const trendPercent = prevWeekCount > 0 
      ? Math.round(((last7Days - prevWeekCount) / prevWeekCount) * 100) 
      : last7Days > 0 ? 100 : 0;

    // Critical count
    const criticalCount = logs.filter(l => l.severity === 'critical' && !l.resolved).length;

    // Most common errors (top 3)
    const errorCounts: Record<string, number> = {};
    logs.forEach(l => {
      // Normalize error messages by removing dynamic parts
      const normalized = l.error_message
        .replace(/https?:\/\/[^\s)]+/g, '<url>')
        .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '<uuid>')
        .replace(/\d{4}-\d{2}-\d{2}T[\d:.]+Z?/g, '<timestamp>')
        .slice(0, 120);
      errorCounts[normalized] = (errorCounts[normalized] || 0) + 1;
    });

    const topErrors = Object.entries(errorCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 3)
      .map(([message, count]) => ({ message, count }));

    // Errors per day (last 7 days) for mini chart
    const dailyCounts: number[] = [];
    for (let i = 6; i >= 0; i--) {
      const dayStart = new Date(today.getTime() - i * 86400000);
      const dayEnd = new Date(dayStart.getTime() + 86400000);
      dailyCounts.push(
        logs.filter(l => {
          const d = new Date(l.created_at);
          return d >= dayStart && d < dayEnd;
        }).length
      );
    }

    return { todayCount, yesterdayCount, last7Days, trendDirection, trendPercent, criticalCount, topErrors, dailyCounts };
  }, [logs]);

  const maxDaily = Math.max(...stats.dailyCounts, 1);

  const TrendIcon = stats.trendDirection === 'up' ? TrendingUp : stats.trendDirection === 'down' ? TrendingDown : Minus;
  const trendColor = stats.trendDirection === 'up' ? 'text-destructive' : stats.trendDirection === 'down' ? 'text-primary' : 'text-muted-foreground';

  return (
    <div className="space-y-4">
      {/* Stat cards row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Today */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
              <Clock className="h-3.5 w-3.5" />
              Vandaag
            </div>
            <p className="text-2xl font-bold text-foreground">{stats.todayCount}</p>
            <p className="text-xs text-muted-foreground">
              Gisteren: {stats.yesterdayCount}
            </p>
          </CardContent>
        </Card>

        {/* Last 7 days */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
              <BarChart3 className="h-3.5 w-3.5" />
              Afgelopen 7 dagen
            </div>
            <p className="text-2xl font-bold text-foreground">{stats.last7Days}</p>
            <div className={`flex items-center gap-1 text-xs ${trendColor}`}>
              <TrendIcon className="h-3 w-3" />
              {stats.trendPercent > 0 ? '+' : ''}{stats.trendPercent}% vs vorige week
            </div>
          </CardContent>
        </Card>

        {/* Critical unresolved */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
              <AlertTriangle className="h-3.5 w-3.5" />
              Kritieke fouten
            </div>
            <p className={`text-2xl font-bold ${stats.criticalCount > 0 ? 'text-destructive' : 'text-foreground'}`}>
              {stats.criticalCount}
            </p>
            <p className="text-xs text-muted-foreground">Onopgelost</p>
          </CardContent>
        </Card>

        {/* Mini bar chart */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-2">
              <BarChart3 className="h-3.5 w-3.5" />
              Dagverloop (7d)
            </div>
            <div className="flex items-end gap-1 h-10">
              {stats.dailyCounts.map((count, i) => (
                <div
                  key={i}
                  className="flex-1 rounded-sm bg-destructive/70 transition-all"
                  style={{ height: `${Math.max((count / maxDaily) * 100, count > 0 ? 8 : 2)}%` }}
                  title={`${count} fouten`}
                />
              ))}
            </div>
            <div className="flex justify-between text-[10px] text-muted-foreground mt-1">
              <span>7d</span>
              <span>nu</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Top errors */}
      {stats.topErrors.length > 0 && (
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-3">
              <Repeat className="h-3.5 w-3.5" />
              Meest voorkomende fouten
            </div>
            <div className="space-y-2">
              {stats.topErrors.map((err, i) => (
                <div key={i} className="flex items-start justify-between gap-3">
                  <p className="text-xs font-mono text-foreground truncate flex-1">
                    {err.message}
                  </p>
                  <Badge variant="secondary" className="text-xs shrink-0">
                    {err.count}×
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
