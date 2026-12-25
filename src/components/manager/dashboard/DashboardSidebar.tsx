import { LayoutDashboard, Route, Users, Car, Link2, Plug, Settings, LogOut, Radio, Contact, Globe, Calculator, CreditCard } from 'lucide-react';
import { useTranslation } from 'react-i18next';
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
import { FeedbackButton } from '@/components/feedback/FeedbackButton';

interface DashboardSidebarProps {
  activeView: string;
  onViewChange: (view: string) => void;
  companyName?: string;
  onLogout: () => void;
  hideApi?: boolean;
}

export function DashboardSidebar({ activeView, onViewChange, companyName, onLogout, hideApi = false }: DashboardSidebarProps) {
  const { t } = useTranslation();
  const { state } = useSidebar();
  const isCollapsed = state === 'collapsed';

  const menuItems = [
    { id: 'home', title: t('manager.layout.menu.overview'), icon: LayoutDashboard },
    { id: 'dispatch', title: t('manager.layout.menu.dispatch'), icon: Radio },
    { id: 'rides', title: t('manager.layout.menu.rides'), icon: Route },
    { id: 'customers', title: t('manager.layout.menu.customers'), icon: Contact },
    { id: 'drivers', title: t('manager.layout.menu.drivers'), icon: Users },
    { id: 'vehicles', title: t('manager.layout.menu.vehicles'), icon: Car },
    { id: 'assignments', title: t('manager.layout.menu.assignments'), icon: Link2 },
    { id: 'api', title: t('manager.layout.menu.api'), icon: Plug },
    { id: 'booking', title: 'Online boekingen', icon: Globe },
    { id: 'pricing', title: t('manager.layout.menu.pricing'), icon: Calculator },
    { id: 'billing', title: t('manager.layout.menu.billing'), icon: CreditCard },
    { id: 'settings', title: t('manager.layout.menu.settings'), icon: Settings },
  ];

  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border">
      <SidebarHeader className="border-b border-sidebar-border p-4 pt-safe">
        <div className="flex items-center gap-3">
          <img src={apexLogo} alt="APEX Tracker" className="h-8 w-8 shrink-0" />
          {!isCollapsed && (
            <div className="flex flex-col overflow-hidden">
              <span className="font-bold text-white whitespace-nowrap">APEX Tracker</span>
              {companyName && (
                <span className="text-xs text-sidebar-foreground truncate">{companyName}</span>
              )}
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>{t('manager.layout.menuLabel')}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {menuItems.filter((item) => !(hideApi && item.id === 'api')).map((item) => (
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

      <SidebarFooter className="border-t border-sidebar-border p-4 space-y-1">
        <FeedbackButton variant="sidebar" />
        <Button
          variant="ghost"
          onClick={onLogout}
          className="w-full justify-start gap-2 rounded-md hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
        >
          <LogOut className="h-4 w-4" />
          {!isCollapsed && <span>{t('common.logout')}</span>}
        </Button>
      </SidebarFooter>
    </Sidebar>
  );
}
