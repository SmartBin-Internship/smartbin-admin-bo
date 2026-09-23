/**
 * Alert Dismissal Management Utilities
 *
 * Scopes dismissed alert state by authenticated user and tenant/district,
 * resets on account changes, prunes expired entries (24h TTL), and cleans
 * up legacy browser-global storage keys.
 */

export const LEGACY_DISMISSED_ALERTS_KEY = "smartbin_dismissed_alert_ids";
export const DISMISSED_ALERTS_PREFIX = "smartbin_dismissed_alerts";
export const DEFAULT_DISMISSAL_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export interface DismissedAlertRecord {
  [alertId: string]: number; // alertId -> unix timestamp (ms) when dismissed
}

/**
 * Returns a storage key scoped by authenticated user ID/email and tenant/district.
 * E.g., "smartbin_dismissed_alerts:usr_123:khan_chamkarmon"
 */
export function getDismissedAlertsStorageKey(
  userId?: string | null,
  district?: string | null,
): string {
  const normalizedUser = userId && userId.trim() ? userId.trim() : "anonymous";
  const normalizedDistrict =
    district && district.trim()
      ? district.trim().toLowerCase().replace(/\s+/g, "_")
      : "all";
  return `${DISMISSED_ALERTS_PREFIX}:${normalizedUser}:${normalizedDistrict}`;
}

/**
 * Safely removes any legacy browser-global dismissal key.
 */
export function cleanupLegacyDismissedAlerts(): void {
  if (typeof window === "undefined") return;
  try {
    if (window.localStorage.getItem(LEGACY_DISMISSED_ALERTS_KEY)) {
      window.localStorage.removeItem(LEGACY_DISMISSED_ALERTS_KEY);
    }
  } catch {
    // Storage access blocked or unavailable
  }
}

/**
 * Loads dismissed alert IDs for a specific user and tenant/district.
 * Prunes expired entries based on TTL (default 24h).
 * Also purges any legacy browser-global key.
 */
export function loadScopedDismissedAlertIds(
  userId?: string | null,
  district?: string | null,
  ttlMs = DEFAULT_DISMISSAL_TTL_MS,
): Set<string> {
  if (typeof window === "undefined") return new Set();

  cleanupLegacyDismissedAlerts();

  // If unauthenticated or no valid user identity, do not load persisted dismissals
  if (!userId || !userId.trim()) {
    return new Set();
  }

  const key = getDismissedAlertsStorageKey(userId, district);
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return new Set();

    const parsed = JSON.parse(raw);
    const now = Date.now();
    const validIds = new Set<string>();
    const updatedRecord: DismissedAlertRecord = {};
    let needsResave = false;

    if (Array.isArray(parsed)) {
      // Migrate legacy string array to timestamped map
      for (const id of parsed) {
        if (typeof id === "string" && id) {
          validIds.add(id);
          updatedRecord[id] = now;
        }
      }
      needsResave = true;
    } else if (parsed && typeof parsed === "object") {
      for (const [id, timestamp] of Object.entries(
        parsed as Record<string, unknown>,
      )) {
        if (typeof timestamp === "number") {
          if (now - timestamp < ttlMs) {
            validIds.add(id);
            updatedRecord[id] = timestamp;
          } else {
            // Expired entry
            needsResave = true;
          }
        } else {
          needsResave = true;
        }
      }
    }

    if (needsResave) {
      if (Object.keys(updatedRecord).length > 0) {
        window.localStorage.setItem(key, JSON.stringify(updatedRecord));
      } else {
        window.localStorage.removeItem(key);
      }
    }

    return validIds;
  } catch {
    return new Set();
  }
}

/**
 * Saves a dismissed alert ID with the current timestamp, scoped by user and district.
 * Returns the updated Set of active, non-expired dismissed alert IDs.
 */
export function saveScopedDismissedAlert(
  alertId: string,
  userId?: string | null,
  district?: string | null,
  ttlMs = DEFAULT_DISMISSAL_TTL_MS,
): Set<string> {
  if (typeof window === "undefined" || !userId || !userId.trim()) {
    return new Set([alertId]);
  }

  cleanupLegacyDismissedAlerts();

  const key = getDismissedAlertsStorageKey(userId, district);
  try {
    const raw = window.localStorage.getItem(key);
    let record: DismissedAlertRecord = {};
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          record = parsed as DismissedAlertRecord;
        }
      } catch {
        record = {};
      }
    }

    const now = Date.now();
    const updatedRecord: DismissedAlertRecord = {};
    const validIds = new Set<string>();

    // Retain only valid non-expired items
    for (const [id, timestamp] of Object.entries(record)) {
      if (typeof timestamp === "number" && now - timestamp < ttlMs) {
        updatedRecord[id] = timestamp;
        validIds.add(id);
      }
    }

    // Add / update new dismissal
    updatedRecord[alertId] = now;
    validIds.add(alertId);

    window.localStorage.setItem(key, JSON.stringify(updatedRecord));
    return validIds;
  } catch {
    return new Set([alertId]);
  }
}

/**
 * Clears all dismissed alerts for the given user and district.
 */
export function clearScopedDismissedAlerts(
  userId?: string | null,
  district?: string | null,
): void {
  if (typeof window === "undefined" || !userId || !userId.trim()) return;

  const key = getDismissedAlertsStorageKey(userId, district);
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Storage access blocked or unavailable
  }
}

/**
 * Restores a single dismissed alert by removing it from the scoped record.
 */
export function restoreScopedDismissedAlert(
  alertId: string,
  userId?: string | null,
  district?: string | null,
  ttlMs = DEFAULT_DISMISSAL_TTL_MS,
): Set<string> {
  if (typeof window === "undefined" || !userId || !userId.trim()) {
    return new Set();
  }

  const key = getDismissedAlertsStorageKey(userId, district);
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return new Set();

    const record = JSON.parse(raw) as DismissedAlertRecord;
    const now = Date.now();
    const updatedRecord: DismissedAlertRecord = {};
    const validIds = new Set<string>();

    for (const [id, timestamp] of Object.entries(record)) {
      if (
        id !== alertId &&
        typeof timestamp === "number" &&
        now - timestamp < ttlMs
      ) {
        updatedRecord[id] = timestamp;
        validIds.add(id);
      }
    }

    if (Object.keys(updatedRecord).length > 0) {
      window.localStorage.setItem(key, JSON.stringify(updatedRecord));
    } else {
      window.localStorage.removeItem(key);
    }

    return validIds;
  } catch {
    return new Set();
  }
}

/**
 * Loads the raw timestamp records map for active dismissed alerts.
 */
export function getScopedDismissedRecords(
  userId?: string | null,
  district?: string | null,
  ttlMs = DEFAULT_DISMISSAL_TTL_MS,
): DismissedAlertRecord {
  if (typeof window === "undefined" || !userId || !userId.trim()) {
    return {};
  }

  const key = getDismissedAlertsStorageKey(userId, district);
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return {};

    const parsed = JSON.parse(raw);
    const now = Date.now();
    const activeRecords: DismissedAlertRecord = {};

    if (Array.isArray(parsed)) {
      for (const id of parsed) {
        if (typeof id === "string" && id) {
          activeRecords[id] = now;
        }
      }
    } else if (parsed && typeof parsed === "object") {
      for (const [id, timestamp] of Object.entries(
        parsed as Record<string, unknown>,
      )) {
        if (typeof timestamp === "number" && now - timestamp < ttlMs) {
          activeRecords[id] = timestamp;
        }
      }
    }

    return activeRecords;
  } catch {
    return {};
  }
}
