"use client";

import { usePathname, useRouter } from "next/navigation";
import { Menu, Bell, Search, LogOut, ChevronDown, User, X, Sun, Moon } from "lucide-react";
import { useEffect, useState } from "react";
import { logout } from "@/services/auth.service";

interface NavbarProps {
  isSidebarOpen: boolean;
  onMenuToggle: () => void;
}

const THEME_STORAGE_KEY = "smartbin-theme";

const getPageTitle = (pathname: string): string => {
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length === 0) return "Dashboard";
  
  // Convert kebab-case or slug to Title Case
  const rawTitle = parts[parts.length - 1];
  return rawTitle
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
};

export default function Navbar({ isSidebarOpen, onMenuToggle }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const pageTitle = getPageTitle(pathname);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    if (typeof window === "undefined") {
      return "light";
    }

    const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    return savedTheme === "dark" || (!savedTheme && prefersDark) ? "dark" : "light";
  });

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.documentElement.style.colorScheme = theme;
  }, [theme]);

  const toggleTheme = () => {
    setTheme((currentTheme) => {
      const nextTheme = currentTheme === "dark" ? "light" : "dark";
      window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
      document.documentElement.classList.toggle("dark", nextTheme === "dark");
      document.documentElement.style.colorScheme = nextTheme;
      return nextTheme;
    });
  };

  const handleSignOut = () => {
    setShowProfileMenu(false);
    logout();
    router.replace("/login");
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-zinc-200 bg-white/80 px-6 backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-950/80">
      <div className="flex items-center gap-4">
        {/* Sidebar Toggle */}
        <button
          onClick={onMenuToggle}
          className="rounded-lg p-2 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
          aria-label={isSidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
          aria-expanded={isSidebarOpen}
        >
          {isSidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>

        {/* Dynamic Title / Breadcrumb context */}
        <h1 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 lg:text-2xl">
          {pageTitle}
        </h1>
      </div>

      {/* Header Utilities */}
      <div className="flex items-center gap-4">
        {/* Search Bar (hidden on mobile) */}
        <div className="relative hidden max-w-xs sm:block">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
            <Search className="h-4 w-4 text-zinc-400 dark:text-zinc-500" />
          </div>
          <input
            type="search"
            placeholder="Search smart bins..."
            className="h-9 w-64 rounded-full border border-zinc-200 bg-zinc-50/50 pl-9 pr-4 text-sm text-zinc-800 placeholder-zinc-400 outline-none transition-all focus:border-emerald-500 focus:bg-white dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-100 dark:placeholder-zinc-500 dark:focus:border-emerald-500 dark:focus:bg-zinc-950"
          />
        </div>

        {/* Notifications Icon */}
        <button
          className="relative rounded-full p-2 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
          aria-label="View notifications"
        >
          <Bell className="h-5 w-5" />
          {/* Notification Dot */}
          <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-zinc-950" />
        </button>

        {/* Theme Toggle */}
        <button
          onClick={toggleTheme}
          className="flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-900"
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          aria-pressed={theme === "dark"}
        >
          {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          <span className="hidden sm:inline">{theme === "dark" ? "Light" : "Dark"}</span>
        </button>

        {/* Profile Dropdown */}
        <div className="relative">
          <button
            onClick={() => setShowProfileMenu(!showProfileMenu)}
            className="flex items-center gap-2 rounded-lg p-1.5 text-zinc-700 hover:bg-zinc-50 dark:text-zinc-300 dark:hover:bg-zinc-900"
            aria-label="User menu"
            aria-expanded={showProfileMenu}
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-200 text-sm font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
              <User className="h-4 w-4" />
            </div>
            <ChevronDown className="hidden h-4 w-4 text-zinc-500 sm:block" />
          </button>

          {showProfileMenu && (
            <>
              {/* Overlay to close menu */}
              <div
                className="fixed inset-0 z-40"
                onClick={() => setShowProfileMenu(false)}
              />
              <div className="absolute right-0 z-50 mt-2 w-48 origin-top-right rounded-lg border border-zinc-200 bg-white p-1 shadow-lg dark:border-zinc-800 dark:bg-zinc-950">
                <div className="px-3 py-2 text-xs text-zinc-500 border-b border-zinc-100 dark:border-zinc-900 dark:text-zinc-500">
                  Signed in as <span className="font-semibold block truncate">admin@smartbin.com</span>
                </div>
                <button
                  onClick={() => {
                    setShowProfileMenu(false);
                    // Add logout logic later
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-zinc-700 hover:bg-zinc-50 dark:text-zinc-300 dark:hover:bg-zinc-900/50"
                >
                  <User className="h-4 w-4" />
                  My Profile
                </button>
                <button
                  onClick={handleSignOut}
                  className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/20"
                >
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
