import { useMemo, useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Activity, AlertTriangle, Building2, Bug, TestTube } from 'lucide-react';
import { StatCard } from '../../StatCard';
import { CompaniesOverviewTable } from './CompaniesOverviewTable';
import { ErrorLogTable } from './ErrorLogTable';
import { TestRidesTable } from './TestRidesTable';
import { CompanyApiDrawer } from './CompanyApiDrawer';
import { useAdminApiOverview, type AdminApiOverviewRow } from '@/hooks/useAdminApiOverview';
import { ChironOutboxAttention } from '@/components/shared/ChironOutboxAttention';
import { ChironComplianceTable } from './ChironComplianceTable';

export function ApiComplianceTab() {
  const { data } = useAdminApiOverview();
  const [selected, setSelected] = useState<AdminApiOverviewRow | null>(null);

  const stats = useMemo(() => {
    const rows = data ?? [];
    return {
      totalCompanies: rows.length,
      ridesToday: rows.reduce((sum, r) => sum + (r.rides_24h || 0), 0),
      errorsWeek: rows.reduce((sum, r) => sum + (r.errors_7d || 0), 0),
      companiesWithErrors: rows.filter((r) => r.errors_7d > 0).length,
    };
  }, [data]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard title="Klanten met API" value={stats.totalCompanies} icon={Building2} trend="neutral" />
        <StatCard title="Ritten (24u)" value={stats.ridesToday} icon={Activity} trend="neutral" />
        <StatCard
          title="Fouten (7d)"
          value={stats.errorsWeek}
          icon={AlertTriangle}
          trend={stats.errorsWeek > 0 ? 'down' : 'neutral'}
        />
        <StatCard
          title="Klanten met fouten"
          value={stats.companiesWithErrors}
          icon={AlertTriangle}
          trend={stats.companiesWithErrors > 0 ? 'down' : 'neutral'}
        />
      </div>

      <ChironComplianceTable />

      <ChironOutboxAttention />


      <Tabs defaultValue="companies">
        <TabsList>
          <TabsTrigger value="companies" className="flex items-center gap-2">
            <Building2 className="h-4 w-4" /> Klanten
          </TabsTrigger>
          <TabsTrigger value="errors" className="flex items-center gap-2">
            <Bug className="h-4 w-4" /> Foutlogboek
          </TabsTrigger>
          <TabsTrigger value="tests" className="flex items-center gap-2">
            <TestTube className="h-4 w-4" /> Testritten
          </TabsTrigger>
        </TabsList>

        <TabsContent value="companies" className="mt-4">
          <CompaniesOverviewTable onSelect={setSelected} />
        </TabsContent>
        <TabsContent value="errors" className="mt-4">
          <ErrorLogTable />
        </TabsContent>
        <TabsContent value="tests" className="mt-4">
          <TestRidesTable />
        </TabsContent>
      </Tabs>

      <CompanyApiDrawer
        company={selected}
        open={!!selected}
        onClose={() => setSelected(null)}
      />
    </div>
  );
}
