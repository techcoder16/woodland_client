import React, { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";

import {
  SidebarProvider,
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarInset,
  SidebarFooter,
  SidebarRail,
} from "@/components/ui/sidebar";
import { Header } from "./Header";
import { ThemeToggle } from "./ThemeToggle";
import {
  Building2,
  CircleUser,
  LayoutDashboard,
  LogOut,
  Settings,
  Users2,
  Wallet,
  Shield,
  Wrench,
  ChevronDown,
  KeyRound,
  ShieldCheck,
  ClipboardList,
  ClipboardCheck,
  FileBadge,
  Mail,
} from "lucide-react";
import { Button } from "../ui/button";
import logo from "@/assets/logo.png";
import { useMaintenanceSummary } from "@/components/maintenance/useMaintenanceSummary";

// Maintenance pages that live under /maintenance/ but are not a single job
// (/maintenance/:id). "Jobs" stays highlighted for the job list, visits and job pages.
const MAINTENANCE_SUB_ROUTES = ["/maintenance/chase-up"];

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  const { isAuthenticated, logout, isAdmin, canAccess, canManageIncomingPayments, canViewCompliance } = useAuth();
  const canSeeMaintenance = !!isAdmin || canAccess("/maintenance");
  const { summary: maintenanceSummary } = useMaintenanceSummary(isAuthenticated && canSeeMaintenance);
  // Incoming payments go by role (Super User / Admin / Finance), every other
  // route by per-screen permission.
  const canSee = (path: string) =>
    path.startsWith("/finance/incoming-payments") ? canManageIncomingPayments : canAccess(path);
  const navigate = useNavigate();
  const location = useLocation();
  const financeActive = location.pathname.startsWith("/finance/") || location.pathname.startsWith("/transaction");
  const [financeOpen, setFinanceOpen] = useState(financeActive);
  const maintenanceActive =
    location.pathname.startsWith("/maintenance") || location.pathname.startsWith("/contractors");
  const [maintenanceOpen, setMaintenanceOpen] = useState(maintenanceActive);
  const settingsActive = location.pathname.startsWith("/settings") || location.pathname.startsWith("/council-customers");
  const [settingsOpen, setSettingsOpen] = useState(settingsActive);

  if (!isAuthenticated) {
    return <Navigate to="/" />;
  }

  // Routes considered part of the Finance group (kept in sync with the
  // sub-items rendered below). Used so the parent "Finance" row itself
  // shows up whenever the user can access at least one child route.
  const financeRoutes = [
    "/finance/landlord-payments",
    "/finance/landlord-payments/new",
    "/finance/landlord-transactions",
    "/finance/landlord-transactions/new",
    "/finance/woodland-ocr",
    "/finance/incoming-payments",
    "/finance/incoming-payments/new",
  ];

  // Define all possible menu items with their routes
  const allMenuItems = [
    { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
    { label: "Properties", path: "/properties", icon: Building2 },
    { label: "Occupancy", path: "/occupancy", icon: KeyRound },
    { label: "Landlords", path: "/vendors", icon: Users2 },
    { label: "Landlord Mails", path: "/landlord-mails", icon: Mail },
    { label: "Maintenance", path: "/maintenance", icon: Wrench },
    { label: "Finance", path: "/finance/landlord-payments", icon: Wallet },
    { label: "Inspections", path: "/inspections", icon: ClipboardCheck },
    { label: "Compliance", path: "/compliance", icon: ShieldCheck },
    { label: "Licences", path: "/licences", icon: FileBadge },
    { label: "Occupiers", path: "/tenants", icon: CircleUser },
    { label: "Settings", path: "/settings", icon: Settings },
  ];

  // Filter menu items based on user permissions
  const menuItems = allMenuItems.filter(item => {
    // Admin can see everything
    if (isAdmin) return true;

    // Compliance goes by role (Super User / Admin), not screen permission.
    if (item.label === "Compliance" || item.label === "Inspections" || item.label === "Licences") return canViewCompliance;

    // Maintenance holds the Jobs and Contractors tabs.
    if (item.label === "Maintenance") {
      return canAccess("/maintenance") || canAccess("/contractors");
    }

    // The Finance parent row shows if the user has access to any child route
    if (item.label === "Finance") {
      return financeRoutes.some(route => canSee(route));
    }

    // Landlord mail shares the Landlords permission, as its route does.
    if (item.label === "Landlord Mails") return canAccess("/vendors");

    // Regular users can only see items they have permission for
    return canAccess(item.path);
  });

  // Add admin menu item if user is admin
  if (isAdmin) {
    menuItems.push({ label: "Admin Panel", path: "/admin", icon: Shield });
  }

  return (
    <SidebarProvider defaultOpen={true}>
      <Sidebar variant="inset" className="border-r border-border/70">
        {/* Logo */}
        <SidebarHeader className="flex items-center justify-center py-5 border-b border-border/70">
          <div
            onClick={() => navigate("/dashboard")}
            className="flex items-center gap-2 cursor-pointer"
          >
            <img src={logo} alt="logo" className="h-8 w-auto" />
          </div>
        </SidebarHeader>

        {/* Menu */}
        <SidebarContent>
          <SidebarMenu className="px-2 mt-4 space-y-0.5">
            {menuItems.map(({ label, path, icon: Icon }) => {
              if (label === "Settings") {
                const settingsItems = [
                  { label: "General", path: "/settings" },
                  { label: "Councils", path: "/council-customers" },
                ].filter((item) => isAdmin || item.path === "/settings" || canAccess(item.path));
                return (
                  <React.Fragment key={path}>
                    <SidebarMenuItem>
                      <SidebarMenuButton
                        onClick={() => { setSettingsOpen((open) => !open); if (!settingsActive) navigate("/settings"); }}
                        isActive={settingsActive}
                        className={`group flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-all duration-150 ${settingsActive ? "bg-primary/10 text-primary font-medium" : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"}`}
                      >
                        <Icon className="w-[18px] h-[18px]" />
                        <span>Settings</span>
                        <ChevronDown className={`ml-auto h-4 w-4 transition-transform ${settingsOpen ? "rotate-180" : ""}`} />
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                    {settingsOpen && settingsItems.map((item) => {
                      const childActive = location.pathname === item.path || location.pathname.startsWith(`${item.path}/`);
                      return (
                        <SidebarMenuItem key={item.path}>
                          <SidebarMenuButton
                            onClick={() => navigate(item.path)}
                            isActive={childActive}
                            className={`ml-5 flex items-center rounded-lg px-3 py-2 text-xs ${childActive ? "bg-primary/10 text-primary font-medium" : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"}`}
                          >
                            <span>{item.label}</span>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      );
                    })}
                  </React.Fragment>
                );
              }
              if (label === "Maintenance") {
                // Jobs and Chase Up share the /maintenance permission; Contractors has its own.
                const maintenanceItems: { label: string; path: string; perm: string; icon: typeof ClipboardList; badge?: number }[] = [
                  { label: "Jobs", path: "/maintenance", perm: "/maintenance", icon: ClipboardList },
                  { label: "Chase Up", path: "/maintenance/chase-up", perm: "/maintenance", icon: Wrench, badge: maintenanceSummary?.chaseUp ?? 0 },
                  { label: "Contractors", path: "/contractors", perm: "/contractors", icon: Users2 },
                ].filter((item) => isAdmin || canAccess(item.perm));
                const isMaintenanceChildActive = (itemPath: string) => {
                  if (itemPath === "/maintenance") {
                    if (location.pathname === "/maintenance") return true;
                    return location.pathname.startsWith("/maintenance/") &&
                      !MAINTENANCE_SUB_ROUTES.some((r) => location.pathname === r || location.pathname.startsWith(`${r}/`));
                  }
                  return location.pathname === itemPath || location.pathname.startsWith(`${itemPath}/`);
                };
                const maintenanceHome = maintenanceItems[0]?.path ?? path;
                return (
                  <React.Fragment key={path}>
                    <SidebarMenuItem>
                      <SidebarMenuButton
                        onClick={() => { setMaintenanceOpen((open) => !open); if (!maintenanceActive) navigate(maintenanceHome); }}
                        isActive={maintenanceActive}
                        className={`group flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-all duration-150 ${maintenanceActive ? "bg-primary/10 text-primary font-medium" : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"}`}
                      >
                        <Icon className="w-[18px] h-[18px]" />
                        <span>Maintenance</span>
                        <ChevronDown className={`ml-auto h-4 w-4 transition-transform ${maintenanceOpen ? "rotate-180" : ""}`} />
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                    {maintenanceOpen && maintenanceItems.map((item) => {
                      const childActive = isMaintenanceChildActive(item.path);
                      return (
                        <SidebarMenuItem key={item.path}>
                          <SidebarMenuButton
                            onClick={() => navigate(item.path)}
                            isActive={childActive}
                            className={`ml-5 flex items-center rounded-lg px-3 py-2 text-xs ${childActive ? "bg-primary/10 text-primary font-medium" : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"}`}
                          >
                            <span>{item.label}</span>
                            {!!item.badge && item.badge > 0 && (
                              <span className="ml-auto rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white" aria-label={`${item.badge} to chase up`}>
                                {item.badge}
                              </span>
                            )}
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      );
                    })}
                  </React.Fragment>
                );
              }
              if (label === "Finance") {
                // "New Landlord Transaction" is deliberately not a sidebar
                // link — creating a payment happens from inside the
                // Landlord Transactions page itself, not its own nav entry.
                const financeItems = [
                  { label: "Incoming Payments", path: "/finance/incoming-payments" },
                  { label: "Landlord Transactions", path: "/finance/landlord-transactions" },
                  // { label: "Woodland OCR", path: "/finance/woodland-ocr" },
                ].filter((item) => isAdmin || canSee(item.path));
                // Clicking "Finance" opens the first page this user can actually see.
                const financeHome = financeItems[0]?.path ?? path;
                return (
                  <React.Fragment key={path}>
                    <SidebarMenuItem>
                      <SidebarMenuButton
                        onClick={() => { setFinanceOpen((open) => !open); if (!financeActive) navigate(financeHome); }}
                        isActive={financeActive}
                        className={`group flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-all duration-150 ${financeActive ? "bg-primary/10 text-primary font-medium" : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"}`}
                      >
                        <Icon className="w-[18px] h-[18px]" />
                        <span>Finance</span>
                        <ChevronDown className={`ml-auto h-4 w-4 transition-transform ${financeOpen ? "rotate-180" : ""}`} />
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                    {financeOpen && financeItems.map((item) => {
                      const childActive = location.pathname === item.path || location.pathname.startsWith(`${item.path}/`);
                      return (
                        <SidebarMenuItem key={item.path}>
                          <SidebarMenuButton
                            onClick={() => navigate(item.path)}
                            isActive={childActive}
                            className={`ml-5 flex items-center rounded-lg px-3 py-2 text-xs ${childActive ? "bg-primary/10 text-primary font-medium" : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"}`}
                          >
                            <span>{item.label}</span>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      );
                    })}
                  </React.Fragment>
                );
              }
              const active = location.pathname === path || (path !== "/dashboard" && location.pathname.startsWith(`${path}/`));
              return (
                <SidebarMenuItem key={path}>
                  <SidebarMenuButton
                    onClick={() => navigate(path)}
                    isActive={active}
                    className={`group flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-all duration-150
                      ${
                        active
                          ? "bg-primary/10 text-primary font-medium"
                          : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                      }
                    `}
                  >
                    <Icon
                      className={`w-[18px] h-[18px] transition-colors ${
                        active ? "text-primary" : "text-muted-foreground group-hover:text-foreground"
                      }`}
                    />
                    <span>{label}</span>
                    {active && (
                      <span className="ml-auto h-1.5 w-1.5 rounded-full bg-primary" />
                    )}
                  </SidebarMenuButton>
                </SidebarMenuItem>
              );
            })}
          </SidebarMenu>
        </SidebarContent>

        {/* Footer */}
        <SidebarFooter className="p-3 space-y-2 border-t border-border/70">
          <ThemeToggle />
          <Button
            variant="outline"
            className="w-full justify-start text-sm"
            onClick={logout}
          >
            <LogOut className="w-4 h-4 mr-2" />
            Logout
          </Button>
        </SidebarFooter>

        <SidebarRail />
      </Sidebar>

      {/* Main */}
      <SidebarInset className="min-h-screen overflow-x-hidden bg-background">
        <Header />
        <main className="p-6">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}
