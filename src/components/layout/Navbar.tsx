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
  CircleHelp,
  Images,
  Settings,
  ArrowRight,
  CornerDownLeft,
  ArrowDown,
  ArrowUp,
  Check,
  CheckCheck,
  RefreshCw,
  ShieldAlert,
  Info,
} from "lucide-react";
import { useEffect, useState, useMemo, useRef, useCallback } from "react";
import {
  fetchUnresolvedAlertsApi,
  acknowledgeAlertApi,
  acknowledgeAlertsBatchApi,
  formatRelativeTime,
  formatAlertProblemText,
  AlertItem,
} from "@/services/alert.service";
import {
  getStoredToken,
  getStoredUser,
  isSubAdminRole,
} from "@/services/auth.service";
import { isMatchingDistrict } from "@/utils/district.utils";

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
    title: "System Activity & Audit Logs",
    category: "Activity Logs",
    description: "System audit logs, operator changes, and telemetry records",
    href: "/activity-logs",
    icon: FileText,
    keywords: [
      "history",
      "audit",
      "activity",
      "logs",
      "events",
      "actions",
      "admin",
    ],
  },
  // CMS Management
  {
    id: "cms-content",
    title: "Website Content",
    category: "CMS Management",
    description: "Manage public website content and sections",
    href: "/cms/content",
    icon: FileText,
    keywords: [
      "cms",
      "website",
      "content",
      "homepage",
      "public website",
      "article",
    ],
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

const CLEARED_NOTIFICATIONS_STORAGE_PREFIX = "smartbin-cleared-notifications";

const getClearedNotificationsStorageKey = () => {
  if (typeof window === "undefined")
    return CLEARED_NOTIFICATIONS_STORAGE_PREFIX;
  const user = getStoredUser();
  return `${CLEARED_NOTIFICATIONS_STORAGE_PREFIX}${user?.id ? `-${user.id}` : ""}`;
};

/**
 * Determines whether an alert originated from an authoritative LoRaWAN Gateway.
 * Alerts must possess authoritative gateway identity (sourceType === "GATEWAY",
 * or if sourceType is unspecified, a validated gateway device identifier like GW-*).
 * This prevents integration, API, server, or other infrastructure alerts with titles
 * containing "gateway" from misrouting to the LoRaWAN gateways page.
 */
export const isGatewayAlert = (item: {
  sourceType?: AlertItem["sourceType"] | string | null;
  subSource?: string | null;
}): boolean => {
  if (item.sourceType?.toUpperCase() === "GATEWAY") {
    return true;
  }
  if (
    !item.sourceType &&
    typeof item.subSource === "string" &&
    item.subSource.startsWith("GW-")
  ) {
    return true;
  }
  return false;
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
  const notificationRef = useRef<HTMLDivElement>(null);
  const notificationRequestIdRef = useRef(0);
  const notificationAbortControllerRef = useRef<AbortController | null>(null);

  // Real-time Notifications State
  const [notifications, setNotifications] = useState<AlertItem[]>([]);
  const [isLoadingNotifications, setIsLoadingNotifications] = useState(true);
  const [hasNotificationError, setHasNotificationError] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [notificationFilter, setNotificationFilter] = useState<
    "all" | "unread"
  >("all");
  const [activeDistrict, setActiveDistrict] = useState<string | null>(null);

  const [clearedIds, setClearedIds] = useState<Set<string>>(() => {
    if (typeof window === "undefined") return new Set();
    try {
      const key = getClearedNotificationsStorageKey();
      const raw = localStorage.getItem(key);
      return raw ? new Set(JSON.parse(raw)) : new Set();
    } catch {
      return new Set();
    }
  });

  const isAlertUnread = useCallback((alert: AlertItem): boolean => {
    return (
      alert.status === "NEW" ||
      alert.status === "UNRESOLVED" ||
      (!alert.acknowledgedAt && !alert.acknowledgedBy)
    );
  }, []);

  const loadNotifications = useCallback(async (isManualRefresh = false) => {
    if (typeof window === "undefined") return;
    const token = getStoredToken();
    if (!token) {
      setIsLoadingNotifications(false);
      return;
    }

    // Abort prior in-flight request
    if (notificationAbortControllerRef.current) {
      notificationAbortControllerRef.current.abort();
    }
    const abortController = new AbortController();
    notificationAbortControllerRef.current = abortController;
    const requestId = ++notificationRequestIdRef.current;

    if (isManualRefresh) {
      setIsRefreshing(true);
    }

    try {
      const user = getStoredUser();
      const list = await fetchUnresolvedAlertsApi({
        signal: abortController.signal,
      });

      // Discard stale out-of-order responses or aborted requests
      if (
        requestId !== notificationRequestIdRef.current ||
        abortController.signal.aborted
      ) {
        return;
      }

      const items = Array.isArray(list) ? list : [];

      const district = user?.district || null;
      setActiveDistrict(district);

      const scoped =
        user && isSubAdminRole(user.role)
          ? items.filter((a) =>
              isMatchingDistrict(district, a.district, a.locationName),
            )
          : items;

      setNotifications(scoped);
      setHasNotificationError(false);
    } catch (err: unknown) {
      const isAbort =
        abortController.signal.aborted ||
        (err instanceof Error && err.name === "AbortError") ||
        (typeof err === "object" &&
          err !== null &&
          (err as { name?: string }).name === "AbortError");

      if (isAbort) {
        return;
      }

      if (requestId === notificationRequestIdRef.current) {
        console.warn("Failed to load notifications:", err);
        setHasNotificationError(true);
      }
    } finally {
      if (requestId === notificationRequestIdRef.current) {
        setIsLoadingNotifications(false);
        setIsRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    const initialTimer = setTimeout(() => {
      void loadNotifications();
    }, 0);

    const interval = setInterval(() => {
      void loadNotifications();
    }, 30000);

    const handleFocus = () => {
      loadNotifications();
    };
    window.addEventListener("focus", handleFocus);

    const handleAlertsUpdated = () => {
      loadNotifications();
    };

    const handleAuthChange = () => {
      try {
        const key = getClearedNotificationsStorageKey();
        const raw = localStorage.getItem(key);
        setClearedIds(raw ? new Set(JSON.parse(raw)) : new Set());
      } catch {
        setClearedIds(new Set());
      }
      loadNotifications();
    };

    window.addEventListener("smartbin-alert-updated", handleAlertsUpdated);
    window.addEventListener("auth-change", handleAuthChange);
    window.addEventListener("storage", handleAlertsUpdated);

    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("smartbin-alert-updated", handleAlertsUpdated);
      window.removeEventListener("auth-change", handleAuthChange);
      window.removeEventListener("storage", handleAlertsUpdated);
      if (notificationAbortControllerRef.current) {
        notificationAbortControllerRef.current.abort();
      }
    };
  }, [loadNotifications]);

  // Close notifications popover when clicking outside or pressing Escape
  useEffect(() => {
    if (!showNotifications) return;

    const handlePointerDownOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (!document.contains(target)) return;
      if (
        notificationRef.current &&
        !notificationRef.current.contains(target)
      ) {
        setShowNotifications(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setShowNotifications(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDownOutside);
    document.addEventListener("touchstart", handlePointerDownOutside);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDownOutside);
      document.removeEventListener("touchstart", handlePointerDownOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [showNotifications]);

  const activeNotifications = useMemo(() => {
    return notifications.filter((n) => !clearedIds.has(n.id));
  }, [notifications, clearedIds]);

  const unreadCount = useMemo(() => {
    return activeNotifications.filter(isAlertUnread).length;
  }, [activeNotifications, isAlertUnread]);

  const hasCriticalUnread = useMemo(() => {
    return activeNotifications.some(
      (n) => isAlertUnread(n) && n.severity === "CRITICAL",
    );
  }, [activeNotifications, isAlertUnread]);

  const displayedNotifications = useMemo(() => {
    if (notificationFilter === "unread") {
      return activeNotifications.filter(isAlertUnread);
    }
    return activeNotifications;
  }, [activeNotifications, notificationFilter, isAlertUnread]);

  const [theme, setTheme] = useState<"light" | "dark">(() => {
    if (typeof window === "undefined") {
      return "light";
    }

    const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
    const prefersDark =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-color-scheme: dark)").matches
        : false;
    return savedTheme === "dark" || (!savedTheme && prefersDark)
      ? "dark"
      : "light";
  });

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

  const markAllAsRead = async () => {
    const unreadItems = activeNotifications.filter(isAlertUnread);
    const unreadIds = unreadItems.map((n) => n.id);
    if (unreadIds.length === 0) return;

    // Abort pending notifications request and bump generation so stale fetch results cannot overwrite optimistic update
    if (notificationAbortControllerRef.current) {
      notificationAbortControllerRef.current.abort();
    }
    notificationRequestIdRef.current++;

    const user = getStoredUser();
    const userName = user?.name || "Admin User";
    const now = new Date().toISOString();

    setNotifications((prev) =>
      prev.map((n) =>
        unreadIds.includes(n.id)
          ? {
              ...n,
              status: "ACK",
              acknowledgedBy: userName,
              acknowledgedAt: now,
            }
          : n,
      ),
    );

    try {
      await acknowledgeAlertsBatchApi(unreadIds, userName);
    } catch (err) {
      console.warn("Failed to batch acknowledge notifications:", err);
      loadNotifications();
    }
  };

  const handleAcknowledgeNotification = async (
    item: AlertItem,
    e?: React.MouseEvent,
  ) => {
    e?.stopPropagation();

    // Abort pending notifications request and bump generation so stale fetch results cannot overwrite optimistic update
    if (notificationAbortControllerRef.current) {
      notificationAbortControllerRef.current.abort();
    }
    notificationRequestIdRef.current++;

    const user = getStoredUser();
    const userName = user?.name || "Admin User";
    const now = new Date().toISOString();

    setNotifications((prev) =>
      prev.map((n) =>
        n.id === item.id
          ? {
              ...n,
              status: "ACK",
              acknowledgedBy: userName,
              acknowledgedAt: now,
            }
          : n,
      ),
    );

    try {
      await acknowledgeAlertApi(item.id, userName, item);
    } catch (err) {
      console.warn("Failed to acknowledge notification:", err);
      loadNotifications();
    }
  };

  const handleClearNotification = async (
    alertId: string,
    e?: React.MouseEvent,
  ) => {
    e?.stopPropagation();
    const item = notifications.find((n) => n.id === alertId);

    setClearedIds((prev) => {
      const next = new Set(prev);
      next.add(alertId);
      if (typeof window !== "undefined") {
        try {
          const key = getClearedNotificationsStorageKey();
          localStorage.setItem(
            key,
            JSON.stringify(Array.from(next).slice(-200)),
          );
        } catch (err) {
          console.warn("Failed to persist cleared notifications:", err);
        }
      }
      return next;
    });

    if (item && isAlertUnread(item)) {
      const user = getStoredUser();
      const userName = user?.name || "Admin User";
      try {
        await acknowledgeAlertApi(alertId, userName, item);
      } catch (err) {
        console.warn("Failed to acknowledge cleared notification:", err);
      }
    }
  };

  const handleClearAllNotifications = async () => {
    const toClear = displayedNotifications;
    if (toClear.length === 0) return;

    const idsToClear = toClear.map((n) => n.id);
    const unreadToAck = toClear.filter(isAlertUnread).map((n) => n.id);

    setClearedIds((prev) => {
      const next = new Set(prev);
      idsToClear.forEach((id) => next.add(id));
      if (typeof window !== "undefined") {
        try {
          const key = getClearedNotificationsStorageKey();
          localStorage.setItem(
            key,
            JSON.stringify(Array.from(next).slice(-200)),
          );
        } catch (err) {
          console.warn("Failed to persist cleared notifications:", err);
        }
      }
      return next;
    });

    if (unreadToAck.length > 0) {
      const user = getStoredUser();
      const userName = user?.name || "Admin User";
      try {
        await acknowledgeAlertsBatchApi(unreadToAck, userName);
      } catch (err) {
        console.warn("Failed to batch acknowledge cleared notifications:", err);
      }
    }
  };

  const handleNotificationClick = (item: AlertItem) => {
    if (isAlertUnread(item)) {
      handleAcknowledgeNotification(item);
    }
    setShowNotifications(false);
    if (isGatewayAlert(item)) {
      router.push("/gateways");
    } else {
      const query = item.title || item.source || "";
      router.push(`/alerts?search=${encodeURIComponent(query)}`);
    }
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
          <div className="relative" ref={notificationRef}>
            <button
              onClick={() => {
                const nextState = !showNotifications;
                setShowNotifications(nextState);
                if (nextState) loadNotifications();
              }}
              className="relative rounded-full p-2 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              aria-label={
                hasNotificationError
                  ? unreadCount > 0
                    ? `View notifications (${unreadCount} unread, alerts service unavailable)`
                    : "View notifications (Alerts service unavailable)"
                  : `View notifications (${unreadCount} unread)`
              }
              title={
                hasNotificationError
                  ? unreadCount > 0
                    ? `Notifications (${unreadCount} unread - live alerts unavailable)`
                    : "Notifications (Alerts service unavailable)"
                  : `Notifications (${unreadCount} unread)`
              }
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center">
                  {hasCriticalUnread && (
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                  )}
                  <span
                    className={`relative inline-flex items-center justify-center min-w-4 h-4 px-1 rounded-full text-[10px] font-bold text-white ring-2 ${
                      hasNotificationError
                        ? "bg-amber-600 ring-amber-300 dark:ring-amber-900"
                        : "bg-rose-500 ring-white dark:ring-zinc-950"
                    }`}
                  >
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                </span>
              )}
              {hasNotificationError && unreadCount === 0 && (
                <span
                  data-testid="notifications-offline-badge"
                  className="absolute top-1 right-1 flex h-2.5 w-2.5 rounded-full bg-amber-500 ring-2 ring-white dark:ring-zinc-950"
                  title="Alerts service unavailable"
                />
              )}
            </button>

            {showNotifications && (
              <div
                role="region"
                aria-label="Admin Notifications Menu"
                className="absolute right-0 z-50 mt-2 w-84 sm:w-96 origin-top-right rounded-2xl border border-zinc-200 bg-white p-4 shadow-xl dark:border-zinc-800 dark:bg-zinc-950 flex flex-col max-h-[85vh] animate-in fade-in zoom-in-95 duration-150"
              >
                {/* Header */}
                <div className="flex items-center justify-between pb-3 border-b border-zinc-100 dark:border-zinc-900 shrink-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-zinc-900 dark:text-white text-sm">
                      Admin Notifications
                    </h3>
                    {hasNotificationError ? (
                      <span
                        data-testid="notification-status-badge"
                        className="rounded-full bg-amber-100 dark:bg-amber-950/40 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-400 flex items-center gap-1"
                      >
                        <AlertTriangle className="h-3 w-3 shrink-0" />
                        {activeNotifications.length > 0
                          ? "Stale Data"
                          : "Unavailable"}
                      </span>
                    ) : unreadCount > 0 ? (
                      <span className="rounded-full bg-rose-100 dark:bg-rose-950/40 px-2 py-0.5 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                        {unreadCount} new
                      </span>
                    ) : (
                      <span className="rounded-full bg-emerald-100 dark:bg-emerald-950/40 px-2 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                        All caught up
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => loadNotifications(true)}
                      disabled={isRefreshing}
                      className="p-1 rounded-md text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 transition disabled:opacity-50"
                      title="Refresh notifications"
                      aria-label="Refresh notifications"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin text-blue-600" : ""}`}
                      />
                    </button>
                    {unreadCount > 0 && (
                      <button
                        onClick={markAllAsRead}
                        className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400 flex items-center gap-1"
                      >
                        <CheckCheck className="h-3.5 w-3.5" />
                        Mark all read
                      </button>
                    )}
                  </div>
                </div>

                {/* Visible Unavailable / Stale Data Banner */}
                {hasNotificationError && (
                  <div
                    role="alert"
                    data-testid="notifications-unavailable-banner"
                    className="mt-2.5 flex items-center justify-between gap-2 rounded-xl bg-amber-50 p-2.5 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/40 shrink-0"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                      <span className="truncate font-medium">
                        {notifications.length > 0
                          ? "Live alert updates unavailable (showing stale data)"
                          : "Alerts service unavailable"}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => loadNotifications(true)}
                      disabled={isRefreshing}
                      className="shrink-0 font-semibold underline hover:no-underline text-amber-900 dark:text-amber-200 disabled:opacity-50"
                    >
                      Retry
                    </button>
                  </div>
                )}

                {/* Filter Pills */}
                <div className="flex items-center gap-1.5 py-2.5 border-b border-zinc-100 dark:border-zinc-900 text-xs shrink-0">
                  <button
                    onClick={() => setNotificationFilter("all")}
                    className={`px-2.5 py-1 rounded-lg font-medium transition ${
                      notificationFilter === "all"
                        ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                        : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
                    }`}
                  >
                    All ({activeNotifications.length})
                  </button>
                  <button
                    onClick={() => setNotificationFilter("unread")}
                    className={`px-2.5 py-1 rounded-lg font-medium transition ${
                      notificationFilter === "unread"
                        ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                        : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
                    }`}
                  >
                    Unread ({unreadCount})
                  </button>
                  {activeDistrict && (
                    <span className="ml-auto text-[10px] text-zinc-400 truncate max-w-[120px]">
                      {activeDistrict}
                    </span>
                  )}
                </div>

                {/* Items List */}
                <div
                  data-testid="notifications-list"
                  className={`mt-2 space-y-2 flex-1 min-h-0 transition-all duration-200 ${
                    displayedNotifications.length > 3
                      ? "max-h-[335px] overflow-y-auto scrollbar-thin overscroll-contain pr-1"
                      : "max-h-none overflow-y-visible pr-0.5"
                  }`}
                >
                  {isLoadingNotifications && notifications.length === 0 ? (
                    <div className="space-y-2.5 py-3">
                      {[1, 2, 3].map((i) => (
                        <div
                          key={i}
                          className="flex items-start gap-3 rounded-xl p-3 bg-zinc-50 dark:bg-zinc-900/40 animate-pulse"
                        >
                          <div className="h-8 w-8 rounded-lg bg-zinc-200 dark:bg-zinc-800 shrink-0" />
                          <div className="flex-1 space-y-2 min-w-0">
                            <div className="h-3 w-3/4 rounded bg-zinc-200 dark:bg-zinc-800" />
                            <div className="h-2.5 w-full rounded bg-zinc-200 dark:bg-zinc-800" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : hasNotificationError && notifications.length === 0 ? (
                    <div
                      data-testid="notifications-unavailable-empty-state"
                      className="py-8 px-4 text-center"
                    >
                      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 mb-2">
                        <AlertTriangle className="h-5 w-5" />
                      </div>
                      <p className="text-xs font-semibold text-zinc-900 dark:text-white">
                        Alerts Service Unavailable
                      </p>
                      <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                        Unable to connect to the alerts service. Live incidents
                        cannot be loaded.
                      </p>
                      <button
                        type="button"
                        onClick={() => loadNotifications(true)}
                        disabled={isRefreshing}
                        className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 transition disabled:opacity-50"
                      >
                        <RefreshCw
                          className={`h-3 w-3 ${isRefreshing ? "animate-spin text-blue-600" : ""}`}
                        />
                        <span>Retry Connection</span>
                      </button>
                    </div>
                  ) : displayedNotifications.length === 0 ? (
                    <div className="py-8 px-4 text-center">
                      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 mb-2">
                        <Check className="h-5 w-5" />
                      </div>
                      <p className="text-xs font-semibold text-zinc-900 dark:text-white">
                        {notificationFilter === "unread"
                          ? "All notifications acknowledged!"
                          : clearedIds.size > 0 && notifications.length > 0
                            ? "All notifications cleared"
                            : "No active system alerts"}
                      </p>
                      <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                        {notificationFilter === "unread"
                          ? "You have zero unread alerts requiring attention."
                          : clearedIds.size > 0 && notifications.length > 0
                            ? "You have cleared all notifications in this view. Use 'View All Alerts' to see full history."
                            : "All monitored units and network stations are healthy."}
                      </p>
                    </div>
                  ) : (
                    displayedNotifications.map((item) => {
                      const isUnread = isAlertUnread(item);
                      return (
                        <div
                          key={item.id}
                          onClick={() => handleNotificationClick(item)}
                          className={`group relative flex items-start gap-3 rounded-xl p-3 text-left transition cursor-pointer ${
                            isUnread
                              ? "bg-blue-50/60 hover:bg-blue-50 dark:bg-blue-950/20 dark:hover:bg-blue-950/40 border border-blue-100/80 dark:border-blue-900/40"
                              : "hover:bg-zinc-50 dark:hover:bg-zinc-900/40 border border-transparent"
                          }`}
                        >
                          {/* Severity Icon Badge */}
                          <div
                            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                              isGatewayAlert(item)
                                ? item.severity === "CRITICAL"
                                  ? "bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400"
                                  : "bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
                                : item.severity === "CRITICAL"
                                  ? "bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400"
                                  : item.severity === "WARNING"
                                    ? "bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400"
                                    : "bg-sky-100 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400"
                            }`}
                          >
                            {isGatewayAlert(item) ? (
                              <Radio className="h-4 w-4" />
                            ) : item.severity === "CRITICAL" ? (
                              <ShieldAlert className="h-4 w-4" />
                            ) : item.severity === "WARNING" ? (
                              <AlertTriangle className="h-4 w-4" />
                            ) : (
                              <Info className="h-4 w-4" />
                            )}
                          </div>

                          {/* Content */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-1">
                              <p
                                className={`text-xs truncate ${
                                  isUnread
                                    ? "font-bold text-zinc-900 dark:text-white"
                                    : "font-semibold text-zinc-700 dark:text-zinc-300"
                                }`}
                              >
                                {item.title}
                              </p>
                              <span className="text-[10px] text-zinc-400 shrink-0">
                                {formatRelativeTime(
                                  item.createdAt || item.timestamp,
                                )}
                              </span>
                            </div>
                            <p className="mt-1 text-xs line-clamp-2 leading-relaxed">
                              <span className="font-bold text-zinc-900 dark:text-zinc-100">
                                Problem:{" "}
                              </span>
                              <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                                {formatAlertProblemText(item.description)}
                              </span>
                            </p>
                            <div className="mt-1.5 flex items-center gap-2 text-[10px] text-zinc-400">
                              <span className="truncate max-w-[140px] font-medium text-zinc-500 dark:text-zinc-400">
                                {item.source || item.locationName || "SmartBin"}
                              </span>
                              {item.district && (
                                <>
                                  <span>•</span>
                                  <span className="truncate">
                                    {item.district}
                                  </span>
                                </>
                              )}
                              {isUnread ? (
                                <span className="ml-auto inline-flex items-center px-1.5 py-0.2 rounded font-semibold text-[9px] bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                                  NEW
                                </span>
                              ) : (
                                <span className="ml-auto inline-flex items-center px-1.5 py-0.2 rounded font-medium text-[9px] bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                                  ACK
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Action Buttons */}
                          <div className="flex items-center gap-1 shrink-0 self-start mt-0.5">
                            {isUnread && (
                              <button
                                type="button"
                                onClick={(e) =>
                                  handleAcknowledgeNotification(item, e)
                                }
                                className="p-1 rounded hover:bg-white dark:hover:bg-zinc-800 text-zinc-400 hover:text-blue-600 dark:hover:text-blue-400 transition"
                                title="Mark as read (Acknowledge)"
                                aria-label="Mark as read"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={(e) =>
                                handleClearNotification(item.id, e)
                              }
                              className="p-1 rounded hover:bg-white dark:hover:bg-zinc-800 text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 transition"
                              title="Clear notification"
                              aria-label="Clear notification"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Footer */}
                <div className="mt-3 pt-3 border-t border-zinc-100 dark:border-zinc-900 flex items-center justify-between shrink-0 gap-2">
                  <button
                    type="button"
                    onClick={handleClearAllNotifications}
                    disabled={displayedNotifications.length === 0}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-rose-600 dark:text-zinc-400 dark:hover:text-rose-400 px-2.5 py-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 transition disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-zinc-500"
                    title="Clear all notifications"
                    aria-label="Clear all notifications"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Clear All</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowNotifications(false);
                      router.push("/alerts");
                    }}
                    className="ml-auto inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 px-3 py-1.5 rounded-lg bg-blue-50/70 hover:bg-blue-100 dark:bg-blue-950/50 dark:hover:bg-blue-900/60 transition"
                    title="View all alerts in system"
                    aria-label="View All Alerts"
                  >
                    <span>View All Alerts →</span>
                  </button>
                </div>
              </div>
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
