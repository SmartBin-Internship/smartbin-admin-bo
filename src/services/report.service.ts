import { authenticatedFetch, getApiUrl } from "./api";

export interface ReportKpis {
  wasteCollected: string;
  wasteTrend: string;
  collectionsDone: number;
  collectionsTrend: string;
  overflowPrevented: number;
  overflowTrend: string;
  avgPickupTime: string;
  pickupTrend: string;
}

export interface WeeklyTrendItem {
  day: string;
  date: string;
  fillLevel: number;
  val: number;
  pickups: number;
}

export interface DistrictStat {
  district: string;
  totalBins: number;
  avgFillLevel: number;
  status: "Critical" | "Warning" | "Optimal";
  topWasteType: string;
  totalPickups: number;
}

export interface PlatformStats {
  period: {
    range: string;
    startDate: string;
    endDate: string;
  };
  smartBins: {
    total: number;
    available: number;
    warning: number;
    full: number;
    offline: number;
    maintenance: number;
    avgFillLevelPct: number;
  };
  gateways: {
    total: number;
    online: number;
    offline: number;
    onlineRatePct: number;
  };
  users: {
    totalOwners: number;
    activeOwners: number;
    totalCollectors: number;
    activeCollectors: number;
  };
  wasteAndOperations: {
    totalWasteKg: number;
    totalWasteTons: number;
    wasteTrendPct: number;
    collectionTrips: number;
    tripsTrendPct: number;
    overflowsPrevented: number;
    overflowsTrendPct: number;
    avgResponseTimeMins: number;
    responseDiffMins: number;
  };
  alerts: {
    total: number;
    resolved: number;
    active: number;
    critical: number;
    resolutionRatePct: number;
  };
}

export interface TopUtilizedBin {
  id: string;
  name: string;
  deviceEui: string;
  location: string;
  currentFillPct: number;
  batteryPct: number;
  status: string;
  pickupsCount: number;
  totalKgCollected: number;
}

export interface GatewayUsageItem {
  id: string;
  eui: string;
  name: string;
  location: string;
  isOnline: boolean;
  lastSeenAt: string | null;
  connectedBinsCount: number;
  activeBinsCount: number;
}

export interface DeviceUsage {
  smartBins: {
    total: number;
    fillLevelDistribution: {
      low_0_25: number;
      moderate_26_50: number;
      elevated_51_75: number;
      critical_76_100: number;
    };
    batteryHealthDistribution: {
      high_above_80: number;
      medium_20_to_80: number;
      low_below_20: number;
    };
    statusDistribution: {
      available: number;
      warning: number;
      full: number;
      offline: number;
      maintenance: number;
    };
    topUtilizedBins: TopUtilizedBin[];
  };
  gateways: {
    total: number;
    online: number;
    offline: number;
    onlineRatePct: number;
    avgBinsPerGateway: number;
    maxBinsConnected: number;
    gatewayList: GatewayUsageItem[];
  };
  telemetry: {
    totalReadings: number;
    avgRssi: number;
    avgSnr: number;
  };
}

export interface OwnerItem {
  ownerId: string;
  name: string;
  email: string;
  phone: string;
  location: string;
  isActive: boolean;
  registeredAt: string;
  totalBins: number;
  onlineBins: number;
  offlineBins: number;
  alertingBins: number;
  avgFillLevelPct: number;
  totalPickups: number;
  totalWasteKg: number;
  totalWasteTons: number;
  activeAlertsCount: number;
  lastCollectionAt: string | null;
}

export interface OwnerAnalytics {
  summary: {
    totalOwners: number;
    activeOwners: number;
    inactiveOwners: number;
    totalBinsManaged: number;
    avgBinsPerOwner: number;
    totalWasteCollectedKg: number;
    totalWasteCollectedTons: number;
    avgWastePerOwnerTons: number;
  };
  owners: OwnerItem[];
}

export interface SeverityResolution {
  total: number;
  resolved: number;
}

export interface PlatformPerformance {
  overflowPrevention: {
    overflowsPrevented: number;
    overflowsTrendPct: number;
    efficiencyRatePct: number;
  };
  responseTime: {
    avgResponseTimeMins: number;
    prevResponseTimeMins: number;
    diffMins: number;
    status: string;
  };
  alertResolution: {
    totalAlerts: number;
    resolvedAlerts: number;
    resolutionRatePct: number;
    bySeverity: {
      critical: SeverityResolution;
      high: SeverityResolution;
      medium: SeverityResolution;
      low: SeverityResolution;
    };
  };
  collectionEfficiency: {
    totalCollections: number;
    avgFillBeforePct: number;
    optimalPickups: number;
    standardPickups: number;
    prematurePickups: number;
    efficiencyRatePct: number;
  };
  telemetryQuality: {
    totalPackets: number;
    avgRssi: number;
    avgSnr: number;
    signalQuality: "Excellent" | "Good" | "Weak";
  };
}

export interface AnalyticsFilterParams {
  range?: string;
  startDate?: string;
  endDate?: string;
  district?: string;
  ownerId?: string;
  gatewayId?: string;
}

