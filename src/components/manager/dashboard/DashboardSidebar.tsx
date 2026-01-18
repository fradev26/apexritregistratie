import { LayoutDashboard, Route, Users, Car, Link2, Settings, LogOut } from 'lucide-react';
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
  useSidebar,
} from '@/components/ui/sidebar';
import { Button } from '@/components/ui/button';
import apexLogo from '@/assets/apex-logo.png';

interface DashboardSidebarProps {
  activeView: string;
  onViewChange: (view: string) => void;
  companyName?: string;
  onLogout: () => void;
}

const menuItems = [
  { id: 'home', title: 'Overzicht', icon: LayoutDashboard },
  { id: 'rides', title: 'Ritten', icon: Route },
  { id: 'drivers', title: 'Chauffeurs', icon: Users },
  { id: 'vehicles', title: 'Voertuigen', icon: Car },
  { id: 'assignments', title: 'Toewijzingen', icon: Link2 },
  { id: 'settings', title: 'Instellingen', icon: Settings },
];

export function DashboardSidebar({ activeView, onViewChange, companyName, onLogout }: DashboardSidebarProps) {
  const { state } = useSidebar();
  const isCollapsed = state === 'collapsed';

  return (
    <Sidebar collapsible="icon" className="border-r border-border">
      <SidebarHeader className="border-b border-border p-4 pt-safe">
        <div className="flex items-center gap-3">
          <img src={apexLogo} alt="APEX Tracker" className="h-8 w-8 shrink-0" />
          {!isCollapsed && (
            <div className="flex flex-col overflow-hidden">
              <span className="font-bold text-primary truncate">APEX Tracker</span>
              {companyName && (
                <span className="text-xs text-muted-foreground truncate">{companyName}</span>
              )}
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Menu</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {menuItems.map((item) => (
                <SidebarMenuItem key={item.id}>
                  <SidebarMenuButton
                    onClick={() => onViewChange(item.id)}
                    isActive={activeView === item.id}
                    tooltip={item.title}
                    className="cursor-pointer"
                  >
                    <item.icon className="h-4 w-4" />
                    <span>{item.title}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-border p-4">
        <Button 
          variant="ghost" 
          onClick={onLogout} 
          className="w-full justify-start gap-2"
        >
          <LogOut className="h-4 w-4" />
          {!isCollapsed && <span>Uitloggen</span>}
        </Button>
      </SidebarFooter>
    </Sidebar>
  );
}
