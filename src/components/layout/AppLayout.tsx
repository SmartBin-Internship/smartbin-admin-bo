"use client";
import Sidebar from "./Sidebar";
import Navbar from "./Navbar";
import {
  type CSSProperties,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { usePathname, useRouter } from "next/navigation";

import {
  getStoredToken,
  getStoredUser,
  isAdminRole,
} from "@/services/auth.service";

function getAdminAuthSnapshot(): boolean | null {
  if (typeof window === "undefined") return null;
  const token = getStoredToken();
  if (!token) return false;

  const user = getStoredUser();
  if (!user) return false;

  return isAdminRole(user.role);
}

function subscribeAuth(callback: () => void) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isLoginPage = pathname === "/login";

  // Initialize desktop sidebar state lazily without useEffect setState
  const [isSidebarOpen, setIsSidebarOpen] = useState(() => {
    if (typeof window !== "undefined") {
      return window.innerWidth >= 1024;
    }
    return false;
  });

  // Track previous pathname during render to auto-close mobile sidebar on navigation
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setIsSidebarOpen(false);
    }
  }

  const isAdminAuthorized = useSyncExternalStore(
    subscribeAuth,
    getAdminAuthSnapshot,
    () => null,
  );

  useEffect(() => {
    if (!isLoginPage && isAdminAuthorized === false) {
      router.replace("/login");
    }
  }, [isAdminAuthorized, isLoginPage, router]);

  // Always render login page immediately without layout
  if (isLoginPage) {
    return (
      <main className="min-h-screen w-full bg-white dark:bg-black">
        {children}
      </main>
    );
  }

  // Prevent hydration mismatch & flash of protected UI while verifying session
  if (isAdminAuthorized === null || isAdminAuthorized === false) {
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

  // Render main layout once authorized
  return (
    <div className="flex h-screen w-screen overflow-hidden">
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

        {/* Dynamic Page Content Area */}
        <main className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-900/40 p-3 sm:p-5 lg:p-6">
          <div className="mx-auto w-full max-w-screen-2xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