function buildQueryString(params: AnalyticsFilterParams): string {
  const query = new URLSearchParams();
  if (params.range) query.set("range", params.range);
  if (params.startDate) query.set("startDate", params.startDate);
  if (params.endDate) query.set("endDate", params.endDate);
  if (params.district && params.district !== "all") {
    query.set("district", params.district);
  }
  if (params.ownerId) query.set("ownerId", params.ownerId);
  if (params.gatewayId) query.set("gatewayId", params.gatewayId);

  const qs = query.toString();
  return qs ? `?${qs}` : "";
}

/**
 * 1. Fetch Platform Overview Statistics
 */
export async function fetchPlatformStats(
  params: AnalyticsFilterParams = { range: "30d" },
): Promise<PlatformStats> {
  const qs = buildQueryString(params);
  const res = await authenticatedFetch(`/analytics/platform-stats${qs}`);
  if (!res.ok) {
    throw new Error("Failed to fetch platform statistics");
  }
  const json = await res.json();
  return json.data ?? json;
}

/**
 * 2. Monitor SmartBin and Gateway Usage
 */
export async function fetchDeviceUsage(
  params: AnalyticsFilterParams = { range: "30d" },
): Promise<DeviceUsage> {
  const qs = buildQueryString(params);
  const res = await authenticatedFetch(`/analytics/device-usage${qs}`);
  if (!res.ok) {
    throw new Error("Failed to fetch device usage metrics");
  }
  const json = await res.json();
  return json.data ?? json;
}

/**
 * 3. View Owner Statistics & Leaderboard
 */
export async function fetchOwnerAnalytics(
  params: AnalyticsFilterParams = { range: "30d" },
): Promise<OwnerAnalytics> {
  const qs = buildQueryString(params);
  const res = await authenticatedFetch(`/analytics/owners${qs}`);
  if (!res.ok) {
    throw new Error("Failed to fetch owner statistics");
  }
  const json = await res.json();
  return json.data ?? json;
}

/**
 * 4. Analyze Platform Performance & SLA
 */
export async function fetchPlatformPerformance(
  params: AnalyticsFilterParams = { range: "30d" },
): Promise<PlatformPerformance> {
  const qs = buildQueryString(params);
  const res = await authenticatedFetch(`/analytics/performance${qs}`);
  if (!res.ok) {
    throw new Error("Failed to fetch platform performance");
  }
  const json = await res.json();
  return json.data ?? json;
}

/**
 * 5. Fetch Top KPI Summary Cards
 */
export async function fetchReportKpis(
  params: AnalyticsFilterParams = { range: "30d" },
): Promise<ReportKpis> {
  const qs = buildQueryString(params);
  const res = await authenticatedFetch(`/analytics/kpis${qs}`);
  if (!res.ok) {
    throw new Error("Failed to fetch KPI summary");
  }
  const json = await res.json();
  return json.data ?? json;
}

/**
 * 6. Fetch Weekly Fill Rate & Pickup Trends
 */
export async function fetchWeeklyTrends(
  params: AnalyticsFilterParams = { range: "7d" },
): Promise<WeeklyTrendItem[]> {
  const qs = buildQueryString(params);
  const res = await authenticatedFetch(`/analytics/trends${qs}`);
  if (!res.ok) {
    throw new Error("Failed to fetch weekly trends");
  }
  const json = await res.json();
  return json.data ?? json;
}

/**
 * 7. Fetch District Level Analytics
 */
export async function fetchDistrictStats(
  params: AnalyticsFilterParams = { range: "30d" },
): Promise<DistrictStat[]> {
  const qs = buildQueryString(params);
  const res = await authenticatedFetch(`/analytics/districts${qs}`);
  if (!res.ok) {
    throw new Error("Failed to fetch district analytics");
  }
  const json = await res.json();
  return json.data ?? json;
}

/**
 * 8. Download Streamed Export Report (CSV / PDF)
 */
export async function downloadReportFile(
  params: AnalyticsFilterParams = { range: "30d" },
  format: "csv" | "pdf" = "csv",
): Promise<void> {
  const query = new URLSearchParams();
  if (params.range) query.set("range", params.range);
  if (params.startDate) query.set("startDate", params.startDate);
  if (params.endDate) query.set("endDate", params.endDate);
  if (params.district && params.district !== "all") {
    query.set("district", params.district);
  }
  if (params.ownerId) query.set("ownerId", params.ownerId);
  query.set("format", format);

  const res = await authenticatedFetch(`/analytics/export?${query.toString()}`);
  if (!res.ok) {
    throw new Error("Failed to download export report");
  }

  const blob = await res.blob();
  const disposition = res.headers.get("Content-Disposition");
  let filename = `smartbin-analytics-${params.range || "custom"}.${format === "pdf" ? "txt" : "csv"}`;

  if (disposition && disposition.includes("filename=")) {
    const match = disposition.match(/filename="?([^"]+)"?/);
    if (match && match[1]) {
      filename = match[1];
    }
  }

  if (typeof window !== "undefined" && typeof document !== "undefined") {
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  }
}

export function getExportReportUrl(
  range: string = "30d",
  format: "csv" | "pdf" = "csv",
): string {
  return getApiUrl(`/analytics/export?range=${range}&format=${format}`);
}
