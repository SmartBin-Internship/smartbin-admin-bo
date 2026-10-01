import { BinStatusEnum, SmartBinRecord } from "@/services/bin.service";
import { BinUpdatedPayload } from "@/services/websocket.service";
import { MapBin } from "@/services/dashboard.service";

/**
 * Buffers a WebSocket bin update event into the pending queue.
 * Retains the newest valid event per bin based on `recordedAt` timestamp,
 * preventing older out-of-order events from overwriting newer buffered events.
 *
 * @param queue    The live `pendingSocketEvents` Map (keyed by binId).
 * @param payload  The incoming `BinUpdatedPayload` from the WebSocket.
 */
export function queueSocketEvent(
  queue: Map<string, BinUpdatedPayload>,
  payload: BinUpdatedPayload,
): void {
  if (!payload?.binId) return;

  const existing = queue.get(payload.binId);
  if (!existing) {
    queue.set(payload.binId, payload);
    return;
  }

  const newTime = payload.recordedAt
    ? new Date(payload.recordedAt).getTime()
    : Infinity;
  const existingTime = existing.recordedAt
    ? new Date(existing.recordedAt).getTime()
    : 0;

  const validNewTime = isNaN(newTime) ? -Infinity : newTime;
  const validExistingTime = isNaN(existingTime) ? -Infinity : existingTime;

  if (validNewTime < validExistingTime) {
    return;
  }

  queue.set(payload.binId, payload);
}

/**
 * Merges queued WebSocket events (buffered while an HTTP fetch was in-flight)
 * into a freshly-received HTTP snapshot using a "newer-wins" policy keyed on
 * `recordedAt`.  Clears the queue after merging.
 *
 * Call this at the end of every `fetchBins` invocation, immediately before
 * committing the result to state, to ensure that telemetry events that arrived
 * during the reload are not silently overwritten by the stale HTTP response.
 *
 * @param bins   The HTTP snapshot as returned by the API.
 * @param queue  The live `pendingSocketEvents` Map (keyed by binId).
 *               The map is cleared in-place after merging.
 * @returns      The merged bin list with fresher socket telemetry applied.
 */
export function mergeSocketEventsIntoSnapshot(
  bins: SmartBinRecord[],
  queue: Map<string, BinUpdatedPayload>,
): SmartBinRecord[] {
  if (queue.size === 0) return bins;

  const merged = bins.map((bin) => {
    const evt = queue.get(bin.id);
    if (!evt) return bin;

    const evtTime = evt.recordedAt
      ? new Date(evt.recordedAt).getTime()
      : Infinity; // event has no timestamp → always prefer it
    const binTime = bin.status?.recordedAt
      ? new Date(bin.status.recordedAt).getTime()
      : 0;

    const validEvtTime = isNaN(evtTime) ? -Infinity : evtTime;
    const validBinTime = isNaN(binTime) ? 0 : binTime;

    if (validEvtTime >= validBinTime) {
      return {
        ...bin,
        status: {
          ...(bin.status ?? {
            id: `status-${bin.id}`,
            binId: bin.id,
            fillLevelPct: 0,
            status: BinStatusEnum.AVAILABLE,
            recordedAt: null,
            batteryPct: null,
            rssi: null,
            snr: null,
            lastCollectedAt: null,
          }),
          fillLevelPct:
            typeof evt.fillLevelPct === "number"
              ? evt.fillLevelPct
              : (bin.status?.fillLevelPct ?? 0),
          batteryPct:
            evt.batteryPct !== undefined && evt.batteryPct !== null
              ? evt.batteryPct
              : bin.status?.batteryPct,
          status: evt.status as BinStatusEnum,
          recordedAt: evt.recordedAt || new Date().toISOString(),
        },
      };
    }
    return bin;
  });

  queue.clear();
  return merged;
}

/**
 * Merges queued WebSocket events (buffered while an HTTP fetch was in-flight)
 * into a freshly-received or prior MapBin snapshot (for dashboard map views)
 * using a "newer-wins" policy keyed on `recordedAt`. Clears the queue after merging.
 *
 * @param bins   The MapBin snapshot.
 * @param queue  The live `pendingSocketEvents` Map (keyed by binId).
 *               The map is cleared in-place after merging.
 * @returns      The merged MapBin list with fresher socket telemetry applied.
 */
