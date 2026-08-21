"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  Menu,
  Bell,
  Search,
  X,
  Sun,
  Moon,
  LayoutDashboard,
  Users,
  Trash2,
  Radio,
  AlertTriangle,
  BarChart3,
  FileText,
  Package,
  Newspaper,
  CircleHelp,
  Images,
  Settings,
  ArrowRight,
  CornerDownLeft,
  ArrowDown,
  ArrowUp,
} from "lucide-react";
import { useEffect, useState, useMemo, useRef } from "react";

interface NavbarProps {
  isSidebarOpen: boolean;
  onMenuToggle: () => void;
}

interface SearchItem {
  id: string;
  title: string;
  category: string;
  description: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  keywords: string[];
}

const SEARCHABLE_ITEMS: SearchItem[] = [
  // Dashboard
  {
    id: "dash-1",
    title: "Dashboard Overview",
    category: "Dashboard",
    description: "System statistics, active bins, operational map",
    href: "/dashboard",
    icon: LayoutDashboard,
    keywords: ["dashboard", "overview", "home", "stats", "map", "telemetry"],
  },
  {
    id: "dash-2",
    title: "Live GIS Map",
    category: "Dashboard",
    description: "Real-time geographic mapping of SmartBin locations",
    href: "/dashboard",
    icon: LayoutDashboard,
    keywords: ["map", "gis", "location", "bins map", "realtime"],
  },

  // Users Management
  {
    id: "user-1",
    title: "Users Management",
    category: "Users",
    description: "Manage admin, super admin, and operator accounts",
    href: "/users",
    icon: Users,
    keywords: [
      "users",
      "accounts",
      "admin",
      "super admin",
      "roles",
      "permissions",
    ],
  },
  {
    id: "user-2",
    title: "Create & Register New User",
    category: "Users",
    description: "Provision new user credentials and role access",
    href: "/users",
    icon: Users,
    keywords: ["create user", "add user", "register user", "new account"],
  },

  // SmartBin Management
  {
    id: "bin-1",
    title: "SmartBin Fleet List",
    category: "SmartBins",
    description: "View all registered waste bin units and fill levels",
    href: "/bins",
    icon: Trash2,
    keywords: ["bins", "smartbin", "waste", "fill level", "capacity", "trash"],
  },
  {
    id: "bin-2",
    title: "Sensor Battery & Hardware Health",
    category: "SmartBins",
    description: "Monitor ultrasonic sensors, battery level, and heartbeats",
    href: "/bins",
    icon: Trash2,
    keywords: ["battery", "sensor", "hardware", "ultrasonic", "health"],
  },

  // Gateway Management
  {
    id: "gw-1",
    title: "Gateway Fleet Management",
    category: "Gateways",
    description: "Monitor LoRaWAN gateway stations and network connections",
    href: "/gateways",
    icon: Radio,
    keywords: ["gateway", "lorawan", "network", "eui", "station", "signal"],
  },
  {
    id: "gw-2",
    title: "Register LoRaWAN Gateway",
    category: "Gateways",
    description: "Connect a new LoRaWAN gateway station to the network",
    href: "/gateways",
    icon: Radio,
    keywords: ["register gateway", "add gateway", "new station"],
  },

  // System Alerts
  {
    id: "alert-1",
    title: "System Alerts & Warnings",
    category: "Alerts",
    description: "Critical bin capacity alerts, offline gateways, low battery",
    href: "/alerts",
    icon: AlertTriangle,
    keywords: [
      "alerts",
      "warnings",
      "critical",
      "full bin",
      "offline",
      "notifications",
    ],
  },

  // Analytics & Reports
  {
    id: "rep-1",
    title: "Analytics & Fill Rate Reports",
    category: "Reports",
    description:
      "Waste generation trends, pickup route efficiency, district stats",
    href: "/reports",
    icon: BarChart3,
    keywords: [
      "analytics",
      "reports",
      "metrics",
      "fill rate",
      "district",
      "graphs",
    ],
  },

  // Activity Logs
  {
    id: "log-1",
    title: "Collection Trips & Activity History",
    category: "Activity Logs",
    description: "Waste pickup trip logs, driver activity, and audit records",
    href: "/collection-history",
    icon: FileText,
    keywords: ["history", "trips", "collection", "drivers", "logs", "pickup"],
  },
  // CMS Management
  {
    id: "cms-content",
    title: "Website Content",
    category: "CMS Management",
    description: "Manage public website content and sections",
    href: "/cms/content",
    icon: FileText,
    keywords: ["cms", "website", "content", "homepage", "public website"],
  },
  {
    id: "cms-products",
    title: "Products",
    category: "CMS Management",
    description: "Manage SmartBin products shown on the public website",
    href: "/cms/products",
    icon: Package,
    keywords: ["cms", "products", "product", "smartbin products"],
  },
  {
    id: "cms-news",
    title: "News & Announcements",
    category: "CMS Management",
    description: "Manage public news and announcements",
    href: "/cms/news-announcements",
    icon: Newspaper,
    keywords: ["cms", "news", "announcement", "announcements", "articles"],
  },
  {
    id: "cms-faq",
    title: "FAQ",
    category: "CMS Management",
    description: "Manage frequently asked questions",
    href: "/cms/faqs",
    icon: CircleHelp,
    keywords: ["cms", "faq", "faqs", "questions", "answers"],
  },
  {
    id: "cms-media",
    title: "Media",
    category: "CMS Management",
    description: "Manage website images and media files",
    href: "/cms/media",
    icon: Images,
    keywords: ["cms", "media", "images", "photos", "files"],
  },
  // Settings
  {
    id: "set-1",
    title: "General System Settings",
    category: "Settings",
    description: "System instance name, timezone, maintenance mode",
    href: "/settings",
    icon: Settings,
    keywords: [
      "settings",
      "general",
      "system name",
      "timezone",
      "maintenance mode",
    ],
  },
  {
    id: "set-2",
    title: "Security & Auth Settings",
    category: "Settings",
    description: "JWT token expiration, 2FA enforcement, session timeout",
    href: "/settings",
    icon: Settings,
    keywords: ["security", "jwt", "auth", "2fa", "password", "session"],
  },
  {
    id: "set-3",
    title: "LoRaWAN & Webhook Configuration",
    category: "Settings",
    description: "Network server host, AppEUI keys, telemetry uplink webhooks",
    href: "/settings",
    icon: Settings,
    keywords: ["lorawan config", "webhook", "api", "network server", "appeui"],
  },
  {
    id: "set-4",
    title: "Database Backup & Retention",
    category: "Settings",
    description:
      "Automated DB snapshots, retention days, trigger manual backup",
    href: "/settings",
    icon: Settings,
    keywords: ["backup", "database", "retention", "snapshots", "export"],
  },
];

