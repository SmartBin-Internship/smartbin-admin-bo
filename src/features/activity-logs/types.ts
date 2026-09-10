export interface ActionBadgeConfig {
  label: string;
  badgeClass: string;
}

export interface ResourceBadgeConfig {
  label: string;
  iconName: string;
  badgeClass: string;
}

export const ACTION_CONFIG: Record<string, ActionBadgeConfig> = {
  CREATE: {
    label: "Create",
    badgeClass:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800",
  },
  UPDATE: {
    label: "Update",
    badgeClass:
      "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-800",
  },
  DELETE: {
    label: "Delete",
    badgeClass:
      "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800",
  },
  STATUS_CHANGE: {
    label: "Status Change",
    badgeClass:
      "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800",
  },
  ASSIGN: {
    label: "Assign",
    badgeClass:
      "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-400 dark:border-indigo-800",
  },
  UNASSIGN: {
    label: "Unassign",
    badgeClass:
      "bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700",
  },
  ACKNOWLEDGE: {
    label: "Acknowledge",
    badgeClass:
      "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-400 dark:border-purple-800",
  },
  RESOLVE: {
    label: "Resolve",
    badgeClass:
      "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/40 dark:text-teal-400 dark:border-teal-800",
  },
  BULK_RESOLVE: {
    label: "Bulk Resolve",
    badgeClass:
      "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/40 dark:text-teal-400 dark:border-teal-800",
  },
  BATCH_ACK: {
    label: "Batch Ack",
    badgeClass:
      "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-400 dark:border-purple-800",
  },
  LOGIN: {
    label: "Sign In",
    badgeClass:
      "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-400 dark:border-sky-800",
  },
  LOGOUT: {
    label: "Sign Out",
    badgeClass:
      "bg-zinc-100 text-zinc-600 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700",
  },
  EXPORT: {
    label: "Export",
    badgeClass:
      "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/40 dark:text-violet-400 dark:border-violet-800",
  },
  SIMULATE: {
    label: "Simulate",
    badgeClass:
      "bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/40 dark:text-orange-400 dark:border-orange-800",
  },
};

export const RESOURCE_CONFIG: Record<
  string,
  { label: string; badgeClass: string }
> = {
  bins: {
    label: "SmartBins",
    badgeClass:
      "bg-blue-50 text-blue-700 dark:bg-blue-950/30 dark:text-blue-400",
  },
  gateways: {
    label: "Gateways",
    badgeClass:
      "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400",
  },
  alerts: {
    label: "Alerts",
    badgeClass:
      "bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-400",
  },
  maintenance_requests: {
    label: "Maintenance",
    badgeClass:
      "bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400",
  },
  users: {
    label: "Users",
    badgeClass:
      "bg-purple-50 text-purple-700 dark:bg-purple-950/30 dark:text-purple-400",
  },
  collectors: {
    label: "Collectors",
    badgeClass:
      "bg-cyan-50 text-cyan-700 dark:bg-cyan-950/30 dark:text-cyan-400",
  },
  cms: {
    label: "CMS Content",
    badgeClass:
      "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/30 dark:text-indigo-400",
  },
  auth: {
    label: "Authentication",
    badgeClass: "bg-sky-50 text-sky-700 dark:bg-sky-950/30 dark:text-sky-400",
  },
  system: {
    label: "System",
    badgeClass: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  },
};

/**
 * Checks if an activity log represents a high-impact / critical operation
 * Single-pass check to prevent double-counting across actions and resources.
 */
export function isHighImpactLog(log: {
  action: string;
  resource?: string;
}): boolean {
  if (!log || !log.action) return false;
  const action = log.action.toUpperCase();
  const resource = log.resource?.toLowerCase();

  // Any DELETE, ASSIGN, or UNASSIGN action
  if (action === "DELETE" || action === "ASSIGN" || action === "UNASSIGN") {
    return true;
  }

  // System resource modifications (e.g., system UPDATE, ChirpStack/settings changes)
  if (resource === "system" && action !== "LOGIN" && action !== "LOGOUT") {
    return true;
  }

  // User management status changes and account modifications
  if (
    (resource === "users" || resource === "user") &&
    (action === "STATUS_CHANGE" || action === "DELETE")
  ) {
    return true;
  }

  // Standalone STATUS_CHANGE action
  if (action === "STATUS_CHANGE") {
    return true;
  }

  return false;
}

/**
 * Check if a timestamp occurred on today's date in the user's local timezone
 */
export function isCreatedToday(createdAt?: string | null): boolean {
  if (!createdAt) return false;
  const d = new Date(createdAt);
  if (isNaN(d.getTime())) return false;
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

/**
 * Get ISO string representing local start of today (00:00:00.000)
 */
export function getLocalTodayStartISO(): string {
  const now = new Date();
  return new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    0,
    0,
    0,
    0,
  ).toISOString();
}

/**
 * Get ISO string representing local end of today (23:59:59.999)
 */
export function getLocalTodayEndISO(): string {
  const now = new Date();
  return new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    23,
    59,
    59,
    999,
  ).toISOString();
}

/**
 * Converts an ISO string into local YYYY-MM-DD format for <input type="date">
 */
export function toLocalDateInputValue(isoString?: string): string {
  if (!isoString) return "";
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Converts local YYYY-MM-DD input value to start of day ISO string
 */
export function fromLocalDateInputStart(val: string): string {
  if (!val) return "";
  const [y, m, d] = val.split("-").map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0).toISOString();
}

/**
 * Converts local YYYY-MM-DD input value to end of day ISO string
 */
export function fromLocalDateInputEnd(val: string): string {
  if (!val) return "";
  const [y, m, d] = val.split("-").map(Number);
  return new Date(y, m - 1, d, 23, 59, 59, 999).toISOString();
}
