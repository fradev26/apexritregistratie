import { useState } from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { Target, LayoutDashboard, Kanban, Settings, LogOut, PhoneCall, StickyNote } from "lucide-react";
import CrmDashboardTab from "./tabs/CrmDashboardTab";
import CrmPipelineTab from "./tabs/CrmPipelineTab";
import CrmSettingsTab from "./tabs/CrmSettingsTab";
import CrmCallBlockTab from "./tabs/CrmCallBlockTab";
import CrmNotesTab from "./tabs/CrmNotesTab";
import type { AppRole } from "@/contexts/AuthContext";

interface CrmLayoutProps {
  role: AppRole;
}

export default function CrmLayout({ role }: CrmLayoutProps) {
  const [activeTab, setActiveTab] = useState("dashboard");
  const navigate = useNavigate();

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/crm/login");
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Target className="h-5 w-5 text-primary" />
          <h1 className="font-semibold text-lg">Sales CRM</h1>
        </div>
        <Button variant="ghost" size="sm" onClick={handleLogout}>
          <LogOut className="h-4 w-4 mr-1" />
          Uitloggen
        </Button>
      </header>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <div className="border-b bg-card px-4">
          <TabsList className="bg-transparent h-auto p-0 gap-1">
            <TabsTrigger value="dashboard" className="data-[state=active]:bg-muted rounded-b-none px-4 py-2 gap-1.5">
              <LayoutDashboard className="h-4 w-4" />
              Dashboard
            </TabsTrigger>
            <TabsTrigger value="pipeline" className="data-[state=active]:bg-muted rounded-b-none px-4 py-2 gap-1.5">
              <Kanban className="h-4 w-4" />
              Leads
            </TabsTrigger>
            <TabsTrigger value="callblock" className="data-[state=active]:bg-muted rounded-b-none px-4 py-2 gap-1.5">
              <PhoneCall className="h-4 w-4" />
              Belblok
            </TabsTrigger>
            <TabsTrigger value="notes" className="data-[state=active]:bg-muted rounded-b-none px-4 py-2 gap-1.5">
              <StickyNote className="h-4 w-4" />
              Notities
            </TabsTrigger>
            {role === "platform_admin" && (
              <TabsTrigger value="settings" className="data-[state=active]:bg-muted rounded-b-none px-4 py-2 gap-1.5">
                <Settings className="h-4 w-4" />
                Instellingen
              </TabsTrigger>
            )}
          </TabsList>
        </div>

        <div className="p-4 md:p-6 max-w-[1600px] mx-auto">
          <TabsContent value="dashboard" className="mt-0">
            <CrmDashboardTab />
          </TabsContent>
          <TabsContent value="pipeline" className="mt-0">
            <CrmPipelineTab />
          </TabsContent>
          <TabsContent value="callblock" className="mt-0">
            <CrmCallBlockTab />
          </TabsContent>
          <TabsContent value="notes" className="mt-0">
            <CrmNotesTab />
          </TabsContent>
          {role === "platform_admin" && (
            <TabsContent value="settings" className="mt-0">
              <CrmSettingsTab />
            </TabsContent>
          )}
        </div>
      </Tabs>
    </div>
  );
}
