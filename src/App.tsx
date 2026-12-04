// src/App.tsx
import React, { Suspense, useEffect, useState } from "react";
import { lazyRetry } from "@/utils/lazyRetry";
import SplashScreen from "@/components/SplashScreen";
import { Provider } from "react-redux";
import store from "./redux/store";
import { ThemeProvider } from "@/context/ThemeContext";
import { FontProvider } from "@/context/FontContext";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "./components/ui/toaster";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import ProtectedRoute from "@/components/ProtectedRoute";
import { DEFAULT_COOKIE_GETTER } from "@/helper/Cookie";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { Toaster as Sonner } from "@/components/ui/sonner";
import PartyProtectedRoute from "@/components/PartyProtectedRoute";
// Pages are code-split: each loads on first visit instead of in one huge bundle.
const Login = lazyRetry(() => import("./pages/Login"));
const Dashboard = lazyRetry(() => import("./pages/Dashboard"));
const VendorList = lazyRetry(() => import("./pages/VendorList"));
const LandlordMails = lazyRetry(() => import("./pages/LandlordMails"));
const AddVendor = lazyRetry(() => import("./pages/AddVendor"));
const PropertyList = lazyRetry(() => import("./pages/PropertyList"));
const PropertyDetailPage = lazyRetry(() => import("./pages/PropertyDetailPage"));
const PropertyFinancePage = lazyRetry(() => import("./pages/PropertyFinancePage"));
const EditVendor = lazyRetry(() => import("./pages/EditVendor"));
const ContractorList = lazyRetry(() => import("./pages/ContractorList"));
const AddContractor = lazyRetry(() => import("./pages/AddContractor"));
const ContractorDetail = lazyRetry(() => import("./pages/Contractor/ContractorDetail"));
const EditContractor = lazyRetry(() => import("./pages/EditContractor"));
const MaintenanceList = lazyRetry(() => import("./pages/Maintenance/MaintenanceList"));
const MaintenanceDetail = lazyRetry(() => import("./pages/Maintenance/MaintenanceDetail"));
const MaintenanceJobs = lazyRetry(() => import("./pages/Maintenance/MaintenanceJobs"));
const ChaseUp = lazyRetry(() => import("./pages/Maintenance/ChaseUp"));
const AddProperty = lazyRetry(() => import("./pages/AddProperty"));
const EditProperty = lazyRetry(() => import("./pages/EditProperty"));
const Index = lazyRetry(() => import("./pages/Index"));
const NotFound = lazyRetry(() => import("./pages/NotFound"));
const Settings = lazyRetry(() => import("@/pages/Settings"));
const TenantList = lazyRetry(() => import("./pages/TenantList"));
const TenantDetail = lazyRetry(() => import("./pages/Tenant/TenantDetail"));
const VendorDetail = lazyRetry(() => import("./pages/Vendor/VendorDetail"));
const PropertyManager = lazyRetry(() => import("./pages/PropertyManager"));
const NewLandlordPayment = lazyRetry(() => import("./pages/Finance/NewLandlordPayment"));
const LandlordPayments = lazyRetry(() => import("./pages/Finance/LandlordPayments"));
const WoodlandOcr = lazyRetry(() => import("./pages/Finance/WoodlandOcr"));
const IncomingPayments = lazyRetry(() => import("./pages/Finance/IncomingPayments"));
const NewIncomingPayment = lazyRetry(() => import("./pages/Finance/NewIncomingPayment"));
const ComplianceOverview = lazyRetry(() => import("./pages/Compliance/ComplianceOverview"));
const ComplianceInspections = lazyRetry(() => import("./pages/Compliance/ComplianceInspections"));
const ComplianceLicences = lazyRetry(() => import("./pages/Compliance/ComplianceLicences"));
const Free = lazyRetry(() => import("./pages/Free"));
const AdminDashboard = lazyRetry(() => import("./pages/SimpleAdminDashboard"));
const CreateUser = lazyRetry(() => import("./pages/admin/CreateUser"));
const CreateScreen = lazyRetry(() => import("./pages/admin/CreateScreen"));
const DesignPreview = lazyRetry(() => import("./pages/_DesignPreview"));
const PartyLogin = lazyRetry(() => import("./pages/PartyLogin"));
const PartySetPassword = lazyRetry(() => import("./pages/PartySetPassword"));
const PartyMaintenance = lazyRetry(() => import("./pages/PartyMaintenance"));
const PartyAccount = lazyRetry(() => import("./pages/PartyAccount"));
const PartyProperty = lazyRetry(() => import("./pages/PartyProperty"));
const PartyForgotPassword = lazyRetry(() => import("./pages/PartyForgotPassword"));
const PartyResetPassword = lazyRetry(() => import("./pages/PartyResetPassword"));
const OccupancyList = lazyRetry(() => import("./pages/Occupancy/OccupancyList"));
const CreateOccupancy = lazyRetry(() => import("./pages/Occupancy/CreateOccupancy"));
const CouncilCustomers = lazyRetry(() => import("./pages/Occupancy/CouncilCustomers"));
const OccupancyDetail = lazyRetry(() => import("./pages/Occupancy/OccupancyDetail"));
const OccupierDashboard = lazyRetry(() => import("./pages/OccupierDashboard"));

