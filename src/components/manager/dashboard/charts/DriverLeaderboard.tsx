import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Trophy, Medal, Award, User } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface DriverLeaderboardEntry {
  driverId: string;
  name: string;
  rideCount: number;
  totalRevenue: number;
  rank: number;
}

interface DriverLeaderboardProps {
  drivers: DriverLeaderboardEntry[];
}

function getRankIcon(rank: number) {
  switch (rank) {
    case 1:
      return <Trophy className="h-5 w-5 text-yellow-500" />;
    case 2:
      return <Medal className="h-5 w-5 text-gray-400" />;
    case 3:
      return <Award className="h-5 w-5 text-amber-600" />;
    default:
      return <span className="w-5 h-5 flex items-center justify-center text-sm text-muted-foreground font-medium">{rank}</span>;
  }
}

function getRankBadge(rank: number) {
  switch (rank) {
    case 1:
      return 'bg-yellow-500/10 border-yellow-500/20';
    case 2:
      return 'bg-gray-500/10 border-gray-500/20';
    case 3:
      return 'bg-amber-500/10 border-amber-500/20';
    default:
      return 'bg-muted/50 border-border';
  }
}

export function DriverLeaderboard({ drivers }: DriverLeaderboardProps) {
  const { t } = useTranslation();

  if (drivers.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Trophy className="h-5 w-5" />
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

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <Trophy className="h-5 w-5" />
          {t('manager.charts.topDrivers')}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {drivers.map((driver) => (
            <div
              key={driver.driverId}
              className={`flex items-center gap-4 p-3 rounded-lg border ${getRankBadge(driver.rank)}`}
            >
              <div className="flex items-center justify-center w-8">
                {getRankIcon(driver.rank)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium truncate">{driver.name}</p>
                <p className="text-sm text-muted-foreground">
                  {t('manager.charts.ridesCount', { count: driver.rideCount })}
                </p>
              </div>
              <div className="text-right">
                <p className="font-semibold text-green-600">
                  €{driver.totalRevenue.toFixed(2)}
                </p>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
