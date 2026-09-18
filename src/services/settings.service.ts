import { authenticatedFetch, getApiUrl } from "./api";
export type { PublicMaintenanceResponse } from "@/types/settings.types";
import {
  AllSettingsData,
  ApiResponse,
  PublicMaintenanceResponse,
  SettingCategory,
  SettingCategoryResponse,
  SettingsCategoryMap,
} from "@/types/settings.types";

export const DEFAULT_SETTINGS: SettingsCategoryMap = {
  authentication: {
    passwordMinLength: 8,
    requireUppercase: true,
    requireLowercase: true,
    requireNumbers: true,
    requireSpecialCharacters: false,
    maxLoginAttempts: 20,
    lockoutDurationMinutes: 15,
    sessionTimeoutMinutes: 120,
  },
  notifications: {
    systemEmailNotifications: true,
    adminAlertDigest: true,
    alertDigestFrequency: "daily",
    criticalAlertNotification: true,
    senderDisplayName: "SmartBin System",
  },
  api: {
    enablePublicApi: true,
    apiVersionHeaderRequired: false,
  },
  maintenance: {
    isMaintenanceMode: false,
    maintenanceMessage:
      "The SmartBin platform is currently undergoing scheduled maintenance. Please check back shortly.",
    estimatedEndTime: null,
  },
};

/**
 * Event name dispatched when settings are updated to notify cross-component listeners
 */
export const SETTINGS_UPDATED_EVENT = "smartbin:settings-updated";
export const MAINTENANCE_STATUS_EVENT = "smartbin:maintenance-status-changed";
export const SETTINGS_SYNC_STORAGE_KEY = "smartbin:settings-sync-timestamp";
/**
 * Typed error thrown when the server rejects a PATCH with HTTP 409 Conflict
 * because the settings were modified by another administrator after the client's
 * last read. Contains the current server state for client-side rebase.
 */
export class SettingsConflictError extends Error {
  public readonly statusCode = 409;
  public readonly currentState?: {
    category: SettingCategory;
    values: Record<string, unknown>;
    updatedAt: string;
    updatedBy?: { id: string; name: string; email: string } | null;
  };

  constructor(
    message: string,
    currentState?: SettingsConflictError["currentState"],
  ) {
    super(message);
    this.name = "SettingsConflictError";
    this.currentState = currentState;
  }
}

export function emitSettingsUpdated(category: SettingCategory, data: unknown) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(SETTINGS_UPDATED_EVENT, { detail: { category, data } }),
    );
    if (category === "maintenance") {
      window.dispatchEvent(
        new CustomEvent(MAINTENANCE_STATUS_EVENT, { detail: data }),
      );
    }
    try {
      window.localStorage.setItem(
        SETTINGS_SYNC_STORAGE_KEY,
        JSON.stringify({ category, timestamp: Date.now() }),
      );
    } catch {
      // LocalStorage might be restricted in some browser environments
    }
  }
}

/**
 * Fetch all system settings grouped by category
 * GET /settings
 */
export async function fetchAllSettings(): Promise<AllSettingsData> {
  const res = await authenticatedFetch("/settings");

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    const message =
      errorData?.message && Array.isArray(errorData.message)
        ? errorData.message.join(", ")
        : errorData?.message || "Failed to load system settings";
    throw new Error(message);
  }

  const json: ApiResponse<AllSettingsData> = await res.json();
  const data = json.data ?? json;

  return {
    authentication: {
      ...DEFAULT_SETTINGS.authentication,
      ...(data?.authentication || {}),
    },
    notifications: {
      ...DEFAULT_SETTINGS.notifications,
      ...(data?.notifications || {}),
    },
    api: {
      ...DEFAULT_SETTINGS.api,
      ...(data?.api || {}),
    },
    maintenance: {
      ...DEFAULT_SETTINGS.maintenance,
      ...(data?.maintenance || {}),
    },
  };
}

/**
 * Fetch settings and metadata for a specific category
 * GET /settings/:category
 */