// Incoming payments are open to Super User, Admin and Finance by role,
// rather than by per-screen permission (see canManageIncomingPayments).
function IncomingPaymentsRoute({ route, children }: { route: string; children: React.ReactNode }) {
  const { canManageIncomingPayments } = useAuth();
  return <ProtectedRoute route={route} allowed={canManageIncomingPayments}>{children}</ProtectedRoute>;
}

// Compliance is Super User / Admin only, by role.
function ComplianceRoute({ children }: { children: React.ReactNode }) {
  const { canViewCompliance } = useAuth();
  return <ProtectedRoute route="/compliance" allowed={canViewCompliance}>{children}</ProtectedRoute>;
}

function App() {
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAccessToken = async () => {
      const token = await DEFAULT_COOKIE_GETTER("access_token");
      setAccessToken(token);
      setLoading(false);
    };

    fetchAccessToken();
  }, []);

  if (loading) {
    return <SplashScreen />;
  }

  return (
    <Provider store={store}>
      <ThemeProvider >
      <FontProvider>

        <TooltipProvider>
          <Toaster />
          <BrowserRouter>
            <AuthProvider>
              <Sonner/>
              <Suspense fallback={<SplashScreen />}>
              <Routes>
              <Route path="/" element={<Index />} />
                <Route path="/_design-preview" element={<DesignPreview />} />
                {/* Protected Routes */}
        
                  <Route path="/dashboard" element={
                    <ProtectedRoute route="/dashboard">
                      <Dashboard />
                    </ProtectedRoute>
                  } />
                  <Route path="/vendors" element={
                    <ProtectedRoute route="/vendors">
                      <VendorList />
                    </ProtectedRoute>
                  } />
                  <Route path="/landlord-mails" element={
                    <ProtectedRoute route="/vendors">
                      <LandlordMails />
                    </ProtectedRoute>
                  } />
                  <Route path="/vendors/add" element={
                    <ProtectedRoute route="/vendors/add">
                      <AddVendor />
                    </ProtectedRoute>
                  } />
                  <Route path="/property/add" element={
                    <ProtectedRoute route="/property/add">
                      <AddProperty />
                    </ProtectedRoute>
                  } />
                  <Route path="/property/edit" element={
                    <ProtectedRoute route="/property/edit">
                      <EditProperty />
                    </ProtectedRoute>
                  } />
                  <Route path="/properties" element={
                    <ProtectedRoute route="/properties">
                      <PropertyList />
                    </ProtectedRoute>
                  } />
                  <Route path="/properties/:id" element={
                    <ProtectedRoute route="/properties">
                      <PropertyDetailPage />
                    </ProtectedRoute>
                  } />
                  <Route path="/properties/:id/finance" element={
                    <ProtectedRoute route="/properties">
                      <PropertyFinancePage />
                    </ProtectedRoute>
                  } />
                  <Route path="/property-management" element={
                    <ProtectedRoute route="/property-management">
                      <PropertyManager />
                    </ProtectedRoute>
                  } />
                  <Route path="/transaction" element={<Navigate to="/finance/landlord-payments" replace />} />
                  <Route path="/finance/landlord-payments" element={
                    <ProtectedRoute route="/finance/landlord-payments">
                      <LandlordPayments />
                    </ProtectedRoute>
                  } />
                  <Route path="/finance/landlord-transactions" element={
                    <ProtectedRoute route="/finance/landlord-transactions">
                      <LandlordPayments />
                    </ProtectedRoute>
                  } />
                  <Route path="/finance/woodland-ocr" element={
                    <ProtectedRoute route="/finance/woodland-ocr">
                      <WoodlandOcr />
                    </ProtectedRoute>
                  } />
                  <Route path="/free" element={
                    <ProtectedRoute route="/free" anyAuthenticated>
                      <Free />
                    </ProtectedRoute>
                  } />
                  <Route path="/finance/landlord-payments/new" element={
                    <ProtectedRoute route="/finance/landlord-payments/new">
                      <NewLandlordPayment />
                    </ProtectedRoute>
                  } />
                  <Route path="/finance/landlord-transactions/new" element={
                    <ProtectedRoute route="/finance/landlord-transactions/new">
                      <NewLandlordPayment />
                    </ProtectedRoute>
                  } />
                  <Route path="/compliance" element={
                    <ComplianceRoute>
                      <ComplianceOverview />
                    </ComplianceRoute>
                  } />
                  <Route path="/licences" element={
                    <ComplianceRoute>
                      <ComplianceLicences />
                    </ComplianceRoute>
                  } />
                  <Route path="/inspections" element={
                    <ComplianceRoute>
                      <ComplianceInspections />
                    </ComplianceRoute>
                  } />
                  <Route path="/finance/incoming-payments" element={
                    <IncomingPaymentsRoute route="/finance/incoming-payments">
                      <IncomingPayments />
                    </IncomingPaymentsRoute>
                  } />
                  <Route path="/finance/incoming-payments/new" element={
                    <IncomingPaymentsRoute route="/finance/incoming-payments/new">
                      <NewIncomingPayment />
                    </IncomingPaymentsRoute>
                  } />

                  <Route path="/tenants" element={
                    <ProtectedRoute route="/tenants">
                      <TenantList />
                    </ProtectedRoute>
                  } />
                  
                  <Route path="/tenants/:id" element={
                    <ProtectedRoute route="/tenants">
                      <TenantDetail />
                    </ProtectedRoute>
                  } />

                  <Route path="/occupancy" element={
                    <ProtectedRoute route="/occupancy">
                      <OccupancyList />
                    </ProtectedRoute>
                  } />
                  <Route path="/occupancy/new" element={
                    <ProtectedRoute route="/occupancy">
                      <CreateOccupancy />
                    </ProtectedRoute>
                  } />
                  <Route path="/occupancy/:id" element={
                    <ProtectedRoute route="/occupancy">
                      <OccupancyDetail />
                    </ProtectedRoute>
                  } />
                  <Route path="/council-customers" element={
                    <ProtectedRoute route="/council-customers">
                      <CouncilCustomers />
                    </ProtectedRoute>
                  } />

                  <Route path="/vendors/:id" element={
                    <ProtectedRoute route="/vendors">
                      <VendorDetail />
                    </ProtectedRoute>
                  } />
                  <Route path="/vendors/edit" element={
                    <ProtectedRoute route="/vendors/edit">
                      <EditVendor />
                    </ProtectedRoute>
                  } />
                  <Route path="/contractors" element={
                    <ProtectedRoute route="/contractors">
                      <ContractorList />
                    </ProtectedRoute>
                  } />
                  <Route path="/contractors/add" element={
                    <ProtectedRoute route="/contractors/add">
                      <AddContractor />
                    </ProtectedRoute>
                  } />
                  <Route path="/contractors/:id" element={
                    <ProtectedRoute route="/contractors">
                      <ContractorDetail />
                    </ProtectedRoute>
                  } />
                  <Route path="/contractors/edit" element={
                    <ProtectedRoute route="/contractors/edit">
                      <EditContractor />
                    </ProtectedRoute>
                  } />
                  <Route path="/maintenance" element={
                    <ProtectedRoute route="/maintenance">
                      <MaintenanceList />
                    </ProtectedRoute>
                  } />
                  <Route path="/maintenance/jobs" element={
                    <ProtectedRoute route="/maintenance">
                      <MaintenanceJobs />
                    </ProtectedRoute>
                  } />
                  <Route path="/maintenance/chase-up" element={
                    <ProtectedRoute route="/maintenance">
                      <ChaseUp />
                    </ProtectedRoute>
                  } />
                  <Route path="/maintenance/:id" element={
                    <ProtectedRoute route="/maintenance">
                      <MaintenanceDetail />
                    </ProtectedRoute>
                  } />
                  {/* <Route path="/tenant/add" element={<AddTenant />} />
                  <Route path="/tenant/edit" element={<EditTenant />} />
                   */}
            
                  <Route path="/settings" element={
                    <ProtectedRoute route="/settings">
                      <Settings />
                    </ProtectedRoute>
                  } />
                  
                  {/* Admin Routes */}
                  <Route path="/admin" element={
                    <ProtectedRoute route="/admin">
                      <AdminDashboard />
                    </ProtectedRoute>
                  } />
                  <Route path="/admin/create-user" element={
                    <ProtectedRoute route="/admin">
                      <CreateUser />
                    </ProtectedRoute>
                  } />
                  <Route path="/admin/create-screen" element={
                    <ProtectedRoute route="/admin">
                      <CreateScreen />
                    </ProtectedRoute>
                  } />
            
                  {/* Landlord (Vendor) portal */}
                  <Route path="/landlord/login" element={<PartyLogin kind="vendor" />} />
                  <Route path="/landlord/set-password" element={
                    <PartyProtectedRoute kind="vendor"><PartySetPassword kind="vendor" /></PartyProtectedRoute>
                  } />
                  <Route path="/landlord/maintenance" element={
                    <PartyProtectedRoute kind="vendor"><PartyMaintenance kind="vendor" /></PartyProtectedRoute>
                  } />
                  <Route path="/landlord/account" element={
                    <PartyProtectedRoute kind="vendor"><PartyAccount kind="vendor" /></PartyProtectedRoute>
                  } />
                  <Route path="/landlord/property" element={
                    <PartyProtectedRoute kind="vendor"><PartyProperty kind="vendor" /></PartyProtectedRoute>
                  } />

                  {/* Occupier (tenant) portal */}
                  <Route path="/tenant" element={<Navigate to="/tenant/dashboard" replace />} />
                  <Route path="/tenant/dashboard" element={
                    <PartyProtectedRoute kind="tenant"><OccupierDashboard /></PartyProtectedRoute>
                  } />
                  <Route path="/tenant/login" element={<PartyLogin kind="tenant" />} />
                  <Route path="/tenant/forgot-password" element={<PartyForgotPassword kind="tenant" />} />
                  <Route path="/tenant/reset-password" element={<PartyResetPassword kind="tenant" />} />
                  <Route path="/tenant/set-password" element={
                    <PartyProtectedRoute kind="tenant"><PartySetPassword kind="tenant" /></PartyProtectedRoute>
                  } />
                  <Route path="/tenant/maintenance" element={
                    <PartyProtectedRoute kind="tenant"><PartyMaintenance kind="tenant" /></PartyProtectedRoute>
                  } />
                  <Route path="/tenant/account" element={
                    <PartyProtectedRoute kind="tenant"><PartyAccount kind="tenant" /></PartyProtectedRoute>
                  } />
                  <Route path="/tenant/property" element={
                    <PartyProtectedRoute kind="tenant"><PartyProperty kind="tenant" /></PartyProtectedRoute>
                  } />

                  {/* Contractor portal */}
                  <Route path="/contractor/login" element={<PartyLogin kind="contractor" />} />
                  <Route path="/contractor/set-password" element={
                    <PartyProtectedRoute kind="contractor"><PartySetPassword kind="contractor" /></PartyProtectedRoute>
                  } />
                  <Route path="/contractor/maintenance" element={
                    <PartyProtectedRoute kind="contractor"><PartyMaintenance kind="contractor" /></PartyProtectedRoute>
                  } />
                  <Route path="/contractor/account" element={
                    <PartyProtectedRoute kind="contractor"><PartyAccount kind="contractor" /></PartyProtectedRoute>
                  } />

                {/* Redirect unknown routes to login */}
                <Route path="*" element={<NotFound />} />
              </Routes>
              </Suspense>
       
            </AuthProvider>
          </BrowserRouter>
        </TooltipProvider>
      </FontProvider>
      </ThemeProvider>
    </Provider>
  );
}

export default App;
