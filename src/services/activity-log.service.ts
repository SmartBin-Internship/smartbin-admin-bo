import { authenticatedFetch } from "./api";

export type ActivityStatus = "SUCCESS" | "FAILED";

export type ActivityActionType =
  | "CREATE"
  | "UPDATE"
  | "DELETE"
  | "STATUS_CHANGE"
  | "ASSIGN"
  | "UNASSIGN"
  | "ACKNOWLEDGE"
  | "RESOLVE"
  | "BULK_RESOLVE"
  | "BATCH_ACK"
  | "LOGIN"
  | "LOGOUT"
  | "EXPORT"
  | "SIMULATE"
  | string;

export type ActivityResourceType =
  | "bins"
  | "gateways"
  | "alerts"
  | "maintenance_requests"
  | "users"
  | "collectors"
  | "cms"
  | "auth"
  | "system"
  | string;

export interface ActivityLogRecord {
  id: string;
  userId?: string | null;
  userName?: string | null;
  userEmail?: string | null;
  userRole?: string | null;
  action: ActivityActionType;
  resource: ActivityResourceType;
  resourceId?: string | null;
  district?: string | null;
  details?: string | null;
  metadata?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  status: ActivityStatus;
  errorMessage?: string | null;
  createdAt: string;
}

export interface ActivityLogPaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PaginatedActivityLogsResponse {
  data: ActivityLogRecord[];
  meta: ActivityLogPaginationMeta;
}

export interface ActivityLogStats {
  totalLogs: number;
  successfulLogs: number;
  failedLogs: number;
  logsToday: number;
  activeAdminsToday?: number;
  activeAdminNames?: string[];
  highImpactActionsCount?: number;
  byResource: Record<string, number>;
  byAction: Record<string, number>;
}

export interface QueryActivityLogsParams {
  page?: number;
  limit?: number;
  search?: string;
  userId?: string;
  resource?: string;
  action?: string;
  status?: ActivityStatus;
  district?: string;
  startDate?: string;
  endDate?: string;
  sortBy?: "createdAt" | "action" | "resource" | "userName";
  sortOrder?: "ASC" | "DESC";
}

export interface ExportActivityLogsParams extends QueryActivityLogsParams {
  format?: "csv" | "json";
}

/**
 * Builds standard URL search params string omitting empty/nullish values
 */
export function buildQueryParams<T extends object>(params: T): string {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      searchParams.append(key, String(value));
    }
  });
  const qs = searchParams.toString();
  return qs ? `?${qs}` : "";
}

/**
 * Fetch paginated activity audit logs
 */
export async function fetchActivityLogs(
  params: QueryActivityLogsParams = {},
): Promise<PaginatedActivityLogsResponse> {
  const queryStr = buildQueryParams(params);
  const res = await authenticatedFetch(`/activity-logs${queryStr}`);

  if (!res.ok) {
    const errorData = await res
      .json()
      .catch(() => ({ message: "Failed to fetch activity logs" }));
    const errorMsg = Array.isArray(errorData.message)
      ? errorData.message.join(", ")
      : errorData.message || "Failed to fetch activity logs";
    throw new Error(errorMsg);
  }

  const json = await res.json();

  // Case 1: Wrapped by NestJS ResponseInterceptor: { success, data: { data: [...], meta: { ... } } }
  if (json && json.data && Array.isArray(json.data.data)) {
    return {
      data: json.data.data,
      meta: json.data.meta || {
        total: json.data.data.length,
        page: params.page || 1,
        limit: params.limit || 20,
        totalPages:
          Math.ceil(json.data.data.length / (params.limit || 20)) || 1,
      },
    };
  }

  // Case 2: Standard { data: [...], meta: { ... } }
  if (json && Array.isArray(json.data)) {
    return {
      data: json.data,
      meta: json.meta || {
        total: json.data.length,
        page: params.page || 1,
        limit: params.limit || 20,
        totalPages: Math.ceil(json.data.length / (params.limit || 20)) || 1,
      },
    };
  }

  // Case 3: Direct Array response: [...]
  if (Array.isArray(json)) {
    return {
      data: json,
      meta: {
        total: json.length,
        page: params.page || 1,
        limit: params.limit || 20,
        totalPages: Math.ceil(json.length / (params.limit || 20)) || 1,
      },
    };
  }

  // Fallback: Safe empty result
  return {
    data: [],
    meta: {
      total: 0,
      page: params.page || 1,
      limit: params.limit || 20,
      totalPages: 1,
    },
  };
}

