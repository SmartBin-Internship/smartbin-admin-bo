import { authenticatedFetch } from "./api";
import { fetchBinByIdApi, BinStatusEnum } from "./bin.service";
import { recomputeOperationalStatus } from "@/features/bins/binUtils";
import {
  isMatchingDistrict,
  extractDistrictFromLocation,
} from "@/utils/district.utils";

export type AlertSeverity = "CRITICAL" | "WARNING" | "INFO";
export type AlertStatus = "NEW" | "ACK" | "RESOLVED" | "ACTIVE" | "UNRESOLVED";
export type AlertSourceType =
  "GATEWAY" | "SMARTBIN" | "SERVER" | "DATABASE" | "INTEGRATION" | "NETWORK";

export interface AlertTelemetrySnapshot {
  batteryPct?: number | null;
  signalRssi?: number | null;
  snr?: number | null;
  fillLevelPct?: number | null;
  packetLossPct?: number | null;
  latencyMs?: number | null;
  errorStack?: string | null;
  lastPing?: string | null;
  ipAddress?: string | null;
  port?: number | null;
}

export interface Technician {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  role?: string;
  status: string;
  statusType: "onsite" | "available" | "emergency" | "offline";
  avatar: string;
  activeTasksCount?: number;
}

export interface AlertItem {
  id: string;
  binId?: string | null;
  severity: AlertSeverity;
  sourceType: AlertSourceType;
  source: string;
  subSource: string;
  title: string;
  description: string;
  timestamp: string;
  createdAt: string;
  status: AlertStatus;
  acknowledgedBy?: string | null;
  acknowledgedAt?: string | null;
  resolvedAt?: string | null;
  assignedTechnicianId?: string | null;
  assignedTechnician?: Technician | null;
  latitude?: number | null;
  longitude?: number | null;
  locationName?: string | null;
  district?: string | null;
  telemetrySnapshot?: AlertTelemetrySnapshot | null;
  resolutionNotes?: string | null;
  ownerName?: string | null;
  stationName?: string | null;
  isUnderMaintenance?: boolean;
}

export interface AlertStats {
  activeCritical: number;
  activeWarnings: number;
  infoMessages: number;
  avgResolutionHours: number;
  totalActive: number;
  acknowledgedCount: number;
  resolvedCount: number;
  newCount?: number;
}

export type AlertTimeRangePreset =
  "24h" | "7d" | "30d" | "90d" | "1y" | "custom" | "all";

export interface AlertFilterParams {
  search?: string;
  severity?: AlertSeverity | "all";
  status?: AlertStatus | "all";
  sourceType?: AlertSourceType | "all";
  timeRange?: AlertTimeRangePreset;
  startDate?: string;
  endDate?: string;
  hideResolvedCritical?: boolean;
  district?: string;
}

export interface CreateAlertPayload {
  binId?: string;
  type?: string;
  message?: string;
  severity: AlertSeverity;
  sourceType?: AlertSourceType;
  source?: string;
  subSource?: string;
  title?: string;
  description?: string;
  latitude?: number;
  longitude?: number;
  locationName?: string;
}

export interface AlertDraft {
  draftId: string;
  payload: CreateAlertPayload;
  createdAt: string;
  isDraft: true;
}

export interface AcknowledgeAlertPayload {
  alertId: string;
  note?: string;
}

export interface ResolveAlertPayload {
  alertId: string;
  resolutionNotes: string;
}

export interface AssignTechnicianPayload {
  alertId: string;
  technicianId: string;
  taskNote?: string;
}

// ---------------------------------------------------------
// Initial Mock Data (Fallback if backend /alerts endpoints aren't deployed yet)
// ---------------------------------------------------------

export const INITIAL_MOCK_TECHNICIANS: Technician[] = [
  {
    id: "tech-1",
    name: "Marcus Chen",
    email: "marcus.chen@smartbin.io",
    phone: "+855 12 345 678",
    role: "Senior Hardware Specialist",
    status: "ON-SITE: GATEWAY #12",
    statusType: "onsite",
    avatar:
      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&auto=format&fit=crop&q=80",
    activeTasksCount: 2,
  },
  {
    id: "tech-2",
    name: "Elena Rodriguez",
    email: "elena.rodriguez@smartbin.io",
    phone: "+855 89 234 567",
    role: "IoT Field Engineer",
    status: "AVAILABLE",
    statusType: "available",
    avatar:
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=120&auto=format&fit=crop&q=80",
    activeTasksCount: 0,
  },
  {
    id: "tech-3",
    name: "Sarah Jenkins",
    email: "sarah.jenkins@smartbin.io",
    phone: "+855 95 876 543",
    role: "Infrastructure & DB Lead",
    status: "EMERGENCY: DB CLUSTER",
    statusType: "emergency",
    avatar:
      "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=120&auto=format&fit=crop&q=80",
    activeTasksCount: 3,
  },
  {
    id: "tech-4",
    name: "Sokha Mean",
    email: "sokha.mean@smartbin.io",
    phone: "+855 77 112 233",
    role: "Network Operations Center",
    status: "AVAILABLE",
    statusType: "available",
    avatar:
      "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=120&auto=format&fit=crop&q=80",
    activeTasksCount: 1,
  },
];