const THEME_STORAGE_KEY = "smartbin-theme";

const getPageTitle = (pathname: string): string => {
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length === 0) return "Dashboard";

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

  // States
  const [showNotifications, setShowNotifications] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // Notifications Mock Data
  const [notifications, setNotifications] = useState([
    {
      id: "1",
      title: "SmartBin SB-4022 Full",
      message: "Capacity reached 94% at Sector 7-C Market",
      time: "5 min ago",
      type: "critical",
      unread: true,
    },
    {
      id: "2",
      title: "Gateway GW-009 Offline",
      message: "No heartbeat signal received from Harbor Front",
      time: "12 min ago",
      type: "warning",
      unread: true,
    },
    {
      id: "3",
      title: "Battery Warning",
      message: "Bin #102 battery level below 15%",
      time: "45 min ago",
      type: "info",
      unread: true,
    },
  ]);

  const [theme, setTheme] = useState<"light" | "dark">(() => {
    if (typeof window === "undefined") {
      return "light";
    }

    const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
    const prefersDark = window.matchMedia(
      "(prefers-color-scheme: dark)",
    ).matches;
    return savedTheme === "dark" || (!savedTheme && prefersDark)
      ? "dark"
      : "light";
  });

  const unreadCount = notifications.filter((n) => n.unread).length;

  // Filtered search results
  const filteredResults = useMemo(() => {
    if (!searchQuery.trim()) {
      return SEARCHABLE_ITEMS.slice(0, 6);
    }
    const query = searchQuery.toLowerCase().trim();
    return SEARCHABLE_ITEMS.filter((item) => {
      const titleMatch = item.title.toLowerCase().includes(query);
      const descMatch = item.description.toLowerCase().includes(query);
      const categoryMatch = item.category.toLowerCase().includes(query);
      const keywordMatch = item.keywords.some((k) =>
        k.toLowerCase().includes(query),
      );
      return titleMatch || descMatch || categoryMatch || keywordMatch;
    });
  }, [searchQuery]);

  // Auto scroll highlighted item into view
  useEffect(() => {
    if (isSearchOpen && itemRefs.current[selectedIndex]) {
      itemRefs.current[selectedIndex]?.scrollIntoView({
        block: "nearest",
        behavior: "smooth",
      });
    }
  }, [selectedIndex, isSearchOpen]);

  // Global Keyboard Shortcut (Ctrl+K or Cmd+K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsSearchOpen(true);
      } else if (e.key === "Escape") {
        setIsSearchOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Auto focus search input when opened
  useEffect(() => {
    if (isSearchOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 50);
    }
  }, [isSearchOpen]);

  // Arrow Key & Enter Navigation Handler inside search input
  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) =>
        prev < filteredResults.length - 1 ? prev + 1 : 0,
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) =>
        prev > 0 ? prev - 1 : filteredResults.length - 1,
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (filteredResults.length > 0 && filteredResults[selectedIndex]) {
        handleSelectSearchResult(filteredResults[selectedIndex].href);
      }
    }
  };

  const markAllAsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  };

  const removeNotification = (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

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

  const handleSelectSearchResult = (href: string) => {
    setIsSearchOpen(false);
    setSearchQuery("");
    router.push(href);
  };

  return (
    <>
      <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-zinc-200 bg-white/80 px-6 backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-950/80">
        <div className="flex items-center gap-4">
          {/* Sidebar Toggle */}
          <button
            onClick={onMenuToggle}
            className="rounded-lg p-2 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900 transition-colors"
            aria-label={isSidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
          >
            {isSidebarOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>

          {/* Dynamic Page Title */}
          <h1 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 lg:text-2xl">
            {pageTitle}
          </h1>
        </div>

        {/* Header Utilities */}
        <div className="flex items-center gap-3 sm:gap-4">
          {/* Global Search Trigger Bar */}
          <button
            onClick={() => setIsSearchOpen(true)}
            className="flex h-10 items-center justify-between gap-3 rounded-xl border px-3.5 text-xs font-medium shadow-xs group transition-all duration-300 ease-out sm:w-64 hover:sm:w-72 focus:sm:w-72 bg-zinc-50 border-zinc-200 text-zinc-600 hover:bg-white hover:border-zinc-400 hover:text-zinc-900 hover:-translate-y-0.5 hover:shadow-md dark:bg-zinc-900 dark:border-zinc-700/80 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:border-zinc-500 dark:hover:text-white dark:hover:shadow-zinc-950/60 active:translate-y-0 active:scale-[0.98]"
          >
            <span className="flex items-center gap-2 truncate">
              <Search className="h-4 w-4 shrink-0 transition-all duration-300 text-zinc-400 group-hover:scale-110 group-hover:-rotate-6 group-hover:text-blue-600 dark:text-zinc-500 dark:group-hover:text-blue-400" />
              <span className="hidden sm:inline truncate">
                Search tasks & pages...
              </span>
              <span className="sm:hidden">Search...</span>
            </span>
            <kbd className="hidden sm:inline-flex items-center gap-0.5 rounded border px-1.5 py-0.5 text-[10px] font-semibold transition-all duration-300 border-zinc-200 bg-zinc-100 text-zinc-500 group-hover:scale-105 group-hover:border-zinc-400 group-hover:bg-zinc-200 group-hover:text-zinc-800 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400 dark:group-hover:border-zinc-500 dark:group-hover:bg-zinc-700 dark:group-hover:text-zinc-200">
              ⌘K
            </kbd>
          </button>

          {/* Notifications Popover */}
          <div className="relative">
            <button
              onClick={() => {
                setShowNotifications(!showNotifications);
              }}
              className="relative rounded-full p-2 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900 transition-colors"
              aria-label="View notifications"
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white ring-2 ring-white dark:ring-zinc-950">
                  {unreadCount}
                </span>
              )}
            </button>

            {showNotifications && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowNotifications(false)}
                />
                <div className="absolute right-0 z-50 mt-2 w-80 sm:w-96 origin-top-right rounded-2xl border border-zinc-200 bg-white p-4 shadow-xl dark:border-zinc-800 dark:bg-zinc-950">
                  <div className="flex items-center justify-between pb-3 border-b border-zinc-100 dark:border-zinc-900">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-zinc-900 dark:text-white text-sm">
                        Admin Notifications
                      </h3>
                      {unreadCount > 0 && (
                        <span className="rounded-full bg-rose-100 dark:bg-rose-950/40 px-2 py-0.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
                          {unreadCount} new
                        </span>
                      )}
                    </div>
                    {unreadCount > 0 && (
                      <button
                        onClick={markAllAsRead}
                        className="text-xs text-blue-600 hover:underline dark:text-blue-400"
                      >
                        Mark all as read
                      </button>
                    )}
                  </div>

                  <div className="mt-3 space-y-2 max-h-72 overflow-y-auto scrollbar-thin">
                    {notifications.length === 0 ? (
                      <p className="py-6 text-center text-xs text-zinc-400">
                        No notifications right now.
                      </p>
                    ) : (
                      notifications.map((item) => (
                        <div
                          key={item.id}
                          className={`group relative flex items-start gap-3 rounded-xl p-3 transition ${
                            item.unread
                              ? "bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-150 dark:border-zinc-850"
                              : "hover:bg-zinc-50 dark:hover:bg-zinc-900/30"
                          }`}
                        >
                          <div
                            className={`mt-0.5 h-2 w-2 shrink-0 rounded-full ${
                              item.type === "critical"
                                ? "bg-rose-500"
                                : item.type === "warning"
                                  ? "bg-amber-500"
                                  : "bg-sky-500"
                            }`}
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-1">
                              <p className="text-xs font-semibold text-zinc-900 dark:text-white truncate">
                                {item.title}
                              </p>
                              <span className="text-[10px] text-zinc-400 shrink-0">
                                {item.time}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2">
                              {item.message}
                            </p>
                          </div>
                          <button
                            onClick={() => removeNotification(item.id)}
                            className="opacity-0 group-hover:opacity-100 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 transition"
                            aria-label="Dismiss notification"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="mt-3 pt-3 border-t border-zinc-100 dark:border-zinc-900 text-center">
                    <button
                      onClick={() => {
                        setShowNotifications(false);
                        router.push("/alerts");
                      }}
                      className="text-xs font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
                    >
                      View All System Alerts →
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Theme Toggle Button */}
          <button
            onClick={toggleTheme}
            className="flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-900 transition-colors"
            aria-label={
              theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
            }
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-zinc-600" />
            )}
            <span className="hidden sm:inline">
              {theme === "dark" ? "Light" : "Dark"}
            </span>
          </button>
        </div>
      </header>

      {/* Global Command Palette / Search Modal */}
      {isSearchOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 px-4 bg-zinc-950/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div
            className="fixed inset-0"
            onClick={() => setIsSearchOpen(false)}
          />

          <div className="relative z-50 w-full max-w-2xl rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-950 overflow-hidden animate-in zoom-in-95 duration-150">
            {/* Search Input Box */}
            <div className="flex items-center border-b border-zinc-100 dark:border-zinc-900 px-4 py-3">
              <Search className="h-5 w-5 text-blue-600 dark:text-blue-400 shrink-0 mr-3" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSelectedIndex(0);
                }}
                onKeyDown={handleInputKeyDown}
                placeholder="Search anything (tasks, pages, gateways, alerts, settings)..."
                className="w-full bg-transparent text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 outline-none"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="rounded-full p-1 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Search Results Area */}
            <div className="max-h-96 overflow-y-auto p-2 scrollbar-thin space-y-1">
              {filteredResults.length === 0 ? (
                <div className="py-12 text-center">
                  <Search className="h-8 w-8 mx-auto text-zinc-300 dark:text-zinc-700 mb-2" />
                  <p className="text-sm font-semibold text-zinc-600 dark:text-zinc-400">
                    No matching task or page found
                  </p>
                </div>
              ) : (
                filteredResults.map((item, index) => {
                  const Icon = item.icon;
                  const isSelected = selectedIndex === index;

                  return (
                    <button
                      key={item.id}
                      ref={(el) => {
                        itemRefs.current[index] = el;
                      }}
                      onClick={() => handleSelectSearchResult(item.href)}
                      onMouseEnter={() => setSelectedIndex(index)}
                      className={`group flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left transition-all duration-200 ease-out ${
                        isSelected
                          ? "bg-blue-600 text-white dark:bg-blue-600 shadow-md shadow-blue-600/20 translate-x-1"
                          : "hover:bg-zinc-100 dark:hover:bg-zinc-900/60 hover:translate-x-1 text-zinc-900 dark:text-zinc-100"
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-all duration-300 ${
                            isSelected
                              ? "bg-white/20 text-white scale-105"
                              : "bg-zinc-100 text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400 group-hover:scale-105 group-hover:bg-blue-50 group-hover:text-blue-600 dark:group-hover:bg-blue-950/40 dark:group-hover:text-blue-400"
                          }`}
                        >
                          <Icon className="h-4 w-4 transition-transform duration-300 group-hover:scale-110" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p
                              className={`text-xs font-bold truncate transition-colors duration-200 ${
                                isSelected
                                  ? "text-white"
                                  : "text-zinc-900 dark:text-zinc-100 group-hover:text-blue-600 dark:group-hover:text-blue-400"
                              }`}
                            >
                              {item.title}
                            </p>
                            <span
                              className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold transition-all duration-200 ${
                                isSelected
                                  ? "bg-white/20 text-white"
                                  : "bg-zinc-100 text-zinc-500 dark:bg-zinc-900 dark:text-zinc-400 group-hover:bg-blue-100 dark:group-hover:bg-blue-900/40 group-hover:text-blue-700 dark:group-hover:text-blue-300"
                              }`}
                            >
                              {item.category}
                            </span>
                          </div>
                          <p
                            className={`text-[11px] truncate mt-0.5 transition-colors duration-200 ${
                              isSelected
                                ? "text-blue-100"
                                : "text-zinc-500 dark:text-zinc-400"
                            }`}
                          >
                            {item.description}
                          </p>
                        </div>
                      </div>
                      <ArrowRight
                        className={`h-4 w-4 transition-all duration-300 shrink-0 ml-2 ${
                          isSelected
                            ? "text-white opacity-100 translate-x-1"
                            : "text-zinc-400 opacity-0 group-hover:opacity-100 group-hover:translate-x-1 group-hover:text-blue-600 dark:group-hover:text-blue-400"
                        }`}
                      />
                    </button>
                  );
                })
              )}
            </div>

            {/* Footer Hints */}
            <div className="flex items-center justify-between border-t border-zinc-100 dark:border-zinc-900 bg-zinc-50/50 px-4 py-2.5 text-[11px] text-zinc-500 dark:bg-zinc-950/50">
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1 font-medium">
                  <kbd className="flex h-4 items-center gap-0.5 rounded border border-zinc-200 bg-white px-1 font-mono text-[10px] shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
                    <ArrowUp className="h-2.5 w-2.5" />
                    <ArrowDown className="h-2.5 w-2.5" />
                  </kbd>
                  Navigate
                </span>
                <span className="flex items-center gap-1 font-medium">
                  <kbd className="flex h-4 items-center rounded border border-zinc-200 bg-white px-1 font-mono text-[10px] shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
                    <CornerDownLeft className="h-2.5 w-2.5 mr-0.5" />
                    Select
                  </kbd>
                </span>
                <span className="flex items-center gap-1 font-medium">
                  <kbd className="flex h-4 items-center rounded border border-zinc-200 bg-white px-1 font-mono text-[10px] shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
                    Esc
                  </kbd>
                  Close
                </span>
              </div>
              <span className="text-blue-600 dark:text-blue-400 font-bold hidden sm:inline">
                SmartBin Search
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