export function mergeMapSocketEventsIntoSnapshot(
  bins: MapBin[],
  queue: Map<string, BinUpdatedPayload>,
): MapBin[] {
  if (queue.size === 0) return bins;

  const merged = bins.map((bin) => {
    const evt = queue.get(bin.id);
    if (!evt) return bin;

    const evtTime = evt.recordedAt
      ? new Date(evt.recordedAt).getTime()
      : Infinity;
    const binTime = bin.recordedAt ? new Date(bin.recordedAt).getTime() : 0;

    const validEvtTime = isNaN(evtTime) ? -Infinity : evtTime;
    const validBinTime = isNaN(binTime) ? 0 : binTime;

    if (validEvtTime >= validBinTime) {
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

  queue.clear();
  return merged;
}

/**
 * Recomputes the real operational status of a bin from its fill telemetry and threshold settings.
 * Used when exiting maintenance mode or restoring bin status to prevent suppressing critical/warning alert states.
 */
export function recomputeOperationalStatus(bin: SmartBinRecord): BinStatusEnum {
  if (
    !bin.status?.status ||
    bin.status.status === BinStatusEnum.OFFLINE ||
    bin.status.fillLevelPct == null
  ) {
    return BinStatusEnum.OFFLINE;
  }

  const fillPct = bin.status.fillLevelPct;
  const critical = bin.criticalThreshold ?? 90;
  const warning = bin.warningThreshold ?? 80;

  if (fillPct >= critical) {
    return BinStatusEnum.FULL;
  }
  if (fillPct >= warning) {
    return BinStatusEnum.WARNING;
  }
  return BinStatusEnum.AVAILABLE;
}

/**
 * Derives the active operational status of a bin, respecting maintenance, offline,
 * and dynamically evaluating fill level against critical and warning thresholds.
 * Aligns frontend SmartBin views with backend DashboardService status derivation.
 */
export function deriveOperationalStatus(bin: SmartBinRecord): BinStatusEnum {
  if (!bin.status?.status || bin.status.status === BinStatusEnum.OFFLINE) {
    return BinStatusEnum.OFFLINE;
  }
  if (bin.status.status === BinStatusEnum.MAINTENANCE) {
    return BinStatusEnum.MAINTENANCE;
  }

  // Evaluate telemetry staleness: >= 30 mins inactive -> OFFLINE, >= 15 mins inactive -> WARNING
  if (bin.status.recordedAt) {
    const rec = new Date(bin.status.recordedAt);
    if (!isNaN(rec.getTime())) {
      const elapsedMs = Date.now() - rec.getTime();
      if (elapsedMs >= 30 * 60 * 1000) {
        return BinStatusEnum.OFFLINE;
      }
      if (
        elapsedMs >= 15 * 60 * 1000 &&
        bin.status.status === BinStatusEnum.AVAILABLE
      ) {
        return BinStatusEnum.WARNING;
      }
    }
  }

  const fillPct = bin.status.fillLevelPct;
  if (fillPct == null) {
    return bin.status.status;
  }

  const critical = bin.criticalThreshold ?? 90;
  const warning = bin.warningThreshold ?? 80;

  if (bin.status.status === BinStatusEnum.FULL || fillPct >= critical) {
    return BinStatusEnum.FULL;
  }
  if (bin.status.status === BinStatusEnum.WARNING || fillPct >= warning) {
    return BinStatusEnum.WARNING;
  }
  return BinStatusEnum.AVAILABLE;
}

/**
 * Derives the operational status of a MapBin record on the dashboard,
 * taking into account fill level thresholds and the inactivity staleness policy:
 * - Inactive >= 30 mins -> 'offline'
 * - Inactive >= 15 mins (and 'available' or 'online') -> 'warning'
 * - maintenance / disabled / inactive / under_repair -> 'maintenance'
 * - fillLevelPct >= 90 (or 'full') -> 'full'
 * - fillLevelPct >= 80 (or 'warning') -> 'warning'
 * - otherwise -> 'available'
 */
export function deriveMapBinStatus(
  bin: {
    status?: string | null;
    recordedAt?: string | null;
    fillLevelPct?: number | null;
  },
  now: number = Date.now(),
):
  | "available"
  | "warning"
  | "full"
  | "offline"
  | "unprovisioned"
  | "maintenance" {
  const rawStatus = (bin.status || "").toLowerCase().trim();

  if (!rawStatus || rawStatus === "offline" || rawStatus === "no_signal") {
    return "offline";
  }
  if (
    rawStatus === "unprovisioned" ||
    rawStatus === "pending" ||
    rawStatus === "not_provisioned"
  ) {
    return "unprovisioned";
  }
  // Explicitly non-operational statuses must not fall through to 'available'
  if (
    rawStatus === "maintenance" ||
    rawStatus === "disabled" ||
    rawStatus === "inactive" ||
    rawStatus === "under_repair"
  ) {
    return "maintenance";
  }

  // Staleness policy evaluation
  if (bin.recordedAt) {
    const rec = new Date(bin.recordedAt);
    if (!isNaN(rec.getTime())) {
      const elapsedMs = now - rec.getTime();
      if (elapsedMs >= 30 * 60 * 1000) {
        return "offline";
      }
      if (
        elapsedMs >= 15 * 60 * 1000 &&
        (rawStatus === "available" || rawStatus === "online" || !rawStatus)
      ) {
        return "warning";
      }
    }
  }

  const fillPct = bin.fillLevelPct;
  if (rawStatus === "full" || (fillPct != null && fillPct >= 90)) {
    return "full";
  }
  if (rawStatus === "warning" || (fillPct != null && fillPct >= 80)) {
    return "warning";
  }
  return "available";
}

export function formatRelativeTime(dateString?: string | null): string {
  if (!dateString) return "No heartbeat";
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return "Unknown";

  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);

  if (diffSec < 45) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min${diffMin > 1 ? "s" : ""} ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hr${diffHr > 1 ? "s" : ""} ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay} day${diffDay > 1 ? "s" : ""} ago`;
}

export function getStatusBadgeStyle(status: string | BinStatusEnum): {
  label: string;
  className: string;
  dotColor: string;
} {
  switch (status) {
    case BinStatusEnum.AVAILABLE:
    case "Online":
    case "online":
      return {
        label: "Online",
        className:
          "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60",
        dotColor: "bg-emerald-500",
      };
    case BinStatusEnum.WARNING:
      return {
        label: "Warning",
        className:
          "bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60",
        dotColor: "bg-amber-500",
      };
    case BinStatusEnum.FULL:
      return {
        label: "Critical (Full)",
        className:
          "bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/60",
        dotColor: "bg-rose-500 animate-pulse",
      };
    case BinStatusEnum.MAINTENANCE:
    case "Maintenance":
      return {
        label: "Maintenance",
        className:
          "bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800/60",
        dotColor: "bg-purple-500",
      };
    case BinStatusEnum.OFFLINE:
    case "Offline":
    default:
      return {
        label: "Offline",
        className:
          "bg-zinc-100 text-zinc-700 border border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700",
        dotColor: "bg-zinc-400",
      };
  }
}

export function getFillLevelColor(fillPct: number): {
  barClass: string;
  textClass: string;
  badgeBg: string;
} {
  if (fillPct >= 90) {
    return {
      barClass: "bg-rose-500 dark:bg-rose-400",
      textClass: "text-rose-600 dark:text-rose-400 font-bold",
      badgeBg:
        "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300",
    };
  }
  if (fillPct >= 70) {
    return {
      barClass: "bg-amber-500 dark:bg-amber-400",
      textClass: "text-amber-600 dark:text-amber-400 font-bold",
      badgeBg:
        "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300",
    };
  }
  return {
    barClass: "bg-emerald-500 dark:bg-emerald-400",
    textClass: "text-emerald-600 dark:text-emerald-400 font-medium",
    badgeBg:
      "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300",
  };
}

export function getBatteryIconStyle(pct: number | null | undefined): {
  colorClass: string;
} {
  if (pct == null) return { colorClass: "text-zinc-400" };
  if (pct <= 20)
    return { colorClass: "text-rose-500 dark:text-rose-400 font-semibold" };
  if (pct <= 50) return { colorClass: "text-amber-500 dark:text-amber-400" };
  return { colorClass: "text-emerald-500 dark:text-emerald-400" };
}