/**
 * Fetch activity logs summary statistics for KPIs
 */
export async function fetchActivityLogStats(): Promise<ActivityLogStats> {
  const res = await authenticatedFetch("/activity-logs/stats");

  if (!res.ok) {
    const errorData = await res
      .json()
      .catch(() => ({ message: "Failed to fetch activity log statistics" }));
    const errorMsg = Array.isArray(errorData.message)
      ? errorData.message.join(", ")
      : errorData.message || "Failed to fetch activity log statistics";
    throw new Error(errorMsg);
  }

  const json = await res.json();
  const raw = json?.data?.data ?? json?.data ?? json ?? {};

  const byAction = raw.byAction || {};
  const byResource = raw.byResource || {};

  // High-impact actions include DELETE, ASSIGN, UNASSIGN, plus system modifications and user STATUS_CHANGE
  const systemModifications =
    Number(raw.systemUpdates || 0) ||
    Math.max(
      0,
      Number(byResource.system || 0) - Number(raw.systemDeletes || 0),
    );
  const userStatusChanges =
    Number(raw.userStatusChanges || 0) || Number(byAction.STATUS_CHANGE || 0);

  const highImpactComputed =
    Number(byAction.DELETE || 0) +
    Number(byAction.UNASSIGN || 0) +
    Number(byAction.ASSIGN || 0) +
    systemModifications +
    userStatusChanges;

  return {
    totalLogs: Number(raw.totalLogs || 0),
    successfulLogs: Number(raw.successfulLogs || 0),
    failedLogs: Number(raw.failedLogs || 0),
    logsToday: Number(raw.logsToday || 0),
    activeAdminsToday:
      raw.activeAdminsToday !== undefined
        ? Number(raw.activeAdminsToday)
        : raw.activeAdmins !== undefined
          ? Number(raw.activeAdmins)
          : undefined,
    activeAdminNames: Array.isArray(raw.activeAdminNames)
      ? raw.activeAdminNames
      : Array.isArray(raw.topAdmins)
        ? raw.topAdmins
        : undefined,
    highImpactActionsCount:
      raw.highImpactActionsCount !== undefined
        ? Number(raw.highImpactActionsCount)
        : raw.criticalActionsCount !== undefined
          ? Number(raw.criticalActionsCount)
          : highImpactComputed,
    byResource: raw.byResource || {},
    byAction,
  };
}

/**
 * Fetch a single activity log record by ID
 */
export async function fetchActivityLogById(
  id: string,
): Promise<ActivityLogRecord> {
  const res = await authenticatedFetch(`/activity-logs/${id}`);

  if (!res.ok) {
    const errorData = await res
      .json()
      .catch(() => ({ message: "Activity log not found" }));
    const errorMsg = Array.isArray(errorData.message)
      ? errorData.message.join(", ")
      : errorData.message || "Activity log not found";
    throw new Error(errorMsg);
  }

  const json = await res.json();
  return json?.data?.data ?? json?.data ?? json;
}

/**
 * Export activity logs to CSV or JSON file and prompt browser download
 */
export async function exportActivityLogsFile(
  params: ExportActivityLogsParams = {},
): Promise<{ filename: string; totalCount?: number }> {
  const format = params.format || "csv";
  const queryStr = buildQueryParams({ ...params, format });
  const res = await authenticatedFetch(`/activity-logs/export${queryStr}`);

  if (!res.ok) {
    const errorData = await res
      .json()
      .catch(() => ({ message: "Failed to export activity logs" }));
    const errorMsg = Array.isArray(errorData.message)
      ? errorData.message.join(", ")
      : errorData.message || "Failed to export activity logs";
    throw new Error(errorMsg);
  }

  // Parse filename from Content-Disposition if present
  const disposition = res.headers.get("Content-Disposition");
  let filename = `activity-logs-${new Date().toISOString().slice(0, 10)}.${format}`;
  if (disposition && disposition.includes("filename=")) {
    const match = disposition.match(/filename=["']?([^"']+)["']?/);
    if (match && match[1]) {
      filename = match[1];
    }
  }

  const countHeader = res.headers.get("X-Total-Count");
  const totalCount = countHeader ? parseInt(countHeader, 10) : undefined;

  const blob = await res.blob();
  if (typeof window !== "undefined") {
    const blobUrl = window.URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = blobUrl;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    window.URL.revokeObjectURL(blobUrl);
  }

  return { filename, totalCount };
}
