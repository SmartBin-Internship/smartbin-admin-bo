"use client";
import Sidebar from "./Sidebar";
import Navbar from "./Navbar";
import { MaintenanceBanner } from "@/features/settings/components/MaintenanceBanner";
import {
  type CSSProperties,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { ShieldAlert, RefreshCw, LogOut, User as UserIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

import {
  getStoredToken,
  getStoredUser,
  hasPortalAccess,
  canAccessRoute,
  isSuperAdminRole,
  logout,
  fetchProfileService,
  updateStoredUser,
  getProfileMutationVersion,
} from "@/services/auth.service";
import {
  fetchPublicMaintenance,
  MAINTENANCE_STATUS_EVENT,
  SETTINGS_UPDATED_EVENT,
} from "@/services/settings.service";

function getPortalAuthSnapshot(): boolean | null {
  if (typeof window === "undefined") return null;
  const token = getStoredToken();
  if (!token) return false;

  const user = getStoredUser();
  if (!user) return false;

  return hasPortalAccess(user.role);
}

function subscribeAuth(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("auth-change", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("auth-change", callback);
  };
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isLoginPage = pathname === "/login";

  // Explicit maintenance state machine: fail closed until status resolves
  const [maintenance, setMaintenance] = useState<{
    status: "loading" | "active" | "inactive" | "error";
    maintenanceMessage: string;
    estimatedEndTime: string | null;
  }>({
    status: "loading",
    maintenanceMessage: "",
    estimatedEndTime: null,
  });
  const [isCheckingMaintenance, setIsCheckingMaintenance] = useState(false);

  // Initialize desktop sidebar state lazily without render-phase side effects
  const [isSidebarOpen, setIsSidebarOpen] = useState(() => {
    if (typeof window !== "undefined") {
      return window.innerWidth >= 1024;
    }
    return false;
  });

  // Ensure mobile sidebar is closed when navigating back/forward
  useEffect(() => {
    const handlePopState = () => {
      if (window.innerWidth < 1024) {
        setIsSidebarOpen(false);
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  // Track latest request/event sequence to discard stale responses and prevent race conditions
  const latestRequestIdRef = useRef(0);
  const profileRequestIdRef = useRef(0);
  const isMountedRef = useRef(true);

  const handleCheckStatusAgain = async () => {
    const requestId = ++latestRequestIdRef.current;
    try {
      setIsCheckingMaintenance(true);
      const res = await fetchPublicMaintenance();
      if (!isMountedRef.current || requestId !== latestRequestIdRef.current) {
        return;
      }
      setMaintenance({
        status: res.isMaintenanceMode ? "active" : "inactive",
        maintenanceMessage: res.maintenanceMessage || "",
        estimatedEndTime: res.estimatedEndTime || null,
      });
    } catch {
      // Fail closed: treat status-fetch failures as restricted
      if (!isMountedRef.current || requestId !== latestRequestIdRef.current) {
        return;
      }
      setMaintenance((prev) => ({
        ...prev,
        status: "error",
      }));
    } finally {
      if (isMountedRef.current) {
        setIsCheckingMaintenance(false);
      }
    }
  };

  // Synchronize maintenance state across tabs and setting updates
  useEffect(() => {
    isMountedRef.current = true;

    const performFetch = () => {
      const requestId = ++latestRequestIdRef.current;
      fetchPublicMaintenance()
        .then((res) => {
          if (
            isMountedRef.current &&
            requestId === latestRequestIdRef.current
          ) {
            setMaintenance({
              status: res.isMaintenanceMode ? "active" : "inactive",
              maintenanceMessage: res.maintenanceMessage || "",
              estimatedEndTime: res.estimatedEndTime || null,
            });
          }
        })
        .catch(() => {
          if (
            isMountedRef.current &&
            requestId === latestRequestIdRef.current
          ) {
            setMaintenance((prev) => ({
              ...prev,
              status: "error",
            }));
          }
        });
    };

    performFetch();

    const handleRefresh = () => {
      performFetch();
    };

    const handleMaintenanceEvent = (e: Event) => {
      const customEvent = e as CustomEvent<{
        isMaintenanceMode?: boolean;
        maintenanceMessage?: string;
        estimatedEndTime?: string | null;
      }>;
      if (
        customEvent.detail &&
        typeof customEvent.detail.isMaintenanceMode === "boolean"
      ) {
        // Invalidate any in-flight requests since an authoritative event update arrived
        latestRequestIdRef.current++;
        setMaintenance((prev) => ({
          ...prev,
          status: customEvent.detail.isMaintenanceMode ? "active" : "inactive",
          maintenanceMessage:
            customEvent.detail.maintenanceMessage ?? prev.maintenanceMessage,
          estimatedEndTime:
            customEvent.detail.estimatedEndTime !== undefined
              ? customEvent.detail.estimatedEndTime
              : prev.estimatedEndTime,
        }));
      } else {
        handleRefresh();
      }
    };

    const handleSettingsUpdated = (e: Event) => {
      const customEvent = e as CustomEvent<{
        category?: string;
        data?: {
          values?: {
            isMaintenanceMode?: boolean;
            maintenanceMessage?: string;
            estimatedEndTime?: string | null;
          };
        };
      }>;
      if (customEvent.detail?.category === "maintenance") {
        if (
          typeof customEvent.detail.data?.values?.isMaintenanceMode ===
          "boolean"
        ) {
          // Invalidate any in-flight requests since an authoritative event update arrived
          latestRequestIdRef.current++;
          setMaintenance({
            status: customEvent.detail.data.values.isMaintenanceMode
              ? "active"
              : "inactive",
            maintenanceMessage:
              customEvent.detail.data.values.maintenanceMessage || "",
            estimatedEndTime:
              customEvent.detail.data.values.estimatedEndTime || null,
          });
          return;
        }
        handleRefresh();
      }
    };

    window.addEventListener(MAINTENANCE_STATUS_EVENT, handleMaintenanceEvent);
    window.addEventListener(SETTINGS_UPDATED_EVENT, handleSettingsUpdated);
    window.addEventListener("storage", handleRefresh);

    return () => {
      isMountedRef.current = false;
      window.removeEventListener(
        MAINTENANCE_STATUS_EVENT,
        handleMaintenanceEvent,
      );
      window.removeEventListener(SETTINGS_UPDATED_EVENT, handleSettingsUpdated);
      window.removeEventListener("storage", handleRefresh);
    };
  }, []);

  const isPortalAuthorized = useSyncExternalStore(
    subscribeAuth,
    getPortalAuthSnapshot,
    () => null,
  );

  const currentUser = getStoredUser();
  const isSuperAdmin = isSuperAdminRole(currentUser?.role);

  // Fail-closed enforcement: non-super-admin users are blocked during active maintenance
  const isMaintenanceBlocked =
    Boolean(currentUser) && !isSuperAdmin && maintenance.status === "active";

  // Fail-closed enforcement: non-super-admin users are restricted when status check fails
  const isStatusCheckFailed =
    Boolean(currentUser) && !isSuperAdmin && maintenance.status === "error";

  const isRouteAuthorized =
    !currentUser ||
    canAccessRoute(pathname, currentUser.role, maintenance.status === "active");

  useEffect(() => {
    if (!isLoginPage) {
      if (isPortalAuthorized === false) {
        router.replace("/login");
      } else if (
        isPortalAuthorized === true &&
        !isRouteAuthorized &&
        !isMaintenanceBlocked &&
        !isStatusCheckFailed &&
        maintenance.status !== "loading"
      ) {
        router.replace("/dashboard");
      }
    }
  }, [
    isPortalAuthorized,
    isRouteAuthorized,
    isMaintenanceBlocked,
    isStatusCheckFailed,
    maintenance.status,
    isLoginPage,
    router,
  ]);

  // Hydrate full user profile (avatar, phone, district) on initial portal admission with abort & version guards
  useEffect(() => {
    if (isLoginPage || isPortalAuthorized !== true) {
      return;
    }

    const capturedToken = getStoredToken();
    const capturedUser = getStoredUser();
    const capturedUserId = capturedUser?.id;
    const capturedMutationVersion = getProfileMutationVersion();

    if (!capturedToken || !capturedUserId) {
      return;
    }

    const controller = new AbortController();
    const requestId = ++profileRequestIdRef.current;

    fetchProfileService({ signal: controller.signal, persist: false })
      .then((profile) => {
        if (controller.signal.aborted) return;
        if (requestId !== profileRequestIdRef.current) return;

        const currentToken = getStoredToken();
        const currentUser = getStoredUser();
        const currentMutationVersion = getProfileMutationVersion();

        // Scope & Version Guard: Only persist if session identity and profile state have not mutated
        if (
          !currentToken ||
          currentToken !== capturedToken ||
          !currentUser ||
          currentUser.id !== capturedUserId ||
          currentMutationVersion !== capturedMutationVersion
        ) {
          return;
        }

        if (profile && (profile.name || profile.email)) {
          updateStoredUser(profile);
        }
      })
      .catch(() => {});

    return () => {
      controller.abort();
    };
  }, [isLoginPage, isPortalAuthorized]);

  const handleSignOut = () => {
    logout();
    router.replace("/login");
  };

  // Always render login page immediately without layout
  if (isLoginPage) {
    return (
      <main className="min-h-screen w-full bg-white dark:bg-black overflow-y-auto">
        {children}
      </main>
    );
  }

  // Prevent hydration mismatch & flash of protected UI while verifying session
  if (isPortalAuthorized === null || isPortalAuthorized === false) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-zinc-50 dark:bg-zinc-950">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-500 border-t-transparent" />
          <p className="text-xs text-zinc-500 font-medium">
            Verifying session...
          </p>
        </div>
      </div>
    );
  }

  // Withhold protected content until system maintenance status resolves (fail closed)
  if (maintenance.status === "loading") {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-zinc-50 dark:bg-zinc-950">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-500 border-t-transparent" />
          <p className="text-xs text-zinc-500 font-medium">
            Checking system status...
          </p>
        </div>
      </div>
    );
  }

  // Treat status-fetch failures as restricted with retry messaging for non-super-admin users
  if (isStatusCheckFailed) {
    return (
      <div
        role="region"
        aria-label="Maintenance Status Check Failed"
        className="flex min-h-screen w-full items-center justify-center bg-zinc-50 dark:bg-zinc-950 p-4 sm:p-6"
      >
        <div className="relative w-full max-w-lg rounded-3xl border border-rose-300/80 dark:border-rose-900/60 bg-white dark:bg-zinc-900 p-8 shadow-2xl space-y-6 text-center overflow-hidden animate-in fade-in zoom-in-95 duration-200">
          {/* Decorative Top Accent Bar */}
          <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-rose-400 via-rose-500 to-rose-600" />

          {/* Status Icon */}
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-100 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400 shadow-inner ring-8 ring-rose-50 dark:ring-rose-950/30">
            <ShieldAlert className="h-8 w-8 animate-pulse" />
          </div>

          {/* Badge & Title */}
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 dark:bg-rose-950/80 px-3 py-1 text-xs font-bold text-rose-900 dark:text-rose-300 border border-rose-300 dark:border-rose-800">
              <span className="h-2 w-2 rounded-full bg-rose-500 animate-ping" />
              System Access Restricted
            </span>
            <h1 className="text-xl font-extrabold text-zinc-900 dark:text-zinc-100 tracking-tight sm:text-2xl">
              Unable to Verify System Status
            </h1>
            <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
              The platform maintenance status could not be verified due to a
              connection or service issue. Platform access is temporarily
              restricted to protect data integrity. Please retry or contact an
              administrator.
            </p>
          </div>

          {/* Current User Role Notice */}
          <div className="rounded-xl border border-rose-200/80 dark:border-rose-900/40 bg-rose-50/60 dark:bg-rose-950/20 p-3 text-xs text-rose-950 dark:text-rose-200 flex items-center justify-center gap-2">
            <UserIcon className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <span>
              Signed in as <strong>{currentUser?.name || "User"}</strong> (
              {currentUser?.role})
            </span>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col-reverse sm:flex-row items-center justify-center gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleCheckStatusAgain}
              disabled={isCheckingMaintenance}
              className="w-full sm:w-auto"
            >
              <RefreshCw
                className={`mr-2 h-4 w-4 ${isCheckingMaintenance ? "animate-spin" : ""}`}
              />
              Check Status Again
            </Button>
            <Button
              type="button"
              onClick={handleSignOut}
              className="w-full sm:w-auto bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              <LogOut className="mr-2 h-4 w-4" />
              Sign Out
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Block non-super-admin users (e.g. SUB_ADMIN) during maintenance mode
  if (isMaintenanceBlocked) {
    return (
      <div
        role="region"
        aria-label="Maintenance Lockdown"
        className="flex min-h-screen w-full items-center justify-center bg-zinc-50 dark:bg-zinc-950 p-4 sm:p-6"
      >
        <div className="relative w-full max-w-lg rounded-3xl border border-amber-300/80 dark:border-amber-900/60 bg-white dark:bg-zinc-900 p-8 shadow-2xl space-y-6 text-center overflow-hidden animate-in fade-in zoom-in-95 duration-200">
          {/* Decorative Top Accent Bar */}
          <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-amber-400 via-amber-500 to-amber-600" />

          {/* Status Icon */}
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-100 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400 shadow-inner ring-8 ring-amber-50 dark:ring-amber-950/30">
            <ShieldAlert className="h-8 w-8 animate-pulse" />
          </div>

          {/* Badge & Title */}
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 dark:bg-amber-950/80 px-3 py-1 text-xs font-bold text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
              <span className="h-2 w-2 rounded-full bg-amber-500 animate-ping" />
              Maintenance Mode Active
            </span>
            <h1 className="text-xl font-extrabold text-zinc-900 dark:text-zinc-100 tracking-tight sm:text-2xl">
              System Maintenance in Progress
            </h1>
            <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
              {maintenance.maintenanceMessage ||
                "The SmartBin Admin Portal is currently undergoing scheduled maintenance. Platform access is temporarily restricted to Super Administrators to protect data integrity."}
            </p>
          </div>

          {/* Estimated End Time if provided */}
          {maintenance.estimatedEndTime && (
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/50 p-3 text-xs text-zinc-600 dark:text-zinc-400">
              <span className="font-semibold text-zinc-900 dark:text-zinc-200">
                Estimated Completion:
              </span>{" "}
              {new Date(maintenance.estimatedEndTime).toLocaleString()}
            </div>
          )}

          {/* Current User Role Notice */}
          <div className="rounded-xl border border-amber-200/80 dark:border-amber-900/40 bg-amber-50/60 dark:bg-amber-950/20 p-3 text-xs text-amber-950 dark:text-amber-200 flex items-center justify-center gap-2">
            <UserIcon className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              Signed in as <strong>{currentUser?.name || "User"}</strong> (
              {currentUser?.role})
            </span>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col-reverse sm:flex-row items-center justify-center gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleCheckStatusAgain}
              disabled={isCheckingMaintenance}
              className="w-full sm:w-auto"
            >
              <RefreshCw
                className={`mr-2 h-4 w-4 ${isCheckingMaintenance ? "animate-spin" : ""}`}
              />
              Check Status Again
            </Button>
            <Button
              type="button"
              onClick={handleSignOut}
              className="w-full sm:w-auto bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              <LogOut className="mr-2 h-4 w-4" />
              Sign Out
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Prevent flash of unauthorized routes before redirect takes effect
  if (!isRouteAuthorized) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-zinc-50 dark:bg-zinc-950">
        <div className="flex flex-col items-center gap-3 p-6 text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-rose-500 border-t-transparent" />
          <p className="text-sm font-semibold text-rose-600 dark:text-rose-400">
            Access Denied: Redirecting to Dashboard...
          </p>
        </div>
      </div>
    );
  }

  // Render main layout once authorized
  return (
    <div className="flex h-screen w-full overflow-hidden">
      {/* Sidebar Panel */}
      <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />

      {/* Main Content Pane */}
      <div
        className="flex flex-1 flex-col overflow-hidden"
        style={
          {
            "--sidebar-width": isSidebarOpen ? "18rem" : "5rem",
          } as CSSProperties
        }
      >
        {/* Navbar Header */}
        <Navbar
          isSidebarOpen={isSidebarOpen}
          onMenuToggle={() => setIsSidebarOpen((current) => !current)}
        />

        {/* Persistent Maintenance Notice Banner */}
        <MaintenanceBanner />

        {/* Dynamic Page Content Area */}
        <main className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-900/40 p-3 sm:p-5 lg:p-6">
          <div className="mx-auto w-full max-w-screen-2xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
