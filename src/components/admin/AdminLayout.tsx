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
  Wallet,
  LifeBuoy,
  Settings,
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
import { BillingSetupTab } from './tabs/BillingSetupTab';
import { BillingProviderTab } from './tabs/BillingProviderTab';
import apexLogo from '@/assets/apex-logo.png';

interface AdminLayoutProps {
  onLogout: () => void;
}

function FinancialTab() {
  const [tab, setTab] = useState('stripe');
  return (
    <Tabs value={tab} onValueChange={setTab} className="space-y-4">
      <TabsList className="flex flex-wrap h-auto">
        <TabsTrigger value="setup">Facturatie in orde brengen</TabsTrigger>
        <TabsTrigger value="stripe" className="flex items-center gap-2">
          <CreditCard className="h-4 w-4" /> Stripe &amp; Peppol
        </TabsTrigger>
        <TabsTrigger value="invoices" className="flex items-center gap-2">
          <FileText className="h-4 w-4" /> Facturen
        </TabsTrigger>
        <TabsTrigger value="provider" className="flex items-center gap-2">
          <Settings className="h-4 w-4" /> Provider
        </TabsTrigger>
      </TabsList>
      <TabsContent value="setup"><BillingSetupTab /></TabsContent>
      <TabsContent value="stripe"><StripeMonitoringTab /></TabsContent>
      <TabsContent value="invoices"><InvoicesTab /></TabsContent>
      <TabsContent value="provider"><BillingProviderTab /></TabsContent>
    </Tabs>
  );
}

function SupportTab() {
  const [tab, setTab] = useState('help');
  return (
    <Tabs value={tab} onValueChange={setTab} className="space-y-4">
      <TabsList>
        <TabsTrigger value="help" className="flex items-center gap-2">
          <HelpCircle className="h-4 w-4" /> Help
        </TabsTrigger>
        <TabsTrigger value="proactive" className="flex items-center gap-2">
          <Sparkles className="h-4 w-4" /> Proactief
        </TabsTrigger>
        <TabsTrigger value="voc" className="flex items-center gap-2">
          <Heart className="h-4 w-4" /> Voice of Customer
        </TabsTrigger>
      </TabsList>
      <TabsContent value="help"><AdminHelpTab /></TabsContent>
      <TabsContent value="proactive"><ProactiveHelpTab /></TabsContent>
      <TabsContent value="voc"><VoiceOfCustomerTab /></TabsContent>
    </Tabs>
  );
}

export function AdminLayout({ onLogout }: AdminLayoutProps) {
  const [activeTab, setActiveTab] = useState('dashboard');

  return (
    <div className="min-h-screen bg-background">
      <header className="dark border-b border-border bg-background text-foreground sticky top-0 z-50">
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
          <TabsList className="grid w-full grid-cols-5 lg:w-auto lg:inline-grid">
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
            <TabsTrigger value="financial" className="flex items-center gap-2">
              <Wallet className="h-4 w-4" />
              <span className="hidden sm:inline">Financieel</span>
            </TabsTrigger>
            <TabsTrigger value="support" className="flex items-center gap-2">
              <LifeBuoy className="h-4 w-4" />
              <span className="hidden sm:inline">Support</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="dashboard"><DashboardTab /></TabsContent>
          <TabsContent value="companies"><CompaniesTab /></TabsContent>
          <TabsContent value="monitoring"><MonitoringTab /></TabsContent>
          <TabsContent value="financial"><FinancialTab /></TabsContent>
          <TabsContent value="support"><SupportTab /></TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