export const INITIAL_MOCK_ALERTS: AlertItem[] = [
  {
    id: "alert-1",
    severity: "CRITICAL",
    sourceType: "INTEGRATION",
    source: "ChirpStack Integration",
    subSource: "SRV-P-001.KH-PP-1",
    title: "API Connection Timeout",
    description:
      "Upstream MQTT broker unreachable. Port 1883 handshake failure after 5 retry cycles.",
    timestamp: "2 mins ago",
    createdAt: new Date(Date.now() - 2 * 60 * 1000).toISOString(),
    status: "NEW",
    latitude: 11.5564,
    longitude: 104.9282,
    locationName: "Central Operations Hub, Daun Penh",
    district: "Daun Penh",
    telemetrySnapshot: {
      port: 1883,
      ipAddress: "10.14.0.21",
      latencyMs: 1450,
      errorStack:
        "MQTT_CONN_REFUSED: [ECONNRESET] Target host 10.14.0.21:1883 closed socket unexpectedly.",
      lastPing: "2 mins ago",
    },
  },
  {
    id: "alert-2",
    severity: "WARNING",
    sourceType: "GATEWAY",
    source: "Gateway #12 (Daun Penh)",
    subSource: "GW-MAC-00:1A:4F:23",
    title: "Packet Loss Spike",
    description:
      "Downlink reliability dropped below 85% in Sector B. 48 bins reporting intermittent telemetry.",
    timestamp: "14 mins ago",
    createdAt: new Date(Date.now() - 14 * 60 * 1000).toISOString(),
    status: "ACK",
    acknowledgedBy: "Marcus Chen",
    acknowledgedAt: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
    assignedTechnicianId: "tech-1",
    assignedTechnician: INITIAL_MOCK_TECHNICIANS[0],
    latitude: 11.5721,
    longitude: 104.9234,
    locationName: "Daun Penh Sector B, St. 178",
    district: "Daun Penh",
    telemetrySnapshot: {
      packetLossPct: 18.5,
      signalRssi: -118,
      snr: -12.4,
      lastPing: "3 mins ago",
    },
  },
  {
    id: "alert-3",
    severity: "CRITICAL",
    sourceType: "DATABASE",
    source: "Database Cluster",
    subSource: "DB-MASTER-PROD",
    title: "Write Latency Critical",
    description:
      "IOPS threshold exceeded (94%). Disk pressure detected on primary telemetry storage pool.",
    timestamp: "28 mins ago",
    createdAt: new Date(Date.now() - 28 * 60 * 1000).toISOString(),
    status: "NEW",
    assignedTechnicianId: "tech-3",
    assignedTechnician: INITIAL_MOCK_TECHNICIANS[2],
    latitude: 11.5588,
    longitude: 104.9175,
    locationName: "Primary Data Center, BKK1",
    district: "Boeung Keng Kang",
    telemetrySnapshot: {
      latencyMs: 380,
      errorStack:
        "DISK_IO_OVERLOAD: IOPS queue depth > 64, write barrier timeout 4500ms on volume /data/pg_wal.",
      lastPing: "Just now",
    },
  },
  {
    id: "alert-4",
    severity: "CRITICAL",
    sourceType: "SMARTBIN",
    source: "Bin #104 - Central Market",
    subSource: "DEV-EUI-70B3D57ED0056789",
    title: "Critical Fill Level Threshold Exceeded",
    description:
      "Fill level reached 96% with rapid fill rate. Immediate dispatch recommended before overflow.",
    timestamp: "45 mins ago",
    createdAt: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
    status: "NEW",
    latitude: 11.5696,
    longitude: 104.9211,
    locationName: "Central Market (Phsar Thmey), North Gate",
    district: "Daun Penh",
    telemetrySnapshot: {
      fillLevelPct: 96,
      batteryPct: 78,
      signalRssi: -89,
      lastPing: "5 mins ago",
    },
  },
  {
    id: "alert-5",
    severity: "INFO",
    sourceType: "SMARTBIN",
    source: "Bin #088 - Riverside Promenade",
    subSource: "DEV-EUI-70B3D57ED0056112",
    title: "Scheduled Firmware Update Ready",
    description:
      "OTA firmware patch v2.4.1 available for background transmission over LoRaWAN multicast.",
    timestamp: "1 hour ago",
    createdAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    status: "ACK",
    acknowledgedBy: "Elena Rodriguez",
    acknowledgedAt: new Date(Date.now() - 40 * 60 * 1000).toISOString(),
    assignedTechnicianId: "tech-2",
    assignedTechnician: INITIAL_MOCK_TECHNICIANS[1],
    latitude: 11.5645,
    longitude: 104.9351,
    locationName: "Sisowath Quay, Riverside",
    district: "Daun Penh",
    telemetrySnapshot: {
      batteryPct: 92,
      signalRssi: -74,
      fillLevelPct: 42,
      lastPing: "12 mins ago",
    },
  },
  {
    id: "alert-6",
    severity: "WARNING",
    sourceType: "SMARTBIN",
    source: "Bin #042 - Tuol Sleng",
    subSource: "DEV-EUI-70B3D57ED0054321",
    title: "Battery Low Depletion Warning",
    description:
      "Solar charging input degraded. Internal LiPo voltage dropped to 14% (3.24V).",
    timestamp: "2 hours ago",
    createdAt: new Date(Date.now() - 120 * 60 * 1000).toISOString(),
    status: "NEW",
    latitude: 11.5435,
    longitude: 104.9196,
    locationName: "St. 113, Boeng Keng Kang 3",
    district: "Boeung Keng Kang",
    telemetrySnapshot: {
      batteryPct: 14,
      signalRssi: -92,
      fillLevelPct: 35,
      lastPing: "25 mins ago",
    },
  },
  {
    id: "alert-7",
    severity: "CRITICAL",
    sourceType: "SERVER",
    source: "Application Telemetry Server",
    subSource: "SRV-NODE-03.CENTRAL",
    title: "CPU Thermal Throttling Detected",
    description:
      "Node 03 core temperature sustained above 88°C for 10 minutes. Cooling fan RPM abnormal.",
    timestamp: "2 hours ago",
    createdAt: new Date(Date.now() - 130 * 60 * 1000).toISOString(),
    status: "NEW",
    assignedTechnicianId: "tech-3",
    assignedTechnician: INITIAL_MOCK_TECHNICIANS[2],
    latitude: 11.5588,
    longitude: 104.9175,
    locationName: "Primary Data Center, BKK1",
    district: "Boeung Keng Kang",
    telemetrySnapshot: {
      latencyMs: 85,
      ipAddress: "10.14.2.103",
      errorStack:
        "THERMAL_ZONE_CRITICAL: Package temp = 89C, throttling applied -200MHz",
      lastPing: "10 mins ago",
    },
  },
  {
    id: "alert-8",
    severity: "WARNING",
    sourceType: "NETWORK",
    source: "Backbone Network Ring",
    subSource: "NET-FIBER-TRUNK-02",
    title: "High Jitter & Packet Delays on Fiber Trunk",
    description:
      "Carrier latency increased from 4ms to 92ms between Gateway Cluster North and Central Ingestion.",
    timestamp: "3 hours ago",
    createdAt: new Date(Date.now() - 180 * 60 * 1000).toISOString(),
    status: "NEW",
    assignedTechnicianId: "tech-4",
    assignedTechnician: INITIAL_MOCK_TECHNICIANS[3],
    latitude: 11.5765,
    longitude: 104.9155,
    locationName: "Tuol Kork Ingestion Hub",
    district: "Toul Kork",
    telemetrySnapshot: {
      latencyMs: 92,
      packetLossPct: 4.2,
      lastPing: "18 mins ago",
    },
  },
  {
    id: "alert-9",
    severity: "INFO",
    sourceType: "NETWORK",
    source: "LoRaWAN Spectrum Monitor",
    subSource: "NET-LORA-CH8",
    title: "Channel Frequency Hopping Recalibrated",
    description:
      "Adaptive data rate optimization completed across 8 regional channels. Duty cycle compliant (0.8%).",
    timestamp: "4 hours ago",
    createdAt: new Date(Date.now() - 240 * 60 * 1000).toISOString(),
    status: "NEW",
    latitude: 11.5564,
    longitude: 104.9282,
    locationName: "Central Operations Hub, Daun Penh",
    district: "Daun Penh",
    telemetrySnapshot: {
      snr: 8.5,
      lastPing: "30 mins ago",
    },
  },
  {
    id: "alert-10",
    severity: "CRITICAL",
    sourceType: "SMARTBIN",
    source: "Bin #115 - Olympic Stadium",
    subSource: "DEV-EUI-70B3D57ED0059944",
    title: "Optical Sensor Tamper / Tilt Alert",
    description:
      "Accelerometer detected 65-degree tilt event. Possible vandalism or bin knocked over.",
    timestamp: "5 hours ago",
    createdAt: new Date(Date.now() - 300 * 60 * 1000).toISOString(),
    status: "ACK",
    acknowledgedBy: "Sokha Mean",
    acknowledgedAt: new Date(Date.now() - 270 * 60 * 1000).toISOString(),
    assignedTechnicianId: "tech-4",
    assignedTechnician: INITIAL_MOCK_TECHNICIANS[3],
    latitude: 11.5581,
    longitude: 104.9123,
    locationName: "National Olympic Stadium, West Gate",
    district: "7 Makara",
    telemetrySnapshot: {
      batteryPct: 84,
      signalRssi: -95,
      fillLevelPct: 15,
      lastPing: "40 mins ago",
    },
  },
  {
    id: "alert-11",
    severity: "WARNING",
    sourceType: "SERVER",
    source: "Ingestion Worker Cluster",
    subSource: "K8S-INGEST-POD-4",
    title: "Memory Pressure on Telemetry Ingestion",
    description:
      "Container memory usage reached 87% of allocated cgroup limit (3.5GB / 4GB).",
    timestamp: "6 hours ago",
    createdAt: new Date(Date.now() - 360 * 60 * 1000).toISOString(),
    status: "ACK",
    acknowledgedBy: "Sarah Jenkins",
    acknowledgedAt: new Date(Date.now() - 320 * 60 * 1000).toISOString(),
    assignedTechnicianId: "tech-3",
    assignedTechnician: INITIAL_MOCK_TECHNICIANS[2],
    latitude: 11.5588,
    longitude: 104.9175,
    locationName: "Primary Data Center, BKK1",
    district: "Boeung Keng Kang",
    telemetrySnapshot: {
      latencyMs: 45,
      ipAddress: "10.14.1.88",
      lastPing: "50 mins ago",
    },
  },
  {
    id: "alert-12",
    severity: "INFO",
    sourceType: "GATEWAY",
    source: "Gateway #04 (Koh Pich)",
    subSource: "GW-MAC-00:1A:4F:10",
    title: "GPS Precision Clock Synchronization Synced",
    description:
      "Internal GNSS receiver locked onto 11 satellites. Nanosecond time-stamping calibrated.",
    timestamp: "8 hours ago",
    createdAt: new Date(Date.now() - 480 * 60 * 1000).toISOString(),
    status: "NEW",
    latitude: 11.5492,
    longitude: 104.9412,
    locationName: "Diamond Island (Koh Pich), Sector E",
    district: "Chamkar Mon",
    telemetrySnapshot: {
      snr: 10.2,
      signalRssi: -71,
      lastPing: "1 hour ago",
    },
  },
  {
    id: "alert-13",
    severity: "WARNING",
    sourceType: "GATEWAY",
    source: "Gateway #08 (Tuol Kork)",
    subSource: "GW-MAC-00:1A:4F:88",
    title: "Primary AC Power Failure - Backup Battery Active",
    description:
      "Mains grid lost power. Internal UPS backup engaged and operating normally.",
    timestamp: "12 hours ago",
    createdAt: new Date(Date.now() - 720 * 60 * 1000).toISOString(),
    status: "RESOLVED",
    acknowledgedBy: "Elena Rodriguez",
    acknowledgedAt: new Date(Date.now() - 700 * 60 * 1000).toISOString(),
    resolvedAt: new Date(Date.now() - 600 * 60 * 1000).toISOString(),
    assignedTechnicianId: "tech-2",
    assignedTechnician: INITIAL_MOCK_TECHNICIANS[1],
    latitude: 11.5832,
    longitude: 104.8964,
    locationName: "Tuol Kork Substation, St. 289",
    district: "Toul Kork",
    resolutionNotes:
      "Utility technician reconnected breaker switch. Grid AC power restored and UPS charging back to 100%.",
    telemetrySnapshot: {
      batteryPct: 98,
      signalRssi: -79,
      lastPing: "2 hours ago",
    },
  },
  {
    id: "alert-14",
    severity: "INFO",
    sourceType: "DATABASE",
    source: "Database Replica #2",
    subSource: "DB-REPLICA-02",
    title: "Automated Vacuum & Index Optimization Completed",
    description:
      "Nightly telemetry table maintenance reclaimed 14.2 GB of disk space and defragmented indexes.",
    timestamp: "18 hours ago",
    createdAt: new Date(Date.now() - 1080 * 60 * 1000).toISOString(),
    status: "RESOLVED",
    acknowledgedBy: "Sarah Jenkins",
    acknowledgedAt: new Date(Date.now() - 1070 * 60 * 1000).toISOString(),
    resolvedAt: new Date(Date.now() - 1000 * 60 * 1000).toISOString(),
    assignedTechnicianId: "tech-3",
    assignedTechnician: INITIAL_MOCK_TECHNICIANS[2],
    latitude: 11.5588,
    longitude: 104.9175,
    locationName: "Primary Data Center, BKK1",
    district: "Boeung Keng Kang",
    resolutionNotes:
      "Automated maintenance completed in 42 seconds with zero query degradation.",
    telemetrySnapshot: {
      latencyMs: 12,
      lastPing: "4 hours ago",
    },
  },
  {
    id: "alert-15",
    severity: "CRITICAL",
    sourceType: "INTEGRATION",
    source: "Kong API Gateway",
    subSource: "WH-KONG-GATEWAY",
    title: "Webhook Dispatch SSL Certificate Expiry Warning",
    description:
      "Outbound dispatch webhook SSL certificate expired on downstream endpoint.",
    timestamp: "1 day ago",
    createdAt: new Date(Date.now() - 1440 * 60 * 1000).toISOString(),
    status: "RESOLVED",
    acknowledgedBy: "Marcus Chen",
    acknowledgedAt: new Date(Date.now() - 1400 * 60 * 1000).toISOString(),
    resolvedAt: new Date(Date.now() - 1320 * 60 * 1000).toISOString(),
    assignedTechnicianId: "tech-1",
    assignedTechnician: INITIAL_MOCK_TECHNICIANS[0],
    latitude: 11.5564,
    longitude: 104.9282,
    locationName: "Central Operations Hub, Daun Penh",
    district: "Daun Penh",
    resolutionNotes:
      "Auto-renewed Let's Encrypt TLS certificate via certbot and reloaded NGINX ingress proxy.",
    telemetrySnapshot: {
      port: 443,
      latencyMs: 65,
      lastPing: "6 hours ago",
    },
  },
  {
    id: "alert-16",
    severity: "WARNING",
    sourceType: "SMARTBIN",
    source: "Bin #019 - Royal Palace",
    subSource: "DEV-EUI-70B3D57ED0053322",
    title: "Ultrasonic Distance Sensor Drift Detected",
    description:
      "Reading variance exceeded 15cm threshold during static calibration check.",
    timestamp: "1 day ago",
    createdAt: new Date(Date.now() - 1500 * 60 * 1000).toISOString(),
    status: "RESOLVED",
    acknowledgedBy: "Sokha Mean",
    acknowledgedAt: new Date(Date.now() - 1480 * 60 * 1000).toISOString(),
    resolvedAt: new Date(Date.now() - 1440 * 60 * 1000).toISOString(),
    assignedTechnicianId: "tech-4",
    assignedTechnician: INITIAL_MOCK_TECHNICIANS[3],
    latitude: 11.5627,
    longitude: 104.9317,
    locationName: "Royal Palace Park, Samdach Sothearos Blvd",
    district: "Daun Penh",
    resolutionNotes:
      "Field technician cleaned debris from acoustic transducer and recalibrated zero-baseline.",
    telemetrySnapshot: {
      batteryPct: 88,
      fillLevelPct: 20,
      signalRssi: -82,
      lastPing: "8 hours ago",
    },
  },
];

