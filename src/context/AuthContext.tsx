import React, { createContext, useContext, useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { DEFAULT_COOKIE_DELETE, DEFAULT_COOKIE_GETTER, DEFAULT_COOKIE_SETTER, AUTH_COOKIE_DAYS } from "@/helper/Cookie";
import { storeTokens, clearTokens, checkTokenInfo, startTokenValidation, stopTokenValidation } from "@/helper/tokenManager";
import { userPermissionApi, userApi } from "@/helper/simplePermissionApi";
import { User, UserPermission, StaffRole, Department } from "@/types/permissions";
import axios from "axios";

// Returned by login() when an emailed code is needed to finish signing in.
export interface TwoFactorChallenge {
  challengeId: string;
  email: string;
}

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  permissions: UserPermission[];
  isAdmin: boolean;
  canAccessFinance: boolean;
  canApproveTransactions: boolean;
  canManageIncomingPayments: boolean;
  canViewCompliance: boolean;
  isDepartmentAdmin: (department: Department) => boolean;
  login: (email: string, password: string) => Promise<boolean | TwoFactorChallenge>;
  verifyCode: (challengeId: string, code: string) => Promise<boolean>;
  logout: () => void;
  refreshToken: () => Promise<boolean>;
  checkTokenInfo: () => Promise<boolean>;
  canAccess: (screen: string) => boolean;
  refreshPermissions: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Pages each role can always open (prefix match), mirroring what the server
// already lets that role do. Extra screens can still be granted per user.
const DEPARTMENT_ROUTES: Record<Department, string[]> = {
  [Department.Maintenance]: ["/maintenance", "/contractors"],
  [Department.Properties]: ["/properties", "/property", "/property-management"],
  [Department.Lettings]: ["/occupancy", "/tenants"],
  [Department.Vendors]: ["/vendors"],
  [Department.Other]: [],
};

function roleDefaultRoutes(role: StaffRole, department?: Department | null): string[] {
  if (role === StaffRole.FinanceUser) return ["/dashboard", "/finance"];
  if (role === StaffRole.DepartmentAdmin && department) return ["/dashboard", ...(DEPARTMENT_ROUTES[department] ?? [])];
  return [];
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [permissions, setPermissions] = useState<UserPermission[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const navigate = useNavigate();
  const tokenValidationInterval = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    async function fetchData() {
      try {
        // Check if we have a valid access token
        const accessToken = await DEFAULT_COOKIE_GETTER("access_token");
        
        if (accessToken) {
          try {
            // Role/permissions are authorization data — always trust the live
            // /api/user/me response, never a cached cookie (which can go
            // silently stale, e.g. after a role rename/migration server-side).
            const currentUser = await userApi.getCurrentUser();
            setUser(currentUser);
            await loadUserPermissions();

            // Start periodic token validation when user is logged in
            tokenValidationInterval.current = startTokenValidation(0.083); // Check every 5 seconds
          } catch (apiError) {
            console.error('Error fetching user from API:', apiError);
            // Do not fall back to a cached cookie for role/permission data —
            // never grant a stale role. But only end the session when the server
            // actually rejected the login: a network blip or 5xx must not log
            // the user out (the cookies stay, so a reload retries).
            const status = axios.isAxiosError(apiError) ? apiError.response?.status : undefined;
            if (status === 400 || status === 401 || status === 403) {
              await DEFAULT_COOKIE_DELETE("access_token");
              await DEFAULT_COOKIE_DELETE("refresh_token");
              await DEFAULT_COOKIE_DELETE("user");
            }
            setUser(null);
          }
        } else {
          console.log('No access token found, user not logged in');
        }
        
        setIsLoading(false);
      } catch (error) {
        console.error('Error fetching user data:', error);
        setIsLoading(false);
      }
    }

    fetchData();
    
    // Cleanup function to stop token validation when component unmounts
    return () => {
      if (tokenValidationInterval.current) {
        stopTokenValidation(tokenValidationInterval.current);
      }
    };
  }, []);

  // Load user permissions
  const loadUserPermissions = async () => {
    try {
      const userPermissions = await userPermissionApi.getMyPermissions();
      setPermissions(userPermissions);
    } catch (error) {
      console.error('Error loading user permissions:', error);
      setPermissions([]);
    }
  };

  // Check if user can access a screen
  const canAccess = (screen: string): boolean => {
    if (!user) return false;

    if (user.role === StaffRole.SuperUser) return true; // Super User can access everything

    // A role always opens its own area, even before any screen has been ticked
    // for the user — otherwise a Maintenance Admin was denied /maintenance and a
    // Finance user was denied the Finance pages until each screen was granted.
    if (roleDefaultRoutes(user.role, user.department).some((p) => screen === p || screen.startsWith(`${p}/`))) return true;

    return permissions.some(p =>
      p.screen.route === screen &&
      p.screen.status === 'ACTIVE'
    );
  };

  // Refresh permissions
  const refreshPermissions = async () => {
    await loadUserPermissions();
  };

  const login = (email: string, password: string) => signIn("auth/login", { email, password });

  const verifyCode = async (challengeId: string, code: string) =>
    (await signIn("auth/verify-code", { challengeId, code })) === true;

  const signIn = async (path: string, body: object): Promise<boolean | TwoFactorChallenge> => {
    setIsLoading(true);

    try {
      const API_URL = import.meta.env.VITE_API_URL;
      const response = await axios.post(`${API_URL}${path}`, body);

      if (response.data?.twoFactorRequired) {
        return { challengeId: response.data.challengeId, email: response.data.email };
      }

      if (response.data?.accessToken) {
        console.log('Login response data:', response.data);
        
        // Store tokens using centralized function
        await storeTokens(response.data);
        
        // Get fresh user data from /api/user/me after login
        try {
          const currentUser = await userApi.getCurrentUser();
          console.log('Current user from API after login:', currentUser);
          console.log('User role from API after login:', currentUser?.role);
          setUser(currentUser);
          
          // Store user in cookie as backup
          await DEFAULT_COOKIE_SETTER("user", JSON.stringify(currentUser), false, AUTH_COOKIE_DAYS);
        } catch (apiError) {
          console.error('Error fetching user from API after login:', apiError);
          // Fallback to login response user data
          setUser(response.data.user);
          await DEFAULT_COOKIE_SETTER("user", JSON.stringify(response.data.user), false, AUTH_COOKIE_DAYS);
        }
        
        // Load user permissions after successful login
        await loadUserPermissions();
        
        // Start periodic token validation after successful login
        tokenValidationInterval.current = startTokenValidation(0.083); // Check every 5 seconds
        
        navigate("/");
        return true;
      }

      toast.error("Invalid credentials");
      return false;
    } catch (error: any) {
      console.error('Login error:', error);
      toast.error(error.response?.data?.message || "Login failed");
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const refreshToken = async (): Promise<boolean> => {
    try {
      const refreshTokenValue = await DEFAULT_COOKIE_GETTER("refresh_token");
      if (!refreshTokenValue) {
        return false;
      }

      const API_URL = import.meta.env.VITE_API_URL;
      const response = await axios.post(`${API_URL}auth/refresh`, {}, {
        headers: {
          Authorization: `Bearer ${refreshTokenValue}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.data?.accessToken) {
        await storeTokens(response.data);
        
        // Get fresh user data after token refresh
        try {
          const currentUser = await userApi.getCurrentUser();
          console.log('Current user from API after token refresh:', currentUser);
          setUser(currentUser);
          await DEFAULT_COOKIE_SETTER("user", JSON.stringify(currentUser), false, AUTH_COOKIE_DAYS);
        } catch (apiError) {
          console.error('Error fetching user from API after token refresh:', apiError);
        }
        
        return true;
      }

      // If refresh fails, logout user
      logout();
      return false;
    } catch (error) {
      logout();
      return false;
    }
  };

  const logout = () => {
    setUser(null);
    setPermissions([]);
    
    // Stop token validation when logging out
    if (tokenValidationInterval.current) {
      stopTokenValidation(tokenValidationInterval.current);
      tokenValidationInterval.current = null;
    }
    
    clearTokens();
    navigate("/");
  };

  const userRole = user?.role;

  // Only Super User counts as the app's top-level "admin" (creates users, manages admin settings).
  const isAdmin = userRole === StaffRole.SuperUser;

  const canAccessFinance =
    userRole === StaffRole.SuperUser || userRole === StaffRole.FinanceUser;

  // Mirrors the server's approve endpoints — Finance users raise payments,
  // they don't sign them off.
  const canApproveTransactions =
    userRole === StaffRole.SuperUser || userRole === StaffRole.AdminUser;

  // Mirrors the server's incoming-payments controller: Super User, Admin and
  // Finance record incoming payments, by role — no screen permission needed.
  const canManageIncomingPayments =
    userRole === StaffRole.SuperUser || userRole === StaffRole.AdminUser || userRole === StaffRole.FinanceUser;

  // Compliance page: Super User and Admin only (mirrors GET dashboard/compliance).
  const canViewCompliance =
    userRole === StaffRole.SuperUser || userRole === StaffRole.AdminUser;

  const isDepartmentAdmin = (department: Department): boolean => {
    if (userRole === StaffRole.SuperUser) return true;
    return userRole === StaffRole.DepartmentAdmin && user?.department === department;
  };

  try {
    return <AuthContext.Provider value={{
      user,
      isAuthenticated: !!user,
      isLoading,
      permissions,
      isAdmin,
      canAccessFinance,
      canApproveTransactions,
      canManageIncomingPayments,
      canViewCompliance,
      isDepartmentAdmin,
      login,
      verifyCode,
      logout,
      refreshToken,
      checkTokenInfo,
      canAccess,
      refreshPermissions
    }}>{children}</AuthContext.Provider>;
  } catch (error) {
    console.error('AuthProvider error:', error);
    return <div>Authentication Error</div>;
  }
}
export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
