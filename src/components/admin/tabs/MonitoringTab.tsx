import { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ShieldCheck, Bug, Plug } from 'lucide-react';
import { ComplianceTab } from './ComplianceTab';
import { ErrorLogsTab } from './ErrorLogsTab';
import { ApiInsightsTab } from './ApiInsightsTab';

export function MonitoringTab() {
  const [activeSubTab, setActiveSubTab] = useState('compliance');

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <ShieldCheck className="h-6 w-6 text-primary" />
          Platform Monitoring
        </h2>
        <p className="text-muted-foreground">Compliance, foutmeldingen en API-activiteit in één overzicht</p>
      </div>

      <Tabs value={activeSubTab} onValueChange={setActiveSubTab}>
        <TabsList>
          <TabsTrigger value="compliance" className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4" />
            Compliance
          </TabsTrigger>
          <TabsTrigger value="errors" className="flex items-center gap-2">
            <Bug className="h-4 w-4" />
            Foutmeldingen
          </TabsTrigger>
          <TabsTrigger value="api" className="flex items-center gap-2">
            <Plug className="h-4 w-4" />
            API Insights
          </TabsTrigger>
        </TabsList>

        <TabsContent value="compliance">
          <ComplianceTab />
        </TabsContent>

        <TabsContent value="errors">
          <ErrorLogsTab />
        </TabsContent>

        <TabsContent value="api">
          <ApiInsightsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