export function notifyAlertsUpdated(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("smartbin-alert-updated"));
  }
}

export function formatRelativeTime(
  dateInput: string | Date | undefined | null,
): string {
  if (!dateInput) return "Just now";
  try {
    const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
    if (isNaN(d.getTime())) return String(dateInput);
    const diffMs = Date.now() - d.getTime();
    const diffSec = Math.floor(diffMs / 1000);
    if (diffSec < 60) return `${Math.max(1, diffSec)}s ago`;
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin} min${diffMin > 1 ? "s" : ""} ago`;
    const diffHours = Math.floor(diffMin / 60);
    if (diffHours < 24)
      return `${diffHours} hour${diffHours > 1 ? "s" : ""} ago`;
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays} day${diffDays > 1 ? "s" : ""} ago`;
  } catch {
    return "Just now";
  }
}

function formatAlertType(type: string | undefined): string {
  if (!type) return "Operational Alert";
  switch (type.toLowerCase()) {
    case "bin_full":
    case "full":
      return "Critical Fill Level Threshold Exceeded";
    case "bin_warning":
      return "Bin Capacity Warning";
    case "bin_offline":
    case "offline":
      return "Device Telemetry Offline";
    case "battery_low":
      return "Battery Depletion Warning";
    case "sensor_fault":
      return "Sensor Fault / Tilt Detected";
    case "damage_reported":
      return "Physical Damage / Vandalism Incident";
    default:
      return type
        .split("_")
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ");
  }
}

const LOCAL_ACK_STORAGE_KEY = "smartbin_local_ack_alerts";
const LOCAL_MAINTENANCE_STORAGE_KEY = "smartbin_local_maintenance_alerts";
const LOCAL_DRAFTS_STORAGE_KEY = "smartbin_alert_drafts";

function getStorage(): Storage | null {
  try {
    if (typeof window !== "undefined" && window.localStorage)
      return window.localStorage;
    if (
      typeof globalThis !== "undefined" &&
      "localStorage" in globalThis &&
      Boolean((globalThis as unknown as { localStorage: Storage }).localStorage)
    )
      return (globalThis as unknown as { localStorage: Storage }).localStorage;
  } catch {
    // Ignore
  }
  return null;
}

let memoryAckMap: Record<string, { by: string; at: string }> = {};
let memoryMaintenanceMap: Record<string, boolean> = {};
let memoryDrafts: AlertDraft[] = [];

export function getLocalAcknowledgedMap(): Record<
  string,
  { by: string; at: string }
> {
  const storage = getStorage();
  if (!storage) return { ...memoryAckMap };
  try {
    const raw = storage.getItem(LOCAL_ACK_STORAGE_KEY);
    return raw ? JSON.parse(raw) : { ...memoryAckMap };
  } catch {
    return { ...memoryAckMap };
  }
}

