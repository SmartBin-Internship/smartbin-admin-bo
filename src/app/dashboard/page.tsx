"use client";

import { useEffect, useState, useMemo, useRef } from "react";
import {
  Activity,
  ArrowRight,
  Bell,
  CheckCircle2,
  Clock3,
  Database,
  MapPin,
  Plus,
  Radio,
  Router,
  Server,
  ShieldCheck,
  Timer,
  TriangleAlert,
  Users,
  Warehouse,
  Wifi,
  WifiOff,
  Zap,
} from "lucide-react";

import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AUTH_TOKEN_STORAGE_KEY,
  getStoredUser,
  isSubAdminRole,
} from "../../services/auth.service";
import {
  fetchDashboardStats,
  fetchMapBins,
  fetchDashboardAlerts,
  fetchDashboardActivities,
  fetchDashboardAnalytics,
  DashboardStats,
  MapBin,
  DashboardAlert,
  DashboardActivity,
  DashboardAnalytics,
} from "../../services/dashboard.service";
import {
  fetchGatewaysApi,
  GatewayRecord,
} from "../../services/gateway.service";
import {
  websocketService,
  BinUpdatedPayload,
} from "../../services/websocket.service";
import { deriveMapBinStatus } from "../../features/bins/binUtils";
import AdminAnalyticsCharts from "../../components/dashboard/AdminAnalyticsCharts";
import GlobalFilterControls, {
  DateRangeOption,
} from "../../components/dashboard/GlobalFilterControls";
import QuickExportTools from "../../components/dashboard/QuickExportTools";

const SmartBinMap = dynamic(() => import("../../components/map/SmartBinMap"), {
  ssr: false,
});

const services = [
  {
    name: "Backend API",
    description: "v1.0.0 (NestJS)",
    latency: "Operational",
    icon: Server,
  },
  {
    name: "PostgreSQL Database",
    description: "5-Core Tables Schema",
    latency: "Connected",
    icon: Database,
  },
  {
    name: "Bin Telemetry Network",
    description: "Phnom Penh Grid",
    latency: "5 Bins Live",
    icon: Radio,
  },
  {
    name: "Dashboard Service",
    description: "Real-time Telemetry API",
    latency: "Active",
    icon: Wifi,
  },
];

const allQuickActions = [
  {
    title: "Create Owner",
    description: "Register a new platform owner",
    icon: Users,
    link: "/users",
  },
  {
    title: "Register SmartBin",
    description: "Connect a new IoT device",
    icon: Warehouse,
    link: "/bins",
  },
  {
    title: "View Active Alerts",
    description: "Inspect warnings and critical alerts",
    icon: Bell,
    link: "/alerts",
  },
];

const alertStyles = {
  warning:
    "bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-300",
  critical: "bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-300",
};

/**
 * Checks if a date string/timestamp falls within the selected date range filter
 */
function isWithinDateRange(
  timestamp: string | Date | null | undefined,
  dateRange: DateRangeOption,
): boolean {
  if (!timestamp) return true;
  const date = new Date(timestamp);
  if (isNaN(date.getTime())) return true;

  const now = new Date();

  if (dateRange === "today") {
    const startOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    );
    return date >= startOfToday;
  }
  if (dateRange === "7d") {
    const sevenDaysAgo = new Date(now);
    sevenDaysAgo.setDate(now.getDate() - 7);
    return date >= sevenDaysAgo;
  }
  if (dateRange === "30d") {
    const thirtyDaysAgo = new Date(now);
    thirtyDaysAgo.setDate(now.getDate() - 30);
    return date >= thirtyDaysAgo;
  }
  return true;
}

