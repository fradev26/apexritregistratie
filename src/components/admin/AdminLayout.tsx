import { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import {
  LayoutDashboard,
  Building2,
  ShieldCheck,
  HelpCircle,
  FileText,
  LogOut,
  Heart,
  Sparkles,
  CreditCard,
} from 'lucide-react';
import { ThemeToggle } from '@/components/ThemeToggle';
import { DashboardTab } from './tabs/DashboardTab';
import { CompaniesTab } from './tabs/CompaniesTab';
import { MonitoringTab } from './tabs/MonitoringTab';
import { AdminHelpTab } from './tabs/AdminHelpTab';
import { InvoicesTab } from './tabs/InvoicesTab';
import { VoiceOfCustomerTab } from './tabs/VoiceOfCustomerTab';
import { ProactiveHelpTab } from './tabs/ProactiveHelpTab';
import { StripeMonitoringTab } from './tabs/StripeMonitoringTab';
import apexLogo from '@/assets/apex-logo.png';

interface AdminLayoutProps {
  onLogout: () => void;
}

export function AdminLayout({ onLogout }: AdminLayoutProps) {
  const [activeTab, setActiveTab] = useState('dashboard');

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card sticky top-0 z-50">
        <div className="container mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src={apexLogo} alt="APEX Tracker" className="h-8 w-8" />
            <div>
              <h1 className="text-lg font-bold text-foreground whitespace-nowrap">APEX Tracker Admin</h1>
              <p className="text-xs text-muted-foreground">Platform Beheer</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button variant="ghost" size="sm" onClick={onLogout}>
              <LogOut className="h-4 w-4 mr-2" />
              Uitloggen
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-8 lg:w-auto lg:inline-grid">
            <TabsTrigger value="dashboard" className="flex items-center gap-2">
              <LayoutDashboard className="h-4 w-4" />
              <span className="hidden sm:inline">Dashboard</span>
            </TabsTrigger>
            <TabsTrigger value="companies" className="flex items-center gap-2">
              <Building2 className="h-4 w-4" />
              <span className="hidden sm:inline">Bedrijven</span>
            </TabsTrigger>
            <TabsTrigger value="monitoring" className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4" />
              <span className="hidden sm:inline">Monitoring</span>
            </TabsTrigger>
            <TabsTrigger value="proactive" className="flex items-center gap-2">
              <Sparkles className="h-4 w-4" />
              <span className="hidden sm:inline">Proactief</span>
            </TabsTrigger>
            <TabsTrigger value="voc" className="flex items-center gap-2">
              <Heart className="h-4 w-4" />
              <span className="hidden sm:inline">Voice of Customer</span>
            </TabsTrigger>
            <TabsTrigger value="invoices" className="flex items-center gap-2">
              <FileText className="h-4 w-4" />
              <span className="hidden sm:inline">Facturen</span>
            </TabsTrigger>
            <TabsTrigger value="stripe" className="flex items-center gap-2">
              <CreditCard className="h-4 w-4" />
              <span className="hidden sm:inline">Stripe &amp; Peppol</span>
            </TabsTrigger>
            <TabsTrigger value="help" className="flex items-center gap-2">
              <HelpCircle className="h-4 w-4" />
              <span className="hidden sm:inline">Help</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="dashboard">
            <DashboardTab />
          </TabsContent>

          <TabsContent value="companies">
            <CompaniesTab />
          </TabsContent>

          <TabsContent value="monitoring">
            <MonitoringTab />
          </TabsContent>

          <TabsContent value="proactive">
            <ProactiveHelpTab />
          </TabsContent>

          <TabsContent value="voc">
            <VoiceOfCustomerTab />
          </TabsContent>

          <TabsContent value="invoices">
            <InvoicesTab />
          </TabsContent>

          <TabsContent value="stripe">
            <StripeMonitoringTab />
          </TabsContent>

          <TabsContent value="help">
            <AdminHelpTab />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
