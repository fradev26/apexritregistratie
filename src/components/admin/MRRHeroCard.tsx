import { TrendingUp, TrendingDown, Minus, RefreshCw, CreditCard, Car, Building2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

interface MRRHeroCardProps {
  mrr: number;
  activeSubscriptions: number;
  totalVehicles: number;
  avgPerSubscription: number;
  trialingSubscriptions?: number;
  trialingMrr?: number;
  estimatedMrr?: number;
  pendingCompanies?: number;
  isLoading?: boolean;
  onRefresh?: () => void;
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('nl-BE', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function MRRHeroCard({
  mrr,
  activeSubscriptions,
  totalVehicles,
  avgPerSubscription,
  trialingSubscriptions = 0,
  trialingMrr = 0,
  estimatedMrr = 0,
  pendingCompanies = 0,
  isLoading = false,
  onRefresh,
}: MRRHeroCardProps) {
  if (isLoading) {
    return (
      <Card className="bg-gradient-to-br from-primary/10 via-primary/5 to-background border-primary/20">
        <CardContent className="p-8">
          <div className="text-center space-y-4">
            <Skeleton className="h-6 w-48 mx-auto" />
            <Skeleton className="h-16 w-64 mx-auto" />
            <div className="flex justify-center gap-8 pt-4">
              <Skeleton className="h-20 w-32" />
              <Skeleton className="h-20 w-32" />
              <Skeleton className="h-20 w-32" />
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  const totalMrr = mrr + estimatedMrr;
  const hasEstimated = estimatedMrr > 0;

  return (
    <Card className="bg-gradient-to-br from-primary/10 via-primary/5 to-background border-primary/20 overflow-hidden relative">
      {/* Subtle background pattern */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,hsl(var(--primary)/0.1)_0%,transparent_50%)]" />
      
      <CardContent className="p-8 relative">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-primary/20 flex items-center justify-center">
              <CreditCard className="h-4 w-4 text-primary" />
            </div>
            <span className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
              Maandelijkse Abonnementsinkomsten (MRR)
            </span>
          </div>
          {onRefresh && (
            <Button variant="ghost" size="sm" onClick={onRefresh} className="h-8 w-8 p-0">
              <RefreshCw className="h-4 w-4" />
            </Button>
          )}
        </div>

        {/* Main MRR Display */}
        <div className="text-center py-6">
          <div className="text-5xl md:text-6xl font-bold text-foreground tracking-tight">
            {formatCurrency(mrr)}
          </div>
          {trialingSubscriptions > 0 && (
            <div className="mt-2 flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <span>+{formatCurrency(trialingMrr)} na proefperiode</span>
              <span className="text-xs bg-sky-500/10 text-sky-600 px-2 py-0.5 rounded-full">
                {trialingSubscriptions} in proef
              </span>
            </div>
          )}
          {hasEstimated && (
            <div className="mt-2 flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <span>+{formatCurrency(estimatedMrr)} verwacht</span>
              <span className="text-xs bg-amber-500/10 text-amber-600 px-2 py-0.5 rounded-full">
                {pendingCompanies} in onboarding
              </span>
            </div>
          )}
        </div>

        {/* Stats Breakdown */}
        <div className="grid grid-cols-3 gap-4 pt-4 border-t border-border/50">
          <div className="text-center">
            <div className="flex items-center justify-center gap-1 mb-1">
              <Building2 className="h-4 w-4 text-primary" />
            </div>
            <div className="text-2xl font-bold text-foreground">{activeSubscriptions}</div>
            <div className="text-xs text-muted-foreground">Actieve Stripe-abonnementen</div>
          </div>
          <div className="text-center border-x border-border/50">
            <div className="flex items-center justify-center gap-1 mb-1">
              <Car className="h-4 w-4 text-primary" />
            </div>
            <div className="text-2xl font-bold text-foreground">{totalVehicles}</div>
            <div className="text-xs text-muted-foreground">Voertuigen Geabonneerd</div>
          </div>
          <div className="text-center">
            <div className="flex items-center justify-center gap-1 mb-1">
              <TrendingUp className="h-4 w-4 text-primary" />
            </div>
            <div className="text-2xl font-bold text-foreground">{formatCurrency(avgPerSubscription)}</div>
            <div className="text-xs text-muted-foreground">Gem. per Abonnement</div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
