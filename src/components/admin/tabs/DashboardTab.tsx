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
  Euro
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { StatCard } from '../StatCard';
import { useAdminStats, calculateTrend } from '@/hooks/useAdminStats';
import { Skeleton } from '@/components/ui/skeleton';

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
  const { data: stats, isLoading, error } = useAdminStats();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Executive Snapshot</h2>
          <p className="text-muted-foreground">Platform overzicht in één oogopslag</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(8)].map((_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !stats) {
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

  // Calculate conversion rate (registrations to companies)
  const conversionRate = stats.registrations_30d > 0
    ? Math.round((stats.total_companies / stats.registrations_30d) * 100)
    : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-foreground">Executive Snapshot</h2>
        <p className="text-muted-foreground">Platform overzicht in één oogopslag</p>
      </div>

      {/* Primary KPIs */}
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

      {/* Secondary KPIs */}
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

      {/* Revenue Overview */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Euro className="h-5 w-5 text-primary" />
            Omzet Overzicht
          </CardTitle>
          <CardDescription>Platform omzet per periode (gebaseerd op ritkosten)</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Vandaag"
              value={formatCurrency(stats.revenue_24h)}
              icon={Euro}
            />
            <StatCard
              title="Afgelopen 7 dagen"
              value={formatCurrency(stats.revenue_7d)}
              icon={Euro}
              change={revenueTrend7d.change}
              trend={revenueTrend7d.trend}
              description="vs vorige week"
            />
            <StatCard
              title="Afgelopen 30 dagen"
              value={formatCurrency(stats.revenue_30d)}
              icon={Euro}
              change={revenueTrend30d.change}
              trend={revenueTrend30d.trend}
              description="vs vorige maand"
            />
            <StatCard
              title="Afgelopen 365 dagen"
              value={formatCurrency(stats.revenue_365d)}
              icon={Euro}
            />
          </div>
        </CardContent>
      </Card>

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