export async function fetchCategorySettings<T = Record<string, unknown>>(
  category: SettingCategory,
): Promise<SettingCategoryResponse<T>> {
  const res = await authenticatedFetch(`/settings/${category}`);

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    const message =
      errorData?.message && Array.isArray(errorData.message)
        ? errorData.message.join(", ")
        : errorData?.message || `Failed to load ${category} settings`;
    throw new Error(message);
  }

  const json: ApiResponse<SettingCategoryResponse<T>> = await res.json();
  return json.data ?? json;
}

/**
 * Partially update settings for a category (Super Admin only)
 * PATCH /settings/:category
 *
 * @param expectedUpdatedAt - Required revision token sent as If-Match header for optimistic
 *   concurrency control. The server rejects the write with 409 if the category was
 *   modified by another administrator since this timestamp.
 */
export async function updateCategorySettings<T = Record<string, unknown>>(
  category: SettingCategory,
  payload: Partial<T>,
  expectedUpdatedAt: string,
): Promise<SettingCategoryResponse<T>> {
  if (
    !expectedUpdatedAt ||
    typeof expectedUpdatedAt !== "string" ||
    !expectedUpdatedAt.trim()
  ) {
    throw new Error(
      `Missing required concurrency revision token (expectedUpdatedAt) for updating ${category} settings.`,
    );
  }

  const formattedIfMatch = expectedUpdatedAt.startsWith('"')
    ? expectedUpdatedAt
    : `"${expectedUpdatedAt}"`;

  const fetchOptions: RequestInit = {
    method: "PATCH",
    headers: { "If-Match": formattedIfMatch },
    body: JSON.stringify(payload),
  };

  const res = await authenticatedFetch(`/settings/${category}`, fetchOptions);

  const rawJson: unknown = await res.json().catch(() => null);

  if (!res.ok) {
    const errorPayload = (
      rawJson && typeof rawJson === "object" ? rawJson : {}
    ) as Record<string, unknown>;
    const rawMessage = errorPayload.message;
    const errorMessage = Array.isArray(rawMessage)
      ? rawMessage.join("; ")
      : typeof rawMessage === "string"
        ? rawMessage
        : undefined;

    // Handle 409 Conflict: another admin modified the settings since our last read
    if (res.status === 409) {
      const dataPayload =
        errorPayload.data && typeof errorPayload.data === "object"
          ? (errorPayload.data as Record<string, unknown>)
          : errorPayload;
      const currentState = (dataPayload.currentState ||
        errorPayload.currentState) as
        SettingsConflictError["currentState"] | undefined;

      throw new SettingsConflictError(
        errorMessage ||
          "Settings were modified by another administrator. Please refresh and try again.",
        currentState,
      );
    }

    throw new Error(errorMessage || `Failed to update ${category} settings`);
  }

  const json = rawJson as
    ApiResponse<SettingCategoryResponse<T>> | SettingCategoryResponse<T>;
  const result = (
    json && typeof json === "object" && "data" in json && json.data
      ? json.data
      : json
  ) as SettingCategoryResponse<T>;

  // Audit logging is handled server-side by the @AuditLog interceptor on the
  // PATCH endpoint, ensuring cross-browser and cross-role visibility.

  emitSettingsUpdated(category, result);
  return result;
}

/**
 * Fetch public maintenance mode status
 * GET /settings/public/maintenance
 */
export async function fetchPublicMaintenance(): Promise<PublicMaintenanceResponse> {
  const res = await fetch(getApiUrl("/settings/public/maintenance"), {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      "x-api-version": process.env.NEXT_PUBLIC_API_VERSION ?? "1.0",
    },
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch maintenance status: HTTP ${res.status}`);
  }

  const json = await res.json().catch(() => null);
  if (!json) {
    throw new Error("Invalid maintenance response: unable to parse JSON");
  }
  const data = json?.data ?? json;

  return {
    isMaintenanceMode: Boolean(data?.isMaintenanceMode),
    maintenanceMessage: data?.maintenanceMessage || "",
    estimatedEndTime: data?.estimatedEndTime || null,
  };
}