export default function DashboardPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const targetBinId =
    searchParams.get("binId") || searchParams.get("locateBin");
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [statsError, setStatsError] = useState(false);
  const [bins, setBins] = useState<MapBin[]>([]);
  const [binsError, setBinsError] = useState(false);
  const [alerts, setAlerts] = useState<DashboardAlert[]>([]);
  const [alertsError, setAlertsError] = useState(false);
  const [activities, setActivities] = useState<DashboardActivity[]>([]);
  const [analytics, setAnalytics] = useState<DashboardAnalytics | null>(null);
  const [loading, setLoading] = useState(true);

  // Pending WebSocket events buffered while ANY API load is in-flight.
  // Keyed by binId so only the latest event per bin is retained.
  const pendingSocketEvents = useRef<Map<string, BinUpdatedPayload>>(new Map());
  // False while a fetch is in-flight; true only after the HTTP snapshot has settled.
  // Reset to false at the start of every fetch (not only the first) so that
  // events arriving during a filter change / manual refresh are buffered and
  // merged into the new snapshot rather than being applied then overwritten.
  const binsLoadedRef = useRef(false);

  const [currentUser] = useState(() => getStoredUser());
  const isSubAdmin = isSubAdminRole(currentUser?.role);
  const userDistrict = isSubAdmin ? currentUser?.district?.trim() || "" : "";

  const quickActions = useMemo(() => {
    if (isSubAdmin) {
      return allQuickActions.filter((a) => a.link !== "/users");
    }
    return allQuickActions;
  }, [isSubAdmin]);

  // Global Filter States
  const [dateRange, setDateRange] = useState<DateRangeOption>("7d");
  const [selectedDistrict, setSelectedDistrict] = useState<string>(
    userDistrict || "all",
  );
  const [selectedGateway, setSelectedGateway] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [gateways, setGateways] = useState<GatewayRecord[]>([]);

  // Sub-Admin is strictly scoped to their assigned district jurisdiction
  const effectiveDistrict =
    userDistrict || (selectedDistrict !== "all" ? selectedDistrict : undefined);

  useEffect(() => {
    const token =
      typeof window !== "undefined"
        ? localStorage.getItem(AUTH_TOKEN_STORAGE_KEY) ||
          sessionStorage.getItem(AUTH_TOKEN_STORAGE_KEY)
        : null;

    if (!token) {
      router.replace("/login");
      return;
    }

    async function loadData() {
      // Re-arm the buffer gate so WS events arriving during this fetch are
      // queued rather than applied directly to the (about-to-be-replaced) state.
      binsLoadedRef.current = false;

      try {
        setLoading(true);
        setStatsError(false);
        setBinsError(false);
        setAlertsError(false);

        const [
          statsRes,
          mapRes,
          alertsRes,
          activitiesRes,
          analyticsRes,
          gatewaysRes,
        ] = await Promise.allSettled([
          fetchDashboardStats(effectiveDistrict),
          fetchMapBins(effectiveDistrict),
          fetchDashboardAlerts(effectiveDistrict),
          fetchDashboardActivities(effectiveDistrict),
          fetchDashboardAnalytics(dateRange, effectiveDistrict),
          fetchGatewaysApi(
            effectiveDistrict ? { district: effectiveDistrict } : undefined,
          ),
        ]);

        if (statsRes.status === "fulfilled") {
          setStats(statsRes.value);
        } else {
          setStatsError(true);
        }

        if (mapRes.status === "fulfilled") {
          // Merge queued socket events into the API snapshot using recordedAt so
          // newer telemetry always wins over a stale HTTP response.
          const queued = pendingSocketEvents.current;
          const merged = mapRes.value.map((bin) => {
            const evt = queued.get(bin.id);
            if (!evt) return bin;
            const evtTime = evt.recordedAt
              ? new Date(evt.recordedAt).getTime()
              : Infinity;
            const binTime = bin.recordedAt
              ? new Date(bin.recordedAt).getTime()
              : 0;
            if (evtTime >= binTime) {
              return {
                ...bin,
                fillLevelPct:
                  typeof evt.fillLevelPct === "number"
                    ? evt.fillLevelPct
                    : bin.fillLevelPct,
                batteryPct:
                  evt.batteryPct !== undefined && evt.batteryPct !== null
                    ? evt.batteryPct
                    : bin.batteryPct,
                status: evt.status as MapBin["status"],
                recordedAt: evt.recordedAt || bin.recordedAt,
              };
            }
            return bin;
          });
          queued.clear();
          binsLoadedRef.current = true;
          setBins(merged);
        } else {
          setBinsError(true);
        }

        if (alertsRes.status === "fulfilled") {
          setAlerts(alertsRes.value);
        } else {
          setAlertsError(true);
        }

        if (activitiesRes.status === "fulfilled") {
          setActivities(activitiesRes.value);
        }

        if (analyticsRes.status === "fulfilled") {
          setAnalytics(analyticsRes.value);
        }

        if (gatewaysRes.status === "fulfilled") {
          setGateways(gatewaysRes.value);
        }
      } catch (err) {
        console.error("Error loading dashboard data:", err);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [router, dateRange, effectiveDistrict]);

  // Real-time WebSocket synchronization for bin status & telemetry on Dashboard.
  // binsLoadedRef.current is false while ANY fetch is in-flight (including
  // reloads triggered by date-range / district changes).  Events that arrive
  // during an in-flight request are queued by binId; the fetch callback merges
  // them into the HTTP snapshot using newer-wins (recordedAt) logic before
  // committing state, so fresher telemetry is never overwritten by a stale
  // HTTP response.
  useEffect(() => {
    const unsubscribe = websocketService.on(
      "bin:updated",
      (payload: BinUpdatedPayload) => {
        if (!payload?.binId) return;

        // Buffer events while a fetch is in-flight (initial load OR any reload).
        if (!binsLoadedRef.current) {
          pendingSocketEvents.current.set(payload.binId, payload);
          return;
        }

        setBins((prev) => {
          const existing = prev.find((b) => b.id === payload.binId);
          if (!existing) return prev;

          // Newer-wins: ignore stale events that pre-date the current record.
          const evtTime = payload.recordedAt
            ? new Date(payload.recordedAt).getTime()
            : Infinity;
          const curTime = existing.recordedAt
            ? new Date(existing.recordedAt).getTime()
            : 0;
          if (evtTime < curTime) return prev;

          return prev.map((b) => {
            if (b.id !== payload.binId) return b;
            return {
              ...b,
              fillLevelPct:
                typeof payload.fillLevelPct === "number"
                  ? payload.fillLevelPct
                  : b.fillLevelPct,
              batteryPct:
                payload.batteryPct !== undefined && payload.batteryPct !== null
                  ? payload.batteryPct
                  : b.batteryPct,
              status: payload.status as MapBin["status"],
              recordedAt: payload.recordedAt || new Date().toISOString(),
            };
          });
        });
      },
    );

    return () => {
      unsubscribe();
    };
  }, []);

  // Automatic periodic ticker to re-evaluate staleness transitions (15m warning, 30m offline)
  useEffect(() => {
    const timer = setInterval(() => {
      setBins((prev) => {
        if (prev.length === 0) return prev;
        return [...prev];
      });
    }, 15000);

    return () => clearInterval(timer);
  }, []);

  // Filter bins according to selected district, gateway & search query.
  // Physical hardware assets remain visible on the status map according to their live status.
  const filteredBins = useMemo(() => {
    return bins.filter((b) => {
      // District filter
      const activeDist =
        userDistrict || (selectedDistrict !== "all" ? selectedDistrict : "");
      if (activeDist) {
        const target = activeDist.toLowerCase().trim();
        const binDist = (b.district || "").toLowerCase().trim();
        const binLoc = (b.locationName || "").toLowerCase().trim();
        const gw = b.gatewayId
          ? gateways.find((g) => g.id === b.gatewayId)
          : null;
        const gwDist = (gw?.district || "").toLowerCase().trim();
        const gwLoc = (gw?.locationName || "").toLowerCase().trim();
        const gwName = (gw?.name || "").toLowerCase().trim();

        const match =
          binDist === target ||
          binDist.includes(target) ||
          binLoc.includes(target) ||
          gwDist === target ||
          gwDist.includes(target) ||
          gwLoc.includes(target) ||
          gwName.includes(target);

        if (!match) return false;
      }

      // Gateway filter
      if (selectedGateway !== "all") {
        if (b.gatewayId !== selectedGateway) return false;
      }

      // Search query filter
      if (searchQuery.trim() !== "") {
        const q = searchQuery.toLowerCase().trim();
        const matchName = (b.name || "").toLowerCase().includes(q);
        const matchLoc = (b.locationName || "").toLowerCase().includes(q);
        const matchEui = (b.deviceEui || "").toLowerCase().includes(q);
        const matchGw = (b.gatewayName || "").toLowerCase().includes(q);
        if (!matchName && !matchLoc && !matchEui && !matchGw) return false;
      }
      return true;
    });
  }, [
    bins,
    gateways,
    userDistrict,
    selectedDistrict,
    selectedGateway,
    searchQuery,
  ]);

  // Filter alerts according to date range, district, gateway & search query
  const filteredAlerts = useMemo(() => {
    return alerts.filter((a) => {
      // Date range filter
      if (!isWithinDateRange(a.triggeredAt, dateRange)) return false;

      // District filter
      const activeDist =
        userDistrict || (selectedDistrict !== "all" ? selectedDistrict : "");
      if (activeDist) {
        const target = activeDist.toLowerCase().trim();
        const alertDist = (a.district || "").toLowerCase().trim();
        const alertLoc = (a.locationName || "").toLowerCase().trim();
        const gw = a.gatewayId
          ? gateways.find((g) => g.id === a.gatewayId)
          : null;
        const gwDist = (gw?.district || "").toLowerCase().trim();

        const match =
          alertDist === target ||
          alertDist.includes(target) ||
          alertLoc.includes(target) ||
          gwDist === target ||
          gwDist.includes(target);

        if (!match) return false;
      }

      // Gateway filter
      if (selectedGateway !== "all") {
        if (a.gatewayId !== selectedGateway) return false;
      }

      if (searchQuery.trim() !== "") {
        const q = searchQuery.toLowerCase().trim();
        const matchBin = (a.binName || "").toLowerCase().includes(q);
        const matchLoc = (a.locationName || "").toLowerCase().includes(q);
        const matchMsg = (a.message || "").toLowerCase().includes(q);
        if (!matchBin && !matchLoc && !matchMsg) return false;
      }
      return true;
    });
  }, [
    alerts,
    gateways,
    dateRange,
    userDistrict,
    selectedDistrict,
    selectedGateway,
    searchQuery,
  ]);

  // Compute dynamic stats based on filters & live bin telemetry
  const effectiveStats = useMemo(() => {
    if (!stats && bins.length === 0) return null;

    const total = filteredBins.length;
    const offline = filteredBins.filter(
      (b) => deriveMapBinStatus(b) === "offline",
    ).length;
    const warning = filteredBins.filter(
      (b) => deriveMapBinStatus(b) === "warning",
    ).length;
    const full = filteredBins.filter(
      (b) => deriveMapBinStatus(b) === "full",
    ).length;
    const available = filteredBins.filter(
      (b) => deriveMapBinStatus(b) === "available",
    ).length;
    const online = total - offline;

    const baseStats: DashboardStats = stats ?? {
      totalBins: total,
      onlineCount: online,
      offlineCount: offline,
      availableCount: available,
      warningCount: warning,
      fullCount: full,
      activeOwners: 0,
      activeAlerts: filteredAlerts.length,
      systemUptime: "N/A",
      onlinePercentage:
        total > 0 ? `${((online / total) * 100).toFixed(1)}%` : "N/A",
    };

    return {
      ...baseStats,
      totalBins: total,
      onlineCount: online,
      offlineCount: offline,
      availableCount: available,
      warningCount: warning,
      fullCount: full,
      activeAlerts: filteredAlerts.length,
      onlinePercentage:
        total > 0 ? `${((online / total) * 100).toFixed(1)}%` : "N/A",
    };
  }, [stats, bins.length, filteredBins, filteredAlerts]);

  const mapBinsForComponent = useMemo(() => {
    return filteredBins
      .filter(
        (b) =>
          b.latitude !== null &&
          b.latitude !== undefined &&
          b.longitude !== null &&
          b.longitude !== undefined &&
          !isNaN(Number(b.latitude)) &&
          !isNaN(Number(b.longitude)),
      )
      .map((b) => ({
        id: b.id,
        latitude: Number(b.latitude),
        longitude: Number(b.longitude),
        status: deriveMapBinStatus(b),
        name: b.name,
        locationName: b.locationName,
        batteryPct: b.batteryPct,
        recordedAt: b.recordedAt,
      }));
  }, [filteredBins]);

  const unmappedBins = useMemo(() => {
    return filteredBins.filter(
      (b) =>
        b.latitude === null ||
        b.latitude === undefined ||
        isNaN(Number(b.latitude)) ||
        b.longitude === null ||
        b.longitude === undefined ||
        isNaN(Number(b.longitude)),
    );
  }, [filteredBins]);

  // Smooth scroll to map if targeted via deep link ?binId=...
  useEffect(() => {
    if (targetBinId && !loading) {
      const mapElem = document.getElementById("smartbin-map-section");
      if (mapElem) {
        mapElem.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }
  }, [targetBinId, loading]);

  return (
    <div className="space-y-6 bg-zinc-50 p-4 dark:bg-zinc-950 sm:p-6 overflow-y-auto">
      {/* HEADER SECTION WITH QUICK EXPORT TOOLS & KPI CARDS */}
      <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold uppercase tracking-wider">
              IoT Operations Center
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-white sm:text-4xl">
              SmartBin Network Overview
            </h1>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-500 dark:text-zinc-400">
              Monitor your SmartBins, active telemetry, owners, and platform
              services from one centralized dashboard.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Quick Export Tools Component */}
            <QuickExportTools
              bins={filteredBins}
              stats={effectiveStats}
              alerts={filteredAlerts}
              dateRange={dateRange}
              selectedDistrict={selectedDistrict}
              selectedGateway={selectedGateway}
              gatewayName={
                selectedGateway !== "all"
                  ? gateways.find((g) => g.id === selectedGateway)?.name
                  : undefined
              }
            />

            <a
              href="/bins"
              className="flex h-11 items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 text-sm font-semibold text-white transition hover:bg-sky-700 shadow-sm"
            >
              <Plus className="h-4 w-4" />
              Add Device
            </a>
          </div>
        </div>

        {/* JURISDICTION BANNER FOR SUB-ADMIN */}
        {isSubAdmin && userDistrict && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs font-semibold text-sky-800 dark:border-sky-900/40 dark:bg-sky-950/30 dark:text-sky-300">
            <MapPin className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
            <span>
              District Jurisdiction: <strong>{userDistrict}</strong> — Fleet
              telemetry, map sensors, and activity logs are strictly scoped to
              your assigned district.
            </span>
          </div>
        )}

        {/* GLOBAL FILTER CONTROLS BAR */}
        <div className="mt-6">
          <GlobalFilterControls
            dateRange={dateRange}
            onDateRangeChange={setDateRange}
            selectedDistrict={userDistrict || selectedDistrict}
            onDistrictChange={isSubAdmin ? () => {} : setSelectedDistrict}
            selectedGateway={selectedGateway}
            onGatewayChange={setSelectedGateway}
            searchQuery={searchQuery}
            onSearchQueryChange={setSearchQuery}
            bins={bins}
            gateways={gateways}
            isDistrictLocked={isSubAdmin && !!userDistrict}
          />
        </div>

        {/* KPI CARDS */}
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {/* Card 1: TOTAL SUB-ADMINS */}
          <article className="rounded-2xl border border-zinc-200 bg-white p-5 transition hover:border-sky-200 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-950 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                TOTAL SUB-ADMINS
              </p>
              <div className="rounded-xl bg-violet-50/80 p-2 text-violet-600 dark:bg-violet-950/40 dark:text-violet-400">
                <ShieldCheck className="h-5 w-5" />
              </div>
            </div>

            <div className="my-3">
              <p className="text-4xl font-light tracking-tight text-zinc-900 dark:text-white sm:text-5xl">
                {loading ? (
                  "..."
                ) : statsError ? (
                  <span className="text-2xl font-normal text-rose-500">
                    Unavailable
                  </span>
                ) : effectiveStats ? (
                  (
                    effectiveStats.totalSubAdmins ??
                    effectiveStats.activeSubAdmins ??
                    0
                  ).toLocaleString()
                ) : (
                  "0"
                )}
              </p>
            </div>

            <div className="flex items-center text-xs">
              {statsError ? (
                <span className="text-rose-500 font-medium">Unavailable</span>
              ) : (
                <>
                  <span className="h-2 w-2 rounded-full bg-violet-600 mr-1.5 inline-block" />
                  <span className="text-zinc-800 dark:text-zinc-200 font-medium mr-3">
                    {effectiveStats?.activeSubAdmins ?? 0} Active
                  </span>
                  <span className="text-zinc-400 dark:text-zinc-400 font-normal">
                    District Staff
                  </span>
                </>
              )}
            </div>
          </article>

          {/* Card 2: TOTAL OWNERS */}
          <article className="rounded-2xl border border-zinc-200 bg-white p-5 transition hover:border-sky-200 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-950 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                TOTAL OWNERS
              </p>
              <div className="rounded-xl bg-indigo-50/80 p-2 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-400">
                <Users className="h-5 w-5" />
              </div>
            </div>

            <div className="my-3">
              <p className="text-4xl font-light tracking-tight text-zinc-900 dark:text-white sm:text-5xl">
                {loading ? (
                  "..."
                ) : statsError ? (
                  <span className="text-2xl font-normal text-rose-500">
                    Unavailable
                  </span>
                ) : effectiveStats ? (
                  effectiveStats.activeOwners.toLocaleString()
                ) : (
                  "0"
                )}
              </p>
            </div>
          </article>

          {/* Card 2: ACTIVE SMARTBINS */}
          <article className="rounded-2xl border border-zinc-200 bg-white p-5 transition hover:border-sky-200 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-950 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                ACTIVE SMARTBINS
              </p>
              <div className="rounded-xl bg-sky-50 p-2 text-sky-600 dark:bg-sky-950/40 dark:text-sky-400">
                <Wifi className="h-5 w-5" />
              </div>
            </div>

            <div className="my-3">
              <p className="text-4xl font-light tracking-tight text-zinc-900 dark:text-white sm:text-5xl">
                {loading ? (
                  "..."
                ) : statsError ? (
                  <span className="text-2xl font-normal text-rose-500">
                    Unavailable
                  </span>
                ) : effectiveStats ? (
                  effectiveStats.totalBins >= 1000 ? (
                    `${(effectiveStats.totalBins / 1000).toFixed(1)}k`
                  ) : (
                    effectiveStats.totalBins.toString()
                  )
                ) : (
                  "0"
                )}
              </p>
            </div>

            <div className="flex items-center text-xs">
              {statsError ? (
                <span className="text-rose-500 font-medium">
                  Telemetry Offline
                </span>
              ) : (
                <>
                  <span className="h-2 w-2 rounded-full bg-blue-600 mr-1.5 inline-block" />
                  <span className="text-zinc-800 dark:text-zinc-200 font-medium mr-3">
                    {effectiveStats
                      ? effectiveStats.onlineCount >= 1000
                        ? `${(effectiveStats.onlineCount / 1000).toFixed(1)}k`
                        : effectiveStats.onlineCount.toString()
                      : "0"}{" "}
                    Online
                  </span>
                  <span className="text-zinc-400 dark:text-zinc-400 font-normal">
                    {effectiveStats
                      ? effectiveStats.offlineCount >= 1000
                        ? `${(effectiveStats.offlineCount / 1000).toFixed(1)}k`
                        : effectiveStats.offlineCount.toString()
                      : "0"}{" "}
                    Offline
                  </span>
                </>
              )}
            </div>
          </article>

          {/* Card 3: GLOBAL GATEWAYS */}
          <article className="rounded-2xl border border-zinc-200 bg-white p-5 transition hover:border-sky-200 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-950 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                GLOBAL GATEWAYS
              </p>
              <div className="rounded-xl bg-amber-50/80 p-2 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400">
                <Router className="h-5 w-5" />
              </div>
            </div>

            <div className="my-3">
              <p className="text-4xl font-light tracking-tight text-zinc-900 dark:text-white sm:text-5xl">
                {loading ? (
                  "..."
                ) : statsError ? (
                  <span className="text-2xl font-normal text-rose-500">
                    Unavailable
                  </span>
                ) : effectiveStats &&
                  effectiveStats.totalGateways !== null &&
                  effectiveStats.totalGateways !== undefined ? (
                  effectiveStats.totalGateways
                ) : (
                  <span className="text-2xl font-normal text-amber-500">
                    Unavailable
                  </span>
                )}
              </p>
            </div>

            <div className="text-xs font-normal tracking-wide uppercase text-zinc-500 dark:text-zinc-400">
              {statsError
                ? "SIGNAL AVG: N/A"
                : effectiveStats?.signalAvg
                  ? effectiveStats.signalAvg === "N/A"
                    ? "SIGNAL AVG: N/A"
                    : `${effectiveStats.signalAvg} SIGNAL AVG`
                  : "SIGNAL AVG: N/A"}
            </div>
          </article>

          {/* Card 4: UPTIME */}
          <article className="rounded-2xl border border-zinc-200 bg-white p-5 transition hover:border-sky-200 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-950 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                UPTIME
              </p>
              <div className="rounded-xl bg-zinc-800 p-2 text-white dark:bg-zinc-700 dark:text-zinc-100">
                <Timer className="h-5 w-5" />
              </div>
            </div>

            <div className="my-3">
              <p className="text-4xl font-light tracking-tight text-zinc-900 dark:text-white sm:text-5xl">
                {loading ? (
                  "..."
                ) : statsError ? (
                  <span className="text-2xl font-normal text-rose-500">
                    Unavailable
                  </span>
                ) : (
                  (effectiveStats?.systemUptime ?? "N/A")
                )}
              </p>
            </div>

            <div className="flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-400 font-medium">
              <CheckCircle2 className="h-3.5 w-3.5 text-sky-500" />
              <span>
                Stability:{" "}
                {statsError
                  ? "Offline"
                  : effectiveStats && effectiveStats.totalBins > 0
                    ? "Normal"
                    : "N/A"}
              </span>
            </div>
          </article>
        </div>
      </section>

      {/* ADMIN ANALYTICS & TELEMETRY CHARTS */}
      <AdminAnalyticsCharts
        analytics={analytics}
        loading={loading}
        dateRange={dateRange}
      />

      {/* MAIN CONTENT */}
      <div className="grid gap-6 xl:grid-cols-[1.5fr_0.8fr]">
        <div className="space-y-6">
          {/* SYSTEM HEALTH */}
          <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-zinc-900 dark:text-white">
                  System Health
                </h2>

                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                  Live status of core services
                </p>
              </div>

              {statsError || binsError ? (
                <span className="flex items-center gap-2 rounded-full bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:bg-rose-950/30 dark:text-rose-300">
                  <span className="h-2 w-2 rounded-full bg-rose-500 animate-pulse" />
                  Service Degraded / API Outage
                </span>
              ) : (
                <span className="flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                  All Systems Operational
                </span>
              )}
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {services.map((service) => {
                const Icon = service.icon;
                const isDashboardService = service.name === "Dashboard Service";
                const isServiceHealthy = !isDashboardService || !statsError;

                return (
                  <div
                    key={service.name}
                    className="rounded-2xl border border-zinc-200 p-4 dark:border-zinc-800"
                  >
                    <div className="flex items-center justify-between">
                      <div className="rounded-xl bg-sky-50 p-2.5 text-sky-600 dark:bg-sky-950/30 dark:text-sky-400">
                        <Icon className="h-5 w-5" />
                      </div>

                      {isServiceHealthy ? (
                        <span className="flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Healthy
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-xs font-semibold text-rose-600 dark:text-rose-400">
                          <TriangleAlert className="h-3.5 w-3.5" />
                          Degraded
                        </span>
                      )}
                    </div>

                    <p className="mt-4 text-sm font-semibold text-zinc-900 dark:text-white">
                      {service.name}
                    </p>

                    <div className="mt-1 flex items-center justify-between">
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        {service.description}
                      </p>

                      <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                        {isServiceHealthy ? service.latency : "Unreachable"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* NETWORK MAP (CAPACITY & CONNECTIVITY SCOPE) */}
          <section
            id="smartbin-map-section"
            className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 scroll-mt-6"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-bold text-zinc-900 dark:text-white">
                  Phnom Penh SmartBin Status Map
                </h2>
                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                  Real-time technical and operational status monitoring across
                  network grid
                  {(selectedDistrict !== "all" ||
                    selectedGateway !== "all") && (
                    <span>
                      {" • Filtered by "}
                      {selectedDistrict !== "all" && selectedDistrict}
                      {selectedDistrict !== "all" &&
                        selectedGateway !== "all" &&
                        " / "}
                      {selectedGateway !== "all" &&
                        (gateways.find((g) => g.id === selectedGateway)?.name ||
                          "Gateway")}
                    </span>
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                  Active / Online
                </span>

                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                  Warning / Inactive
                </span>

                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                  Offline / No Signal
                </span>

                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-purple-500" />
                  Unprovisioned / Pending
                </span>

                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-orange-500" />
                  Maintenance / Disabled
                </span>
              </div>
            </div>

            {/* Unmapped Bins Notice */}
            {unmappedBins.length > 0 && (
              <div className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
                <div className="flex items-start sm:items-center gap-2.5">
                  <MapPin className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5 sm:mt-0" />
                  <span>
                    <strong>{unmappedBins.length} bin(s)</strong> have no GPS
                    coordinates mapped yet (
                    {unmappedBins
                      .slice(0, 3)
                      .map((b) => b.name)
                      .join(", ")}
                    {unmappedBins.length > 3 ? "..." : ""}).
                  </span>
                </div>
                <a
                  href="/bins"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 hover:underline shrink-0"
                >
                  <span>Pin in SmartBin Management</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </a>
              </div>
            )}

            {binsError ? (
              <div className="mt-6 flex h-44 sm:h-52 md:h-60 lg:h-64 items-center justify-center rounded-2xl border border-rose-200 bg-rose-50/50 text-center text-xs text-rose-600 dark:border-rose-900/40 dark:bg-rose-950/20 dark:text-rose-400">
                <p className="font-medium">
                  Failed to load SmartBin map location data from telemetry
                  server.
                </p>
              </div>
            ) : (
              <div className="relative mt-6 overflow-hidden rounded-2xl border border-zinc-200 bg-gradient-to-br from-sky-50 via-white to-emerald-50 dark:border-zinc-800 dark:from-zinc-950 dark:via-zinc-900 dark:to-slate-900">
                <SmartBinMap
                  bins={mapBinsForComponent}
                  center={[11.5564, 104.9282]}
                  zoom={13}
                  highlightedBinId={targetBinId}
                  unmappedCount={unmappedBins.length}
                />
              </div>
            )}
          </section>
        </div>

        {/* RIGHT SIDEBAR */}
        <div className="space-y-6">
          {/* QUICK ACTIONS */}
          <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-zinc-900 dark:text-white">
                  Quick Actions
                </h2>

                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                  Common administration tasks
                </p>
              </div>

              <Zap className="h-5 w-5 text-amber-500" />
            </div>

            <div className="mt-5 space-y-3">
              {quickActions.map((action) => {
                const Icon = action.icon;

                return (
                  <a
                    key={action.title}
                    href={action.link}
                    className="group flex w-full items-center gap-3 rounded-2xl border border-zinc-200 p-4 text-left transition hover:border-sky-300 hover:bg-sky-50 dark:border-zinc-800 dark:hover:border-sky-800 dark:hover:bg-sky-950/20"
                  >
                    <div className="rounded-xl bg-sky-50 p-3 text-sky-600 dark:bg-sky-950/30 dark:text-sky-400">
                      <Icon className="h-5 w-5" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-zinc-900 dark:text-white">
                        {action.title}
                      </p>

                      <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                        {action.description}
                      </p>
                    </div>

                    <ArrowRight className="h-4 w-4 text-zinc-400 transition group-hover:translate-x-1 group-hover:text-sky-500" />
                  </a>
                );
              })}
            </div>
          </section>

          {/* ACTIVE ALERTS */}
          <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-zinc-900 dark:text-white">
                  Active Alerts
                </h2>

                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                  Requires attention{" "}
                  {filteredAlerts.length > 0 && `(${filteredAlerts.length})`}
                </p>
              </div>

              <Bell className="h-5 w-5 text-amber-500" />
            </div>

            <div className="mt-5 space-y-3">
              {alertsError ? (
                <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4 text-center dark:border-rose-900/50 dark:bg-rose-950/20">
                  <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                    Failed to load active alerts
                  </p>
                  <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                    Alert status is currently unknown due to a server error.
                  </p>
                </div>
              ) : filteredAlerts.length > 0 ? (
                filteredAlerts.map((alert) => (
                  <div
                    key={alert.id}
                    className="rounded-2xl border border-zinc-200 p-4 dark:border-zinc-800"
                  >
                    <div className="flex gap-3">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          alert.type.includes("full") ||
                          alert.type.includes("offline")
                            ? alertStyles.critical
                            : alertStyles.warning
                        }`}
                      >
                        {alert.type.includes("offline") ? (
                          <WifiOff className="h-4 w-4" />
                        ) : (
                          <TriangleAlert className="h-4 w-4" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold text-zinc-900 dark:text-white">
                            {alert.binName}
                          </p>

                          <span className="whitespace-nowrap text-[10px] text-zinc-400">
                            {new Date(alert.triggeredAt).toLocaleTimeString(
                              [],
                              {
                                hour: "2-digit",
                                minute: "2-digit",
                              },
                            )}
                          </span>
                        </div>

                        <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                          {alert.message}
                        </p>

                        <div className="mt-2 flex items-center gap-1 text-[11px] text-zinc-400">
                          <MapPin className="h-3 w-3" />
                          {alert.locationName}
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-xs text-zinc-400 py-4 text-center">
                  No active alerts matching filter criteria
                </p>
              )}
            </div>
          </section>

          {/* RECENT ACTIVITY */}
          <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-zinc-900 dark:text-white">
                  Recent Activity
                </h2>

                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                  Latest system events
                </p>
              </div>

              <Clock3 className="h-5 w-5 text-zinc-400" />
            </div>

            <div className="mt-5 space-y-5">
              {activities.length > 0 ? (
                activities.map((activity) => (
                  <div key={activity.id} className="flex gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sky-50 text-sky-600 dark:bg-sky-950/30 dark:text-sky-400">
                      <Activity className="h-4 w-4" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium text-zinc-900 dark:text-white">
                          {activity.title}
                        </p>

                        <span className="whitespace-nowrap text-[10px] text-zinc-400">
                          {new Date(activity.time).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>

                      <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                        {activity.description}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-xs text-zinc-400 py-4 text-center">
                  No recent activities
                </p>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
