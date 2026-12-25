import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Trophy, User } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface DriverLeaderboardEntry {
  driverId: string;
  name: string;
  rideCount: number;
  rank: number;
}

interface DriverLeaderboardProps {
  drivers: DriverLeaderboardEntry[];
}

export function DriverLeaderboard({ drivers }: DriverLeaderboardProps) {
  const { t } = useTranslation();

  if (drivers.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Trophy className="h-5 w-5 text-primary" />
            {t('manager.charts.topDrivers')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
            <User className="h-12 w-12 mb-2 opacity-50" />
            <p>{t('manager.charts.noRidesYet')}</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const maxRides = Math.max(...drivers.map((driver) => driver.rideCount), 1);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <Trophy className="h-5 w-5 text-primary" />
          {t('manager.charts.topDrivers')}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ol className="divide-y divide-border">
          {drivers.map((driver) => (
            <li key={driver.driverId} className="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold tabular-nums ${
                  driver.rank === 1 ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                }`}
              >
                {driver.rank}
              </span>
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="truncate font-medium">{driver.name}</p>
                  <p className="shrink-0 text-sm tabular-nums text-muted-foreground">
                    {t('manager.charts.ridesCount', { count: driver.rideCount })}
                  </p>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${Math.round((driver.rideCount / maxRides) * 100)}%` }}
                  />
                </div>
              </div>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}
