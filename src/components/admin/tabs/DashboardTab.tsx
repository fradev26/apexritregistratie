import { 
  Users, 
  Building2, 
  Car, 
  Route, 
  Clock, 
  TrendingUp,
  FileText,
  Plug,
  CreditCard,
  CheckCircle2,
  Euro,
  AlertCircle
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { StatCard } from '../StatCard';
import { MRRHeroCard } from '../MRRHeroCard';
import { useAdminStats, calculateTrend } from '@/hooks/useAdminStats';
import { useSubscriptionStats } from '@/hooks/useSubscriptionStats';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';

// Helper function to format currency
function formatCurrency(value: number): string {
  return new Intl.NumberFormat('nl-BE', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

export function DashboardTab() {
  const { data: stats, isLoading: statsLoading, error: statsError } = useAdminStats();
  const { 
    stats: subStats, 
    isLoading: subLoading, 
    error: subError,
    refetch: refetchSubs 
  } = useSubscriptionStats();

  const isLoading = statsLoading;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Executive Snapshot</h2>
          <p className="text-muted-foreground">Platform overzicht in één oogopslag</p>
        </div>
        <Skeleton className="h-48" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(8)].map((_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      </div>
    );
  }

  if (statsError || !stats) {
    return (
      <div className="text-center py-8">
        <p className="text-destructive">Fout bij laden statistieken</p>
      </div>
    );
  }

  const registrationTrend = calculateTrend(stats.registrations_7d, stats.registrations_prev_7d);
  const revenueTrend7d = calculateTrend(stats.revenue_7d, stats.revenue_prev_7d);
  const revenueTrend30d = calculateTrend(stats.revenue_30d, stats.revenue_prev_30d);
  
  // Calculate activation rate
  const activationRate = stats.total_companies > 0 
    ? Math.round((stats.companies_with_api / stats.total_companies) * 100) 
    : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-foreground">Executive Snapshot</h2>
        <p className="text-muted-foreground">Platform overzicht in één oogopslag</p>
      </div>

      {/* MRR Hero Card - Central Focus */}
      <MRRHeroCard
        mrr={subStats?.mrr ?? 0}
        activeSubscriptions={subStats?.active_subscriptions ?? 0}
        totalVehicles={subStats?.total_vehicles ?? 0}
        avgPerSubscription={subStats?.avg_per_subscription ?? 0}
        estimatedMrr={subStats?.estimated_mrr ?? 0}
        pendingCompanies={subStats?.pending_companies ?? 0}
        isLoading={subLoading}
        onRefresh={refetchSubs}
      />

      {subError && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Kon abonnementsdata niet laden: {subError}
          </AlertDescription>
        </Alert>
      )}

      {/* Tier Breakdown (if available) */}
      {subStats?.tier_breakdown && Object.keys(subStats.tier_breakdown).length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Abonnementen per Tier</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {Object.entries(subStats.tier_breakdown).map(([tier, data]) => (
                <div key={tier} className="p-3 rounded-lg bg-muted/50">
                  <div className="text-sm font-medium text-foreground">{tier}</div>
                  <div className="text-xl font-bold text-primary">{formatCurrency(data.revenue)}</div>
                  <div className="text-xs text-muted-foreground">
                    {data.count} abonnementen · {data.vehicles} voertuigen
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Primary KPIs - Registration & Activation */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Nieuwe registraties (7d)"
          value={stats.registrations_7d}
          change={registrationTrend.change}
          trend={registrationTrend.trend}
          icon={FileText}
          description={`${stats.registrations_24h} vandaag`}
        />
        <StatCard
          title="Wachtende aanvragen"
          value={stats.pending_registrations}
          icon={Clock}
          trend={stats.pending_registrations > 5 ? 'down' : 'neutral'}
        />
        <StatCard
          title="Activatiegraad"
          value={`${activationRate}%`}
          icon={Plug}
          description="Met Chiron API"
          trend={activationRate > 50 ? 'up' : activationRate < 30 ? 'down' : 'neutral'}
        />
        <StatCard
          title="Gem. activatietijd"
          value={`${stats.avg_activation_days.toFixed(1)} dagen`}
          icon={TrendingUp}
          description="Tot onboarding compleet"
        />
      </div>

      {/* Secondary KPIs - Companies & Subscriptions */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Actieve bedrijven"
          value={stats.active_companies}
          icon={Building2}
          description={`${stats.total_companies} totaal`}
        />
        <StatCard
          title="Met abonnement"
          value={stats.companies_with_plan}
          icon={CreditCard}
          description={`${Math.round((stats.companies_with_plan / Math.max(stats.total_companies, 1)) * 100)}% van totaal`}
        />
        <StatCard
          title="Onboarding compleet"
          value={stats.companies_onboarding_complete}
          icon={CheckCircle2}
          description={`${Math.round((stats.companies_onboarding_complete / Math.max(stats.total_companies, 1)) * 100)}% conversion`}
        />
        <StatCard
          title="Totaal ritten (7d)"
          value={stats.rides_7d}
          icon={Route}
          description={`${stats.rides_24h} vandaag`}
        />
      </div>

      {/* Two Column Layout: Funnel + Revenue */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Funnel Overview */}
        <Card>
          <CardHeader>
            <CardTitle>Funnel Performance</CardTitle>
            <CardDescription>Van registratie tot actief betalend account</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <FunnelStep 
                label="Registraties (30d)" 
                value={stats.registrations_30d} 
                percentage={100}
              />
              <FunnelStep 
                label="Bedrijf aangemaakt" 
                value={stats.total_companies} 
                percentage={stats.registrations_30d > 0 ? Math.round((stats.total_companies / stats.registrations_30d) * 100) : 0}
              />
              <FunnelStep 
                label="API gekoppeld" 
                value={stats.companies_with_api} 
                percentage={stats.total_companies > 0 ? Math.round((stats.companies_with_api / stats.total_companies) * 100) : 0}
              />
              <FunnelStep 
                label="Abonnement gekozen" 
                value={stats.companies_with_plan} 
                percentage={stats.total_companies > 0 ? Math.round((stats.companies_with_plan / stats.total_companies) * 100) : 0}
              />
              <FunnelStep 
                label="Onboarding voltooid" 
                value={stats.companies_onboarding_complete} 
                percentage={stats.total_companies > 0 ? Math.round((stats.companies_onboarding_complete / stats.total_companies) * 100) : 0}
              />
            </div>
          </CardContent>
        </Card>

        {/* Ride Revenue Overview */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Euro className="h-5 w-5 text-primary" />
              Rit Omzet
            </CardTitle>
            <CardDescription>Platform omzet uit ritten per periode</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                <span className="text-sm text-muted-foreground">Vandaag</span>
                <span className="text-lg font-bold">{formatCurrency(stats.revenue_24h)}</span>
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                <div>
                  <span className="text-sm text-muted-foreground">Afgelopen 7 dagen</span>
                  {revenueTrend7d.change !== 0 && (
                    <span className={`ml-2 text-xs ${revenueTrend7d.trend === 'up' ? 'text-green-500' : 'text-red-500'}`}>
                      {revenueTrend7d.change > 0 ? '+' : ''}{revenueTrend7d.change}%
                    </span>
                  )}
                </div>
                <span className="text-lg font-bold">{formatCurrency(stats.revenue_7d)}</span>
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                <div>
                  <span className="text-sm text-muted-foreground">Afgelopen 30 dagen</span>
                  {revenueTrend30d.change !== 0 && (
                    <span className={`ml-2 text-xs ${revenueTrend30d.trend === 'up' ? 'text-green-500' : 'text-red-500'}`}>
                      {revenueTrend30d.change > 0 ? '+' : ''}{revenueTrend30d.change}%
                    </span>
                  )}
                </div>
                <span className="text-lg font-bold">{formatCurrency(stats.revenue_30d)}</span>
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                <span className="text-sm text-muted-foreground">Afgelopen 365 dagen</span>
                <span className="text-lg font-bold">{formatCurrency(stats.revenue_365d)}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Asset Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard
          title="Voertuigen"
          value={stats.total_vehicles}
          icon={Car}
        />
        <StatCard
          title="Chauffeurs"
          value={stats.total_drivers}
          icon={Users}
        />
        <StatCard
          title="Totaal ritten"
          value={stats.total_rides}
          icon={Route}
        />
      </div>
    </div>
  );
}

interface FunnelStepProps {
  label: string;
  value: number;
  percentage: number;
}

function FunnelStep({ label, value, percentage }: FunnelStepProps) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm">
        <span className="text-foreground">{label}</span>
        <span className="text-muted-foreground">{value} ({percentage}%)</span>
      </div>
      <div className="h-2 bg-muted rounded-full overflow-hidden">
        <div 
          className="h-full bg-primary rounded-full transition-all duration-500"
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}
