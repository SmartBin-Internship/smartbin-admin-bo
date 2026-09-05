import { authenticatedFetch } from "./api";

export interface DashboardStats {
  totalBins: number;
  onlineCount: number;
  offlineCount: number;
  availableCount: number;
  warningCount: number;
  fullCount: number;
  activeOwners: number;
  activeSubAdmins?: number;
  totalSubAdmins?: number;
  activeAlerts: number;
  systemUptime: string;
  onlinePercentage: string;
  totalGateways?: number | null;
  signalAvg?: string | null;
}

export interface MapBin {
  id: string;
  deviceEui: string;
  name: string;
  locationName: string;
  district?: string | null;
  gatewayId?: string | null;
  gatewayName?: string | null;
  latitude: number;
  longitude: number;
  fillLevelPct: number | null;
  batteryPct: number | null;
  status: "available" | "warning" | "full" | "offline" | "unprovisioned";
  recordedAt?: string | null;
}

export interface DashboardAlert {
  id: string;
  binId: string;
  binName: string;
  locationName: string;
  district?: string | null;
  gatewayId?: string | null;
  type: string;
  message: string;
  triggeredAt: string;
}

export interface DashboardActivity {
  id: string;
  title: string;
  description: string;
  time: string;
  type: string;
}

export async function fetchDashboardStats(
  district?: string,
): Promise<DashboardStats> {
  const url =
    district && district !== "all"
      ? `/dashboard/stats?district=${encodeURIComponent(district)}`
      : "/dashboard/stats";
  const res = await authenticatedFetch(url);
  if (!res.ok) {
    throw new Error("Failed to fetch dashboard stats");
  }
  const json = await res.json();
  return json.data ?? json;
}

export async function fetchMapBins(district?: string): Promise<MapBin[]> {
  const url =
    district && district !== "all"
      ? `/dashboard/map?district=${encodeURIComponent(district)}`
      : "/dashboard/map";
  const res = await authenticatedFetch(url);
  if (!res.ok) {
    throw new Error("Failed to fetch map bins");
  }
  const json = await res.json();
  return json.data ?? json;
}

export async function fetchDashboardAlerts(
  district?: string,
): Promise<DashboardAlert[]> {
  const url =
    district && district !== "all"
      ? `/dashboard/alerts?district=${encodeURIComponent(district)}`
      : "/dashboard/alerts";
  const res = await authenticatedFetch(url);
  if (!res.ok) {
    throw new Error("Failed to fetch dashboard alerts");
  }
  const json = await res.json();
  return json.data ?? json;
}

export interface TelemetryPoint {
  time: string;
  packets: number;
  gatewayLoadPct: number;
}

export interface GrowthPoint {
  month: string;
  owners: number;
  devices: number;
}

export interface UptimePoint {
  day: string;
  uptimePct: number;
  signalAvg: number;
}

export interface DashboardAnalytics {
  telemetryTraffic: TelemetryPoint[];
  platformGrowth: GrowthPoint[];
  networkUptime: UptimePoint[];
}

export async function fetchDashboardActivities(
  district?: string,
): Promise<DashboardActivity[]> {
  const url =
    district && district !== "all"
      ? `/dashboard/activities?district=${encodeURIComponent(district)}`
      : "/dashboard/activities";
  const res = await authenticatedFetch(url);
  if (!res.ok) {
    throw new Error("Failed to fetch dashboard activities");
  }
  const json = await res.json();
  return json.data ?? json;
}

export async function fetchDashboardAnalytics(
  range?: string,
  district?: string,
): Promise<DashboardAnalytics> {
  const params = new URLSearchParams();
  if (range) params.set("range", range);
  if (district && district !== "all") params.set("district", district);
  const qs = params.toString() ? `?${params.toString()}` : "";
  const res = await authenticatedFetch(`/dashboard/analytics${qs}`);
  if (!res.ok) {
    throw new Error("Failed to fetch dashboard analytics");
  }
  const json = await res.json();
  return json.data ?? json;
}