export function setLocalAcknowledged(
  id: string,
  userDisplayName: string,
): void {
  const now = new Date().toISOString();
  memoryAckMap[id] = { by: userDisplayName, at: now };
  const storage = getStorage();
  if (!storage) return;
  try {
    const map = getLocalAcknowledgedMap();
    map[id] = { by: userDisplayName, at: now };
    storage.setItem(LOCAL_ACK_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore
  }
}

export function setLocalAcknowledgedBatch(
  ids: string[],
  userDisplayName: string,
): void {
  const now = new Date().toISOString();
  ids.forEach((id) => {
    memoryAckMap[id] = { by: userDisplayName, at: now };
  });
  const storage = getStorage();
  if (!storage) return;
  try {
    const map = getLocalAcknowledgedMap();
    ids.forEach((id) => {
      map[id] = { by: userDisplayName, at: now };
    });
    storage.setItem(LOCAL_ACK_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore
  }
}

export function removeLocalAcknowledged(id: string): void {
  delete memoryAckMap[id];
  const storage = getStorage();
  if (!storage) return;
  try {
    const map = getLocalAcknowledgedMap();
    delete map[id];
    storage.setItem(LOCAL_ACK_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore
  }
}

export function clearLocalAcknowledged(): void {
  memoryAckMap = {};
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(LOCAL_ACK_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function getLocalMaintenanceMap(): Record<string, boolean> {
  const storage = getStorage();
  if (!storage) return { ...memoryMaintenanceMap };
  try {
    const raw = storage.getItem(LOCAL_MAINTENANCE_STORAGE_KEY);
    return raw ? JSON.parse(raw) : { ...memoryMaintenanceMap };
  } catch {
    return { ...memoryMaintenanceMap };
  }
}

export function setLocalMaintenance(id: string, isMaintenance: boolean): void {
  if (isMaintenance) {
    memoryMaintenanceMap[id] = true;
  } else {
    delete memoryMaintenanceMap[id];
  }
  const storage = getStorage();
  if (!storage) return;
  try {
    const map = getLocalMaintenanceMap();
    if (isMaintenance) {
      map[id] = true;
    } else {
      delete map[id];
    }
    storage.setItem(LOCAL_MAINTENANCE_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore
  }
}

export function removeLocalMaintenance(id: string): void {
  delete memoryMaintenanceMap[id];
  const storage = getStorage();
  if (!storage) return;
  try {
    const map = getLocalMaintenanceMap();
    delete map[id];
    storage.setItem(LOCAL_MAINTENANCE_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore
  }
}

export function clearLocalMaintenance(): void {
  memoryMaintenanceMap = {};
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(LOCAL_MAINTENANCE_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

// ---------------------------------------------------------
// Explicit Offline Drafts Storage
// ---------------------------------------------------------

export function getAlertDrafts(): AlertDraft[] {
  const storage = getStorage();
  if (!storage) return [...memoryDrafts];
  try {
    const raw = storage.getItem(LOCAL_DRAFTS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [...memoryDrafts];
  } catch {
    return [...memoryDrafts];
  }
}

export function saveAlertDraft(payload: CreateAlertPayload): AlertDraft {
  const draft: AlertDraft = {
    draftId: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    payload,
    createdAt: new Date().toISOString(),
    isDraft: true,
  };
  memoryDrafts.unshift(draft);
  const storage = getStorage();
  if (!storage) return draft;
  try {
    const drafts = getAlertDrafts();
    if (!drafts.some((d) => d.draftId === draft.draftId)) {
      drafts.unshift(draft);
    }
    storage.setItem(LOCAL_DRAFTS_STORAGE_KEY, JSON.stringify(drafts));
  } catch {
    // Ignore
  }
  return draft;
}

export function deleteAlertDraft(draftId: string): void {
  memoryDrafts = memoryDrafts.filter((d) => d.draftId !== draftId);
  const storage = getStorage();
  if (!storage) return;
  try {
    const drafts = getAlertDrafts().filter((d) => d.draftId !== draftId);
    storage.setItem(LOCAL_DRAFTS_STORAGE_KEY, JSON.stringify(drafts));
  } catch {
    // Ignore
  }
}

export function clearAlertDrafts(): void {
  memoryDrafts = [];
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(LOCAL_DRAFTS_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function mapSeverityToBackend(
  severity: AlertSeverity,
): "critical" | "high" | "medium" | "low" {
  switch (severity) {
    case "CRITICAL":
      return "critical";
    case "WARNING":
      return "medium";
    case "INFO":
      return "low";
    default:
      return "medium";
  }
}

export function normalizeSeverity(
  severity: unknown,
  type?: string,
): AlertSeverity {
  if (type) {
    const t = String(type).toLowerCase();
    if (
      t === "damage_reported" ||
      t === "sensor_fault" ||
      t === "critical" ||
      t === "bin_full" ||
      t === "bin_offline" ||
      t === "full" ||
      t === "offline"
    ) {
      return "CRITICAL";
    }
  }

  const s = String(severity || "").toLowerCase();
  if (s === "critical") return "CRITICAL";
  if (s === "high") return "CRITICAL";
  if (s === "warning" || s === "medium") return "WARNING";
  if (s === "low" || s === "info") return "INFO";

  if (type) {
    const t = String(type).toLowerCase();
    if (t === "bin_warning" || t === "high" || t === "medium") {
      return "WARNING";
    }
    if (t === "battery_low" || t === "low") return "WARNING";
  }
  return "WARNING";
}

export function normalizeStatus(
  status: unknown,
  isResolved?: boolean,
  id?: string,
  isAcknowledged?: boolean,
): AlertStatus {
  if (isResolved === true) return "RESOLVED";
  if (isAcknowledged === true) return "ACK";
  if (typeof status === "string") {
    const st = status.toUpperCase();
    if (st === "RESOLVED") return "RESOLVED";
    if (st === "ACK" || st === "ACKNOWLEDGED") return "ACK";
    if (st === "NEW") {
      if (id) {
        const ackMap = getLocalAcknowledgedMap();
        if (ackMap[id]) return "ACK";
      }
      return "NEW";
    }
    if (st === "UNRESOLVED" || st === "OPEN" || st === "ACTIVE") {
      if (id) {
        const ackMap = getLocalAcknowledgedMap();
        if (ackMap[id]) return "ACK";
      }
      return "NEW";
    }
  }
  if (isResolved === false) {
    if (id) {
      const ackMap = getLocalAcknowledgedMap();
      if (ackMap[id]) return "ACK";
    }
    return "NEW";
  }
  return "NEW";
}

function normalizeSourceType(
  sourceType: unknown,
  bin?: unknown,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  raw?: any,
): AlertSourceType {
  if (typeof sourceType === "string") {
    const st = sourceType.toUpperCase();
    if (
      [
        "GATEWAY",
        "SMARTBIN",
        "SERVER",
        "DATABASE",
        "INTEGRATION",
        "NETWORK",
      ].includes(st)
    ) {
      return st as AlertSourceType;
    }
  }
  if (
    raw?.gatewayId ||
    raw?.gateway ||
    (typeof raw?.type === "string" &&
      raw.type.toLowerCase().includes("gateway"))
  ) {
    return "GATEWAY";
  }
  if (bin) return "SMARTBIN";
  return "SMARTBIN";
}

/**
 * Strips verbose boilerplate prefixes (e.g. 'Owner requested maintenance for bin "..." (sensor): ')
 * so that only the actual problem reported by the user is displayed.
 */
export function extractAlertProblem(description: string): string {
  if (!description || typeof description !== "string") return description;

  // Pattern 1: Owner requested maintenance for bin ... (<issueType>): <problem>
  const withDescMatch = description.match(
    /^Owner requested maintenance for bin\s+.+?(?:\s*\(([^)]*)\))?:\s*([\s\S]+)$/i,
  );
  if (withDescMatch) {
    return withDescMatch[2].trim();
  }

  // Pattern 2: Owner requested maintenance for bin ... (<issueType>)
  const noDescMatch = description.match(
    /^Owner requested maintenance for bin\s+.+?\s*\(([^)]+)\)\s*$/i,
  );
  if (noDescMatch) {
    const issueType = noDescMatch[1].trim();
    return `${issueType.charAt(0).toUpperCase() + issueType.slice(1)} issue`;
  }

  return description;
}

/**
 * Strips verbose boilerplate prefixes and redundant "Problem:" text
 * so that the actual issue description can be rendered with clean bold labeling.
 */
export function formatAlertProblemText(description: string): string {
  const clean = extractAlertProblem(description || "");
  if (!clean || typeof clean !== "string") return clean;
  return clean.replace(/^problem\s*:\s*/i, "").trim();
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function normalizeAlertItem(raw: any): AlertItem {
  if (!raw || typeof raw !== "object") {
    return {
      id: `alert-${Math.random().toString(36).slice(2, 7)}`,
      severity: "WARNING",
      sourceType: "SMARTBIN",
      source: "SmartBin Device",
      subSource: "DEV-N/A",
      title: "Operational Alert",
      description: "Alert event triggered",
      timestamp: "Just now",
      createdAt: new Date().toISOString(),
      status: "NEW",
    };
  }

  const id = String(
    raw.id || raw._id || `alert-${Math.random().toString(36).slice(2, 7)}`,
  );
  const isResolved =
    raw.isResolved === true ||
    raw.status === "RESOLVED" ||
    Boolean(raw.resolvedAt);
  const ackMap = getLocalAcknowledgedMap();
  const maintMap = getLocalMaintenanceMap();
  const localAck = !isResolved ? ackMap[id] : null;

  const severity = normalizeSeverity(raw.severity, raw.type);
  const status: AlertStatus = normalizeStatus(
    raw.status,
    isResolved,
    id,
    Boolean(raw.isAcknowledged ?? raw.is_acknowledged),
  );
  const sourceType = normalizeSourceType(raw.sourceType, raw.bin, raw);

  const bin = raw.bin;
  const binId =
    raw.binId ||
    bin?.id ||
    (raw.subSource?.startsWith("BIN-")
      ? raw.subSource.replace("BIN-", "")
      : null) ||
    null;

  const source =
    raw.source ||
    raw.gateway?.name ||
    raw.gatewayName ||
    bin?.name ||
    raw.binName ||
    (sourceType === "GATEWAY" ? "Gateway Station" : "SmartBin Telemetry Node");

  const subSource =
    raw.subSource ||
    raw.gateway?.eui ||
    raw.gatewayEui ||
    (raw.gatewayId ? `GW-${String(raw.gatewayId).slice(0, 8)}` : null) ||
    bin?.deviceEui ||
    raw.deviceEui ||
    (raw.binId ? `BIN-${String(raw.binId).slice(0, 8)}` : "DEV-EUI-DEFAULT");

  const title =
    raw.title ||
    (raw.type
      ? formatAlertType(raw.type)
      : raw.message
        ? String(raw.message).split(".")[0]
        : "System Alert Incident");

  const rawDesc =
    raw.description ||
    raw.message ||
    "Real-time operational alert triggered by telemetry anomaly or threshold crossing.";
  const description = extractAlertProblem(rawDesc);

  const rawTriggered =
    raw.createdAt ||
    raw.triggeredAt ||
    (raw as Record<string, unknown>).triggered_at;
  const createdAt =
    typeof rawTriggered === "string" && rawTriggered
      ? rawTriggered
      : new Date().toISOString();
  const timestamp =
    raw.timestamp ||
    formatRelativeTime(
      typeof rawTriggered === "string" && rawTriggered
        ? rawTriggered
        : raw.createdAt,
    );

  const locationName =
    raw.locationName ||
    raw.gateway?.locationName ||
    bin?.locationName ||
    raw.gateway?.district ||
    (bin?.name ? `${bin.name} Location` : "Phnom Penh Municipality");

  const rawLatNum =
    raw.latitude != null && !isNaN(Number(raw.latitude))
      ? Number(raw.latitude)
      : null;
  const binLatNum =
    bin?.latitude != null && !isNaN(Number(bin.latitude))
      ? Number(bin.latitude)
      : null;
  const gwLatNum =
    raw.gateway?.latitude != null && !isNaN(Number(raw.gateway.latitude))
      ? Number(raw.gateway.latitude)
      : null;
  const latitude = rawLatNum ?? gwLatNum ?? binLatNum ?? 11.5564;

  const rawLngNum =
    raw.longitude != null && !isNaN(Number(raw.longitude))
      ? Number(raw.longitude)
      : null;
  const binLngNum =
    bin?.longitude != null && !isNaN(Number(bin.longitude))
      ? Number(bin.longitude)
      : null;
  const gwLngNum =
    raw.gateway?.longitude != null && !isNaN(Number(raw.gateway.longitude))
      ? Number(raw.gateway.longitude)
      : null;
  const longitude = rawLngNum ?? gwLngNum ?? binLngNum ?? 104.9282;

  return {
    id,
    binId,
    severity,
    sourceType,
    source,
    subSource,
    title,
    description,
    timestamp,
    createdAt,
    status,
    acknowledgedBy:
      raw.acknowledgedBy || raw.acknowledged_by || localAck?.by || null,
    acknowledgedAt:
      raw.acknowledgedAt || raw.acknowledged_at || localAck?.at || null,
    resolvedAt:
      raw.resolvedAt ||
      raw.resolved_at ||
      (status === "RESOLVED" ? raw.updatedAt || raw.updated_at || null : null),
    assignedTechnicianId: raw.assignedTechnicianId || null,
    assignedTechnician: raw.assignedTechnician || null,
    latitude,
    longitude,
    locationName,
    district:
      raw.district ||
      raw.gateway?.district ||
      raw.bin?.district ||
      bin?.district ||
      (locationName ? extractDistrictFromLocation(locationName) : null) ||
      null,
    telemetrySnapshot:
      raw.telemetrySnapshot ||
      (bin?.status
        ? {
            fillLevelPct: bin.status.fillLevelPct,
            batteryPct: bin.status.batteryPct,
          }
        : null),
    resolutionNotes:
      raw.resolutionNotes ||
      raw.resolution_notes ||
      raw.notes ||
      raw.note ||
      null,
    ownerName:
      raw.ownerName ||
      bin?.owner?.name ||
      bin?.ownerName ||
      raw.binOwner?.name ||
      raw.owner?.name ||
      (sourceType === "SMARTBIN"
        ? "Municipality Waste Dept"
        : "Infrastructure Ops"),
    stationName:
      raw.stationName ||
      bin?.stationName ||
      bin?.station?.name ||
      raw.station?.name ||
      (locationName
        ? `${locationName.split(",")[0]} Station`
        : "Central District Station"),
    isUnderMaintenance:
      maintMap[id] !== undefined
        ? Boolean(maintMap[id])
        : Boolean(raw.isUnderMaintenance ?? bin?.isUnderMaintenance ?? false),
  };
}

export function isAlertWithinTimeRange(
  alert: AlertItem,
  timeRange?: AlertTimeRangePreset,
  customStart?: string,
  customEnd?: string,
): boolean {
  if (!timeRange || timeRange === "all") return true;

  const rawDate =
    alert.status === "RESOLVED" && alert.resolvedAt
      ? alert.resolvedAt
      : alert.createdAt || alert.timestamp;
  if (!rawDate) return true;

  const alertTime = new Date(rawDate).getTime();
  if (isNaN(alertTime)) return true;

  const now = Date.now();

  if (timeRange === "24h") {
    return alertTime >= now - 24 * 60 * 60 * 1000;
  }
  if (timeRange === "7d") {
    return alertTime >= now - 7 * 24 * 60 * 60 * 1000;
  }
  if (timeRange === "30d") {
    return alertTime >= now - 30 * 24 * 60 * 60 * 1000;
  }
  if (timeRange === "90d") {
    return alertTime >= now - 90 * 24 * 60 * 60 * 1000;
  }
  if (timeRange === "1y") {
    return alertTime >= now - 365 * 24 * 60 * 60 * 1000;
  }
  if (timeRange === "custom") {
    if (customStart) {
      const start = new Date(customStart);
      start.setHours(0, 0, 0, 0);
      if (!isNaN(start.getTime()) && alertTime < start.getTime()) {
        return false;
      }
    }
    if (customEnd) {
      const end = new Date(customEnd);
      end.setHours(23, 59, 59, 999);
      if (!isNaN(end.getTime()) && alertTime > end.getTime()) {
        return false;
      }
    }
    return true;
  }

  return true;
}

export function applyClientFilter(
  items: AlertItem[],
  filters?: AlertFilterParams,
): AlertItem[] {
  let result = [...items];

  // In the resolved view, always show resolved alerts. In other views, suppress resolved critical alerts.
  if (filters?.hideResolvedCritical && filters?.status !== "RESOLVED") {
    result = result.filter(
      (a) =>
        !(
          String(a.severity).toUpperCase() === "CRITICAL" &&
          String(a.status).toUpperCase() === "RESOLVED"
        ),
    );
  }

  if (filters?.timeRange && filters.timeRange !== "all") {
    result = result.filter((a) =>
      isAlertWithinTimeRange(
        a,
        filters.timeRange,
        filters.startDate,
        filters.endDate,
      ),
    );
  }

  if (filters?.severity && filters.severity !== "all") {
    const filterSev = String(filters.severity).toUpperCase();
    result = result.filter(
      (a) => String(a.severity).toUpperCase() === filterSev,
    );
  }

  if (filters?.status && filters.status !== "all") {
    const filterStatus = String(filters.status).toUpperCase();
    if (filterStatus === "ACTIVE" || filterStatus === "UNRESOLVED") {
      result = result.filter((a) => a.status !== "RESOLVED");
    } else {
      result = result.filter(
        (a) => String(a.status).toUpperCase() === filterStatus,
      );
    }
  }

  if (filters?.sourceType && filters.sourceType !== "all") {
    const filterSource = String(filters.sourceType).toUpperCase();
    result = result.filter(
      (a) => String(a.sourceType).toUpperCase() === filterSource,
    );
  }

  if (
    filters?.district &&
    filters.district.trim() !== "" &&
    filters.district.toLowerCase() !== "all"
  ) {
    const userDist = filters.district.trim().toLowerCase();
    result = result.filter((a) => {
      if (a.district) {
        return isMatchingDistrict(filters.district, a.district);
      }
      const loc = (a.locationName || "").toLowerCase();
      const src = (a.source || "").toLowerCase();
      const sub = (a.subSource || "").toLowerCase();
      return (
        loc.includes(userDist) ||
        src.includes(userDist) ||
        sub.includes(userDist)
      );
    });
  }

  if (filters?.search && filters.search.trim() !== "") {
    const q = filters.search.toLowerCase().trim();
    result = result.filter(
      (a) =>
        (a.title && a.title.toLowerCase().includes(q)) ||
        (a.description && a.description.toLowerCase().includes(q)) ||
        (a.source && a.source.toLowerCase().includes(q)) ||
        (a.subSource && a.subSource.toLowerCase().includes(q)) ||
        (a.locationName && a.locationName.toLowerCase().includes(q)) ||
        (a.severity && a.severity.toLowerCase().includes(q)) ||
        (a.status && a.status.toLowerCase().includes(q)),
    );
  }

  return result;
}

// In-memory working copy for mock fallback persistence during session (used in fixture/test mode)
let inMemoryAlerts: AlertItem[] = INITIAL_MOCK_ALERTS.map(normalizeAlertItem);
const inMemoryTechnicians: Technician[] = [...INITIAL_MOCK_TECHNICIANS];

// ---------------------------------------------------------
// Fixture / Development / Test Mode Gating
// ---------------------------------------------------------

let fixtureModeOverride: boolean | null = null;

/**
 * Explicitly enable or disable fixture (mock) mode at runtime.
 * Pass `null` to revert to environment / storage / URL query detection.
 */
export function setFixtureMode(enabled: boolean | null): void {
  fixtureModeOverride = enabled;
}

/**
 * Returns true if fixtures / mock data mode is explicitly enabled.
 */
export function isFixtureModeEnabled(): boolean {
  if (fixtureModeOverride !== null) {
    return fixtureModeOverride;
  }
  if (
    process.env.NEXT_PUBLIC_ENABLE_FIXTURES === "true" ||
    process.env.NEXT_PUBLIC_USE_MOCKS === "true" ||
    process.env.NEXT_PUBLIC_USE_MOCK_ALERTS === "true"
  ) {
    return true;
  }
  const storage = getStorage();
  if (storage) {
    try {
      if (storage.getItem("smartbin_enable_fixtures") === "true") return true;
    } catch {
      // Ignore
    }
  }
  if (typeof window !== "undefined" && window.location?.search) {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("fixtures") === "true" || params.get("mock") === "true") {
        return true;
      }
    } catch {
      // Ignore
    }
  }
  return false;
}

/**
 * Reset in-memory fixture alerts back to initial mock data (useful for test isolation).
 */
export function resetInMemoryAlerts(): void {
  inMemoryAlerts = INITIAL_MOCK_ALERTS.map(normalizeAlertItem);
}

// ---------------------------------------------------------
// API Methods with explicit fixture mode gating
// ---------------------------------------------------------

export function calculateAlertStats(alerts?: AlertItem[]): AlertStats {
  const sourceAlerts = Array.isArray(alerts)
    ? alerts
    : isFixtureModeEnabled()
      ? inMemoryAlerts
      : [];
  const normalized = sourceAlerts.map(normalizeAlertItem);
  // Active unacknowledged critical emergencies requiring immediate triage
  const activeCritical = normalized.filter(
    (a) => a.severity === "CRITICAL" && a.status === "NEW",
  ).length;
  const activeWarnings = normalized.filter(
    (a) => a.severity === "WARNING" && a.status !== "RESOLVED",
  ).length;
  const infoMessages = normalized.filter(
    (a) => a.severity === "INFO" && a.status !== "RESOLVED",
  ).length;
  const newCount = normalized.filter((a) => a.status === "NEW").length;
  const acknowledgedCount = normalized.filter((a) => a.status === "ACK").length;
  const resolvedList = normalized.filter((a) => a.status === "RESOLVED");
  const resolvedCount = resolvedList.length;
  const totalActive = normalized.filter((a) => a.status !== "RESOLVED").length;

  let totalResolutionHours = 0;
  let resolvedWithDurationCount = 0;

  for (const item of resolvedList) {
    if (item.createdAt && item.resolvedAt) {
      const createdTime = new Date(item.createdAt).getTime();
      const resolvedTime = new Date(item.resolvedAt).getTime();
      if (
        !isNaN(createdTime) &&
        !isNaN(resolvedTime) &&
        resolvedTime >= createdTime
      ) {
        const diffHours = (resolvedTime - createdTime) / (1000 * 60 * 60);
        totalResolutionHours += diffHours;
        resolvedWithDurationCount++;
      }
    }
  }

  const avgResolutionHours =
    resolvedWithDurationCount > 0
      ? Number((totalResolutionHours / resolvedWithDurationCount).toFixed(1))
      : 0;

  return {
    activeCritical,
    activeWarnings,
    infoMessages,
    avgResolutionHours,
    totalActive,
    acknowledgedCount,
    resolvedCount,
    newCount,
  };
}

export async function extractErrorMessage(
  res: Response,
  fallbackMessage: string,
): Promise<string> {
  try {
    const contentType = res.headers.get("content-type");
    if (contentType && contentType.includes("application/json")) {
      const errorData = await res.json().catch(() => null);
      if (errorData) {
        if (Array.isArray(errorData.message)) {
          return errorData.message.join(", ");
        }
        if (typeof errorData.message === "string" && errorData.message.trim()) {
          return errorData.message;
        }
        if (typeof errorData.error === "string" && errorData.error.trim()) {
          return errorData.error;
        }
      }
    }
    const text = await res.text().catch(() => "");
    if (text && text.trim()) {
      return text.trim();
    }
  } catch {
    // Ignore
  }
  return `${fallbackMessage} (Status ${res.status})`;
}

export async function fetchAlertStatsApi(
  district?: string,
): Promise<AlertStats> {
  if (isFixtureModeEnabled()) {
    return calculateAlertStats(inMemoryAlerts);
  }

  const url =
    district && district !== "all"
      ? `/alerts/stats?district=${encodeURIComponent(district)}`
      : "/alerts/stats";
  const res = await authenticatedFetch(url);
  if (!res.ok) {
    const errorMsg = await extractErrorMessage(
      res,
      "Failed to fetch alert stats",
    );
    throw new Error(errorMsg);
  }

  const json = await res.json();
  const raw = json.data ?? json;
  if (!raw) {
    return {
      activeCritical: 0,
      activeWarnings: 0,
      infoMessages: 0,
      avgResolutionHours: 0,
      totalActive: 0,
      acknowledgedCount: 0,
      resolvedCount: 0,
    };
  }

  if (raw.bySeverity) {
    const activeCritical =
      (raw.bySeverity.critical ?? 0) + (raw.bySeverity.high ?? 0);
    const activeWarnings =
      (raw.bySeverity.warning ?? 0) + (raw.bySeverity.medium ?? 0);
    const infoMessages =
      raw.bySeverity.low ?? raw.bySeverity.info ?? raw.infoMessages ?? 0;
    const resolvedCount = raw.resolvedAlerts ?? 0;
    const totalActive =
      raw.unresolvedAlerts ?? activeCritical + activeWarnings + infoMessages;
    const ackCount = raw.acknowledgedAlerts ?? raw.acknowledgedCount ?? 0;
    return {
      activeCritical,
      activeWarnings,
      infoMessages,
      avgResolutionHours:
        typeof raw.avgResolutionHours === "number" ? raw.avgResolutionHours : 0,
      totalActive,
      acknowledgedCount: ackCount,
      resolvedCount,
      newCount: raw.newCount ?? Math.max(0, totalActive - ackCount),
    };
  }

  const totalActive = raw.totalActive ?? raw.unresolvedAlerts ?? 0;
  const acknowledgedCount =
    raw.acknowledgedAlerts ?? raw.acknowledgedCount ?? 0;
  return {
    activeCritical: raw.activeCritical ?? 0,
    activeWarnings: raw.activeWarnings ?? 0,
    infoMessages: raw.infoMessages ?? raw.info ?? 0,
    avgResolutionHours:
      typeof raw.avgResolutionHours === "number" ? raw.avgResolutionHours : 0,
    totalActive,
    acknowledgedCount,
    resolvedCount: raw.resolvedAlerts ?? raw.resolvedCount ?? 0,
    newCount: raw.newCount ?? Math.max(0, totalActive - acknowledgedCount),
  };
}

function extractArray<T>(responseJson: unknown, fallback: T[] = []): T[] {
  if (!responseJson) return fallback;
  if (Array.isArray(responseJson)) return responseJson as T[];
  const obj = responseJson as Record<string, unknown>;
  if (Array.isArray(obj.data)) return obj.data as T[];
  if (obj.data && typeof obj.data === "object") {
    const nested = obj.data as Record<string, unknown>;
    if (Array.isArray(nested.items)) return nested.items as T[];
    if (Array.isArray(nested.alerts)) return nested.alerts as T[];
    if (Array.isArray(nested.technicians)) return nested.technicians as T[];
    if (Array.isArray(nested.data)) return nested.data as T[];
  }
  if (Array.isArray(obj.items)) return obj.items as T[];
  if (Array.isArray(obj.alerts)) return obj.alerts as T[];
  if (Array.isArray(obj.technicians)) return obj.technicians as T[];
  return fallback;
}

export async function fetchAllAlertsApi(options?: {
  signal?: AbortSignal;
  includeGateways?: boolean;
}): Promise<AlertItem[]> {
  const includeGateways = options?.includeGateways ?? true;

  if (isFixtureModeEnabled()) {
    const list = inMemoryAlerts.map(normalizeAlertItem);
    return includeGateways
      ? list
      : list.filter((a) => a.sourceType !== "GATEWAY");
  }

  const endpoint = includeGateways
    ? "/alerts?limit=100"
    : "/alerts?limit=100&excludeGateways=true";

  const res = await authenticatedFetch(endpoint, {
    signal: options?.signal,
  });
  if (!res.ok) {
    const errorMsg = await extractErrorMessage(res, "Failed to fetch alerts");
    throw new Error(errorMsg);
  }

  const json = await res.json();
  const rawItems = extractArray<unknown>(json, []);
  const normalized = rawItems.map(normalizeAlertItem);
  const filtered = includeGateways
    ? normalized
    : normalized.filter((a) => a.sourceType !== "GATEWAY");
  inMemoryAlerts = filtered;
  return filtered;
}

export async function fetchUnresolvedAlertsApi(options?: {
  signal?: AbortSignal;
}): Promise<AlertItem[]> {
  if (isFixtureModeEnabled()) {
    return inMemoryAlerts
      .filter((a) => a.status !== "RESOLVED")
      .map(normalizeAlertItem);
  }

  let primaryError: unknown = null;

  try {
    const res = await authenticatedFetch("/alerts/unresolved", {
      signal: options?.signal,
    });
    if (res.ok) {
      const json = await res.json();
      const rawItems = extractArray<unknown>(json, []);
      return rawItems.map(normalizeAlertItem);
    }
    const errorMsg = await extractErrorMessage(
      res,
      "Failed to fetch unresolved alerts",
    );
    primaryError = new Error(errorMsg);
  } catch (err: unknown) {
    if (
      options?.signal?.aborted ||
      (err instanceof Error && err.name === "AbortError") ||
      (typeof err === "object" &&
        err !== null &&
        (err as { name?: string }).name === "AbortError")
    ) {
      throw err;
    }
    primaryError = err;
  }

  // Attempt fallback to /alerts?limit=100
  try {
    const all = await fetchAllAlertsApi(options);
    return all.filter((a) => a.status !== "RESOLVED");
  } catch (fallbackErr: unknown) {
    if (
      options?.signal?.aborted ||
      (fallbackErr instanceof Error && fallbackErr.name === "AbortError") ||
      (typeof fallbackErr === "object" &&
        fallbackErr !== null &&
        (fallbackErr as { name?: string }).name === "AbortError")
    ) {
      throw fallbackErr;
    }

    // Only use mock data when fixture mode is explicitly enabled
    if (isFixtureModeEnabled()) {
      return inMemoryAlerts
        .filter((a) => a.status !== "RESOLVED")
        .map(normalizeAlertItem);
    }

    throw (
      fallbackErr ||
      primaryError ||
      new Error("Failed to fetch unresolved alerts")
    );
  }
}

export async function fetchAlertsApi(
  filters?: AlertFilterParams,
): Promise<AlertItem[]> {
  if (isFixtureModeEnabled()) {
    const normalizedMock = inMemoryAlerts.map(normalizeAlertItem);
    return applyClientFilter(normalizedMock, filters);
  }

  const params = new URLSearchParams();
  if (filters?.search) params.append("search", filters.search);
  if (filters?.severity && filters.severity !== "all") {
    const sev = String(filters.severity).toLowerCase();
    if (sev === "critical") params.append("severity", "critical");
    else if (sev === "warning" || sev === "medium")
      params.append("severity", "medium");
    else if (sev === "info" || sev === "low") params.append("severity", "low");
    else params.append("severity", sev);
  }
  if (filters?.status && filters.status !== "all") {
    const st = String(filters.status).toLowerCase();
    if (st === "resolved") {
      params.append("status", "resolved");
    } else if (st === "new") {
      params.append("status", "new");
    } else if (st === "ack" || st === "acknowledged") {
      params.append("status", "acknowledged");
    } else {
      params.append("status", "active");
    }
  }
  if (filters?.startDate) params.append("startDate", filters.startDate);
  if (filters?.endDate) params.append("endDate", filters.endDate);
  if (filters?.district && filters.district !== "all") {
    params.append("district", filters.district);
  }

  const queryString = params.toString() ? `?${params.toString()}` : "";
  const res = await authenticatedFetch(`/alerts${queryString}`);

  if (!res.ok) {
    const errorMsg = await extractErrorMessage(
      res,
      "Failed to fetch filtered alerts",
    );
    throw new Error(errorMsg);
  }

  const json = await res.json();
  const rawItems = extractArray<unknown>(json, []);
  const normalized = rawItems.map(normalizeAlertItem);
  inMemoryAlerts = normalized;
  return applyClientFilter(normalized, filters);
}

export async function fetchTechniciansApi(): Promise<Technician[]> {
  if (isFixtureModeEnabled()) {
    return [...inMemoryTechnicians];
  }

  const res = await authenticatedFetch("/alerts/technicians");
  if (!res.ok) {
    const errorMsg = await extractErrorMessage(
      res,
      "Failed to fetch technicians",
    );
    throw new Error(errorMsg);
  }

  const json = await res.json();
  return extractArray<Technician>(json, []);
}

export async function fetchAlertByIdApi(id: string): Promise<AlertItem> {
  if (isFixtureModeEnabled()) {
    const found = inMemoryAlerts.find((a) => a.id === id);
    if (!found) {
      throw new Error(`Alert with id ${id} not found`);
    }
    return found;
  }

  const res = await authenticatedFetch(`/alerts/${id}`);
  if (!res.ok) {
    const errorMsg = await extractErrorMessage(
      res,
      `Failed to fetch alert ${id}`,
    );
    throw new Error(errorMsg);
  }

  const json = await res.json();
  return normalizeAlertItem(json.data ?? json);
}

export async function acknowledgeAlertApi(
  id: string,
  userDisplayName = "Admin User",
  existingAlert?: AlertItem | null,
): Promise<AlertItem> {
  if (existingAlert?.status === "RESOLVED") {
    return existingAlert;
  }

  if (isFixtureModeEnabled()) {
    const index = inMemoryAlerts.findIndex((a) => a.id === id);
    const baseAlert =
      index !== -1
        ? inMemoryAlerts[index]
        : existingAlert || {
            id,
            severity: "WARNING" as const,
            sourceType: "SMARTBIN" as const,
            source: "SmartBin Device",
            subSource: "DEV-ONLINE",
            title: "System Alert",
            description: "Alert acknowledged by operator.",
            timestamp: "Just now",
            createdAt: new Date().toISOString(),
            status: "NEW" as const,
          };

    if (baseAlert.status === "RESOLVED") {
      return baseAlert;
    }

    setLocalAcknowledged(id, userDisplayName);
    notifyAlertsUpdated();
    const updated: AlertItem = {
      ...baseAlert,
      status: "ACK",
      acknowledgedBy: userDisplayName,
      acknowledgedAt: new Date().toISOString(),
    };

    if (index !== -1) {
      inMemoryAlerts[index] = updated;
    } else {
      inMemoryAlerts.unshift(updated);
    }

    return updated;
  }

  const res = await authenticatedFetch(`/alerts/${id}/ack`, {
    method: "POST",
  });
  if (!res.ok) {
    const errorMsg = await extractErrorMessage(
      res,
      `Failed to acknowledge alert ${id}`,
    );
    throw new Error(errorMsg);
  }

  // Persist local ACK state only after verified 2xx response from backend
  setLocalAcknowledged(id, userDisplayName);
  notifyAlertsUpdated();

  const json = await res.json().catch(() => null);
  const updatedData = json?.data ?? json;
  return normalizeAlertItem({
    ...(existingAlert || {}),
    ...(updatedData && typeof updatedData === "object" ? updatedData : {}),
    id,
    status: "ACK",
    acknowledgedBy: userDisplayName,
    acknowledgedAt: new Date().toISOString(),
  });
}

export async function acknowledgeAlertsBatchApi(
  ids: string[],
  userDisplayName = "Admin User",
): Promise<{ count: number }> {
  if (isFixtureModeEnabled()) {
    let count = 0;
    const now = new Date().toISOString();
    const acknowledgedIds: string[] = [];
    inMemoryAlerts = inMemoryAlerts.map((alert) => {
      if (ids.includes(alert.id)) {
        if (alert.status === "RESOLVED") {
          return alert;
        }
        count++;
        acknowledgedIds.push(alert.id);
        return {
          ...alert,
          status: "ACK",
          acknowledgedBy: userDisplayName,
          acknowledgedAt: now,
        };
      }
      return alert;
    });

    setLocalAcknowledgedBatch(acknowledgedIds, userDisplayName);
    notifyAlertsUpdated();
    return { count: count || acknowledgedIds.length };
  }

  const res = await authenticatedFetch("/alerts/batch-ack", {
    method: "POST",
    body: JSON.stringify({ ids }),
  });
  if (!res.ok) {
    const errorMsg = await extractErrorMessage(
      res,
      "Failed to batch acknowledge alerts",
    );
    throw new Error(errorMsg);
  }

  // Persist local ACK state for all IDs only after verified 2xx response
  setLocalAcknowledgedBatch(ids, userDisplayName);
  notifyAlertsUpdated();

  const json = await res.json().catch(() => ({ count: ids.length }));
  return json?.data ?? json ?? { count: ids.length };
}

export async function resolveAlertsBatchApi(
  ids: string[],
  resolutionNotes = "Resolved by Operations Administrator",
  existingAlerts?: AlertItem[] | null,
): Promise<{
  count: number;
  resolvedIds: string[];
  failedRestorationIds?: string[];
}> {
  const alertMap = new Map<string, AlertItem>();
  if (existingAlerts) {
    for (const a of existingAlerts) {
      if (a?.id) alertMap.set(a.id, a);
    }
  }
  for (const a of inMemoryAlerts) {
    if (a?.id && !alertMap.has(a.id)) {
      alertMap.set(a.id, a);
    }
  }

  if (isFixtureModeEnabled()) {
    const resolvedIds: string[] = [];
    const now = new Date().toISOString();
    inMemoryAlerts = inMemoryAlerts.map((alert) => {
      if (ids.includes(alert.id)) {
        resolvedIds.push(alert.id);
        removeLocalAcknowledged(alert.id);
        setLocalMaintenance(alert.id, false);
        return {
          ...alert,
          status: "RESOLVED",
          resolutionNotes,
          resolvedAt: now,
          isUnderMaintenance: false,
        };
      }
      return alert;
    });

    return { count: resolvedIds.length, resolvedIds, failedRestorationIds: [] };
  }

  const res = await authenticatedFetch("/alerts/batch-resolve", {
    method: "POST",
    body: JSON.stringify({ ids, resolutionNotes }),
  });
  if (!res.ok) {
    // Fallback: resolve individually, passing alert records so maintenance bins are restored
    const resolvedIds: string[] = [];
    const failedRestorationIds: string[] = [];
    const results = await Promise.allSettled(
      ids.map(async (id) => {
        let alert = alertMap.get(id);
        if (!alert) {
          try {
            alert = await fetchAlertByIdApi(id);
            alertMap.set(id, alert);
          } catch {
            // Proceed with null if individual fetch fails
          }
        }
        return resolveAlertApi(id, resolutionNotes, alert);
      }),
    );
    results.forEach((r, i) => {
      if (r.status === "fulfilled") {
        resolvedIds.push(ids[i]);
        if (r.value?.isUnderMaintenance) {
          failedRestorationIds.push(ids[i]);
        }
      }
    });
    if (resolvedIds.length === 0 && ids.length > 0) {
      const errorMsg = await extractErrorMessage(
        res,
        "Failed to batch resolve alerts",
      );
      throw new Error(errorMsg);
    }
    return { count: resolvedIds.length, resolvedIds, failedRestorationIds };
  }

  const json = await res.json().catch(() => null);
  const data = json?.data ?? json ?? {};

  // Reconcile resolved IDs: if server explicitly provides resolvedIds array, use it.
  // Otherwise treat missing ID list as unverified and reconcile against alert statuses.
  let candidateResolvedIds: string[];
  if (Array.isArray(data.resolvedIds)) {
    candidateResolvedIds = data.resolvedIds.filter(
      (id: unknown): id is string => typeof id === "string" && ids.includes(id),
    );
  } else {
    // Treat missing resolvedIds as unverified: refetch and reconcile before mutating local state
    const fetchResults = await Promise.allSettled(
      ids.map((id) => fetchAlertByIdApi(id)),
    );
    candidateResolvedIds = [];
    fetchResults.forEach((result, idx) => {
      if (
        result.status === "fulfilled" &&
        result.value?.status === "RESOLVED"
      ) {
        candidateResolvedIds.push(ids[idx]);
        if (result.value) {
          alertMap.set(ids[idx], result.value);
        }
      }
    });
  }

  // Restore maintenance bins for resolved alerts and commit local state only after confirmation
  const verifiedResolvedIds: string[] = [];
  const failedRestorationIds: string[] = [];
  for (const id of candidateResolvedIds) {
    // Clear local acknowledgment state on verified server resolution
    removeLocalAcknowledged(id);
    verifiedResolvedIds.push(id);

    let alert = alertMap.get(id);
    if (!alert) {
      try {
        alert = await fetchAlertByIdApi(id);
        alertMap.set(id, alert);
      } catch {
        // Ignore fetch failure
      }
    }

    if (alert?.isUnderMaintenance && alert.binId) {
      try {
        await toggleAlertMaintenanceApi(id, false, alert);
      } catch (err) {
        failedRestorationIds.push(id);
        console.error(
          `Failed to restore bin operational status for resolved alert ${id}:`,
          err,
        );
      }
    }
  }

  notifyAlertsUpdated();
  return {
    count: verifiedResolvedIds.length,
    resolvedIds: verifiedResolvedIds,
    failedRestorationIds,
  };
}

export async function resolveAlertApi(
  id: string,
  resolutionNotes = "Resolved by Operations Administrator",
  existingAlert?: AlertItem | null,
): Promise<AlertItem> {
  const targetAlert =
    existingAlert || inMemoryAlerts.find((a) => a.id === id) || null;

  if (isFixtureModeEnabled()) {
    removeLocalAcknowledged(id);
    setLocalMaintenance(id, false);
    notifyAlertsUpdated();
    const index = inMemoryAlerts.findIndex((a) => a.id === id);
    const baseAlert =
      index !== -1
        ? inMemoryAlerts[index]
        : targetAlert || {
            id,
            severity: "INFO" as const,
            sourceType: "SMARTBIN" as const,
            source: "SmartBin Device",
            subSource: "DEV-ONLINE",
            title: "System Alert",
            description: "Alert marked as resolved.",
            timestamp: "Just now",
            createdAt: new Date().toISOString(),
            status: "NEW" as const,
          };

    const updated: AlertItem = {
      ...baseAlert,
      status: "RESOLVED",
      resolutionNotes,
      resolvedAt: new Date().toISOString(),
      isUnderMaintenance: false,
    };

    if (index !== -1) {
      inMemoryAlerts[index] = updated;
    } else {
      inMemoryAlerts.unshift(updated);
    }

    return updated;
  }

  const res = await authenticatedFetch(`/alerts/${id}/resolve`, {
    method: "PATCH",
    body: JSON.stringify({
      resolutionNotes,
      isResolved: true,
    }),
  });
  if (!res.ok) {
    const errorMsg = await extractErrorMessage(
      res,
      `Failed to resolve alert ${id}`,
    );
    throw new Error(errorMsg);
  }

  // Clear local acknowledgment state on verified successful resolution
  removeLocalAcknowledged(id);
  notifyAlertsUpdated();

  // If this alert placed a smart bin under maintenance, automatically restore its operational status.
  // Restoration is a secondary follow-up: if restoring the bin fails, log the failure and preserve
  // the bin's maintenance state without reporting the already-successful alert resolution as failed.
  let maintenanceRestored = false;
  if (targetAlert?.isUnderMaintenance && targetAlert.binId) {
    try {
      await toggleAlertMaintenanceApi(id, false, targetAlert);
      maintenanceRestored = true;
    } catch (err) {
      console.error(
        `Alert ${id} was resolved, but failed to restore bin ${targetAlert.binId} operational status:`,
        err,
      );
    }
  }

  const json = await res.json().catch(() => null);
  const normalized = normalizeAlertItem(
    (json && (json.data ?? json)) || { id, status: "RESOLVED" },
  );
  return {
    ...normalized,
    status: "RESOLVED",
    resolvedAt: normalized.resolvedAt || new Date().toISOString(),
    resolutionNotes: normalized.resolutionNotes || resolutionNotes,
    isUnderMaintenance: targetAlert?.isUnderMaintenance
      ? !maintenanceRestored
      : false,
  };
}

export async function assignTechnicianApi(
  alertId: string,
  technicianId: string,
  taskNote?: string,
  existingAlert?: AlertItem | null,
): Promise<AlertItem> {
  if (isFixtureModeEnabled()) {
    const tech = inMemoryTechnicians.find((t) => t.id === technicianId) ||
      INITIAL_MOCK_TECHNICIANS.find((t) => t.id === technicianId) || {
        id: technicianId,
        name: "Field Technician",
        role: "IoT Field Engineer",
        phone: "+855 12 345 678",
        status: "ASSIGNED: ACTIVE",
        statusType: "onsite" as const,
        avatar:
          "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=120&auto=format&fit=crop&q=80",
      };

    const alertIndex = inMemoryAlerts.findIndex((a) => a.id === alertId);
    const baseAlert =
      alertIndex !== -1
        ? inMemoryAlerts[alertIndex]
        : existingAlert || {
            id: alertId,
            severity: "WARNING" as const,
            sourceType: "SMARTBIN" as const,
            source: "SmartBin Device",
            subSource: "DEV-ONLINE",
            title: "Field Service Incident",
            description:
              taskNote || "Technician dispatched to investigate alert.",
            timestamp: "Just now",
            createdAt: new Date().toISOString(),
            status: "NEW" as const,
          };

    const updated: AlertItem = {
      ...baseAlert,
      assignedTechnicianId: tech.id,
      assignedTechnician: tech,
      status: baseAlert.status === "NEW" ? "ACK" : baseAlert.status,
    };

    if (alertIndex !== -1) {
      inMemoryAlerts[alertIndex] = updated;
    } else {
      inMemoryAlerts.unshift(updated);
    }

    return updated;
  }

  const res = await authenticatedFetch(`/alerts/${alertId}/assign`, {
    method: "POST",
    body: JSON.stringify({ technicianId, taskNote }),
  });
  if (!res.ok) {
    const errorMsg = await extractErrorMessage(
      res,
      `Failed to assign technician for alert ${alertId}`,
    );
    throw new Error(errorMsg);
  }

  const json = await res.json();
  return normalizeAlertItem(json.data ?? json);
}

export async function createAlertApi(
  payload: CreateAlertPayload,
): Promise<AlertItem> {
  const backendPayload = {
    binId: payload.binId || undefined,
    type: payload.type || "DAMAGE_REPORTED",
    message:
      payload.message ||
      payload.description ||
      payload.title ||
      "Manual incident recorded",
    severity: mapSeverityToBackend(payload.severity),
  };

  if (isFixtureModeEnabled()) {
    const uniqueSuffix = Math.random().toString(36).slice(2, 8);
    const newAlert: AlertItem = {
      id: `alert-${Date.now()}-${uniqueSuffix}`,
      severity: payload.severity,
      sourceType: payload.sourceType || "SMARTBIN",
      source: payload.source || "SmartBin Device",
      subSource:
        payload.subSource ||
        (payload.binId
          ? `BIN-${payload.binId.slice(0, 8)}`
          : `DEV-${Math.floor(Math.random() * 9000 + 1000)}`),
      title:
        payload.title ||
        (payload.type ? formatAlertType(payload.type) : "SmartBin Incident"),
      description:
        payload.message || payload.description || "Manual incident recorded.",
      timestamp: "Just now",
      createdAt: new Date().toISOString(),
      status: "NEW",
      latitude: payload.latitude ?? 11.5564,
      longitude: payload.longitude ?? 104.9282,
      locationName: payload.locationName || "Phnom Penh Central Area",
      telemetrySnapshot: {
        lastPing: "Just now",
      },
    };

    inMemoryAlerts = [
      newAlert,
      ...inMemoryAlerts.filter((a) => a.id !== newAlert.id),
    ];
    notifyAlertsUpdated();
    return newAlert;
  }

  const res = await authenticatedFetch("/alerts", {
    method: "POST",
    body: JSON.stringify(backendPayload),
  });
  if (!res.ok) {
    const errorMsg = await extractErrorMessage(res, "Failed to create alert");
    throw new Error(errorMsg);
  }

  notifyAlertsUpdated();
  const json = await res.json();
  return normalizeAlertItem(json.data ?? json);
}

export async function toggleAlertMaintenanceApi(
  id: string,
  isMaintenance: boolean,
  alert?: AlertItem | null,
): Promise<AlertItem> {
  const existing = alert || inMemoryAlerts.find((a) => a.id === id);
  const isSmartBin =
    !existing?.sourceType || existing.sourceType === "SMARTBIN";
  const targetBinId = isSmartBin
    ? existing?.binId ||
      (alert as (AlertItem & { bin?: { id?: string } }) | null | undefined)?.bin
        ?.id ||
      null
    : null;

  if (isFixtureModeEnabled()) {
    setLocalMaintenance(id, isMaintenance);
    inMemoryAlerts = inMemoryAlerts.map((a) =>
      a.id === id ? { ...a, isUnderMaintenance: isMaintenance } : a,
    );

    if (existing) {
      return {
        ...existing,
        isUnderMaintenance: isMaintenance,
      };
    }

    return normalizeAlertItem({
      id,
      binId: targetBinId,
      isUnderMaintenance: isMaintenance,
    });
  }

  if (targetBinId) {
    let targetStatus: BinStatusEnum | string = BinStatusEnum.MAINTENANCE;

    if (!isMaintenance) {
      try {
        const bin = await fetchBinByIdApi(targetBinId);
        targetStatus = recomputeOperationalStatus(bin);
      } catch {
        if (existing?.telemetrySnapshot) {
          const snap = existing.telemetrySnapshot;
          if (snap.fillLevelPct == null) {
            targetStatus = BinStatusEnum.OFFLINE;
          } else if (snap.fillLevelPct >= 90) {
            targetStatus = BinStatusEnum.FULL;
          } else if (snap.fillLevelPct >= 80) {
            targetStatus = BinStatusEnum.WARNING;
          } else {
            targetStatus = BinStatusEnum.AVAILABLE;
          }
        } else {
          targetStatus = BinStatusEnum.AVAILABLE;
        }
      }
    }

    const res = await authenticatedFetch(`/bins/${targetBinId}/status`, {
      method: "PATCH",
      body: JSON.stringify({
        status: targetStatus,
      }),
    });

    if (!res.ok) {
      const errorMsg = await extractErrorMessage(
        res,
        `Failed to update maintenance mode for bin ${targetBinId}`,
      );
      throw new Error(errorMsg);
    }
  }

  // Commit local state after confirmation
  setLocalMaintenance(id, isMaintenance);
  inMemoryAlerts = inMemoryAlerts.map((a) =>
    a.id === id ? { ...a, isUnderMaintenance: isMaintenance } : a,
  );

  return {
    ...(existing || normalizeAlertItem({ id, binId: targetBinId })),
    isUnderMaintenance: isMaintenance,
  };
}
