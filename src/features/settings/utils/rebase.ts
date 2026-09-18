import { SettingCategory, SettingsCategoryMap } from "@/types/settings.types";
import { computeCategoryDiff } from "./validation";

export const FIELD_LABELS: Record<string, string> = {
  // Authentication
  passwordMinLength: "Minimum Password Length",
  requireUppercase: "Require Uppercase Letter",
  requireLowercase: "Require Lowercase Letter",
  requireNumbers: "Require Numbers",
  requireSpecialCharacters: "Require Special Characters",
  maxLoginAttempts: "Maximum Login Attempts",
  lockoutDurationMinutes: "Lockout Duration (Minutes)",
  sessionTimeoutMinutes: "Session Timeout (Minutes)",

  // Notifications
  systemEmailNotifications: "System Email Notifications",
  adminAlertDigest: "Administrator Alert Digest",
  alertDigestFrequency: "Alert Digest Frequency",
  criticalAlertNotification: "Critical Alert Notification",
  senderDisplayName: "Sender Display Name",

  // API
  enablePublicApi: "Public Citizen API Access",
  apiVersionHeaderRequired: "Require API Version Header",

  // Maintenance
  isMaintenanceMode: "System Maintenance Mode",
  maintenanceMessage: "Maintenance Notice Message",
  estimatedEndTime: "Estimated Completion Time",
};

export function getFieldLabel(field: string): string {
  return FIELD_LABELS[field] || field;
}

export interface FieldConflict {
  field: string;
  fieldLabel: string;
  localValue: unknown;
  serverValue: unknown;
  baselineValue: unknown;
}

export interface CategoryRebaseResult<T extends object> {
  category: SettingCategory;
  rebasedBaseline: T;
  rebasedWorking: T;
  conflicts: FieldConflict[];
  hasConflicts: boolean;
  hasLocalChanges: boolean;
  hasServerChanges: boolean;
}

export interface AllCategoriesRebaseResult {
  rebasedBaseline: SettingsCategoryMap;
  rebasedWorking: SettingsCategoryMap;
  conflicts: Record<SettingCategory, FieldConflict[]>;
  allConflicts: Array<{ category: SettingCategory } & FieldConflict>;
  hasAnyConflicts: boolean;
  hasAnyLocalChanges: boolean;
  hasAnyServerChanges: boolean;
}

/**
 * Three-way rebase of a single category's settings.
 *
 * Preserves local unsaved modifications for fields untouched on the server.
 * Adopts latest server values for fields untouched locally.
 * Detects overlapping conflicts when both local and server changed the same field to different values.
 */
export function rebaseCategory<T extends object>(
  category: SettingCategory,
  baseline: T,
  working: T,
  server: T,
): CategoryRebaseResult<T> {
  const localDiff = computeCategoryDiff(baseline, working);
  const serverDiff = computeCategoryDiff(baseline, server);

  const localKeys = new Set(Object.keys(localDiff));
  const serverKeys = new Set(Object.keys(serverDiff));

  const rebasedWorking = { ...server } as T;
  const rebasedBaseline = { ...server } as T;
  const conflicts: FieldConflict[] = [];

  const allKeys = Object.keys(working) as Array<keyof T>;

  for (const key of allKeys) {
    const keyStr = String(key);
    const localChanged = localKeys.has(keyStr);
    const serverChanged = serverKeys.has(keyStr);

    if (localChanged && serverChanged) {
      // Both modified this field
      if (working[key] === server[key]) {
        // Identical values - no conflict, both agree
        rebasedWorking[key] = server[key];
        rebasedBaseline[key] = server[key];
      } else {
        // Overlapping conflict with conflicting values
        conflicts.push({
          field: keyStr,
          fieldLabel: getFieldLabel(keyStr),
          localValue: working[key],
          serverValue: server[key],
          baselineValue: baseline[key],
        });
        // Retain local editor's working copy so user's input isn't wiped out prematurely
        rebasedWorking[key] = working[key];
        rebasedBaseline[key] = baseline[key];
      }
    } else if (localChanged && !serverChanged) {
      // Only local modified: keep working copy, baseline is server value (identical to old baseline)
      rebasedWorking[key] = working[key];
      rebasedBaseline[key] = server[key];
    } else {
      // Server changed only, or neither changed: adopt server value
      rebasedWorking[key] = server[key];
      rebasedBaseline[key] = server[key];
    }
  }

  return {
    category,
    rebasedBaseline,
    rebasedWorking,
    conflicts,
    hasConflicts: conflicts.length > 0,
    hasLocalChanges: localKeys.size > 0,
    hasServerChanges: serverKeys.size > 0,
  };
}

/**
 * Runs three-way rebase across all categories.
 */
export function rebaseAllCategories(
  baseline: SettingsCategoryMap,
  working: SettingsCategoryMap,
  server: SettingsCategoryMap,
): AllCategoriesRebaseResult {
  const categories: SettingCategory[] = [
    "authentication",
    "notifications",
    "api",
    "maintenance",
  ];

  const rebasedBaseline = { ...baseline };
  const rebasedWorking = { ...working };
  const conflicts: Record<SettingCategory, FieldConflict[]> = {
    authentication: [],
    notifications: [],
    api: [],
    maintenance: [],
  };
  const allConflicts: Array<{ category: SettingCategory } & FieldConflict> = [];

  let hasAnyConflicts = false;
  let hasAnyLocalChanges = false;
  let hasAnyServerChanges = false;

  for (const cat of categories) {
    const result = rebaseCategory(
      cat,
      baseline[cat],
      working[cat],
      server[cat],
    );

    (rebasedBaseline as Record<SettingCategory, unknown>)[cat] =
      result.rebasedBaseline;
    (rebasedWorking as Record<SettingCategory, unknown>)[cat] =
      result.rebasedWorking;
    conflicts[cat] = result.conflicts;

    if (result.hasConflicts) {
      hasAnyConflicts = true;
      for (const c of result.conflicts) {
        allConflicts.push({ category: cat, ...c });
      }
    }
    if (result.hasLocalChanges) hasAnyLocalChanges = true;
    if (result.hasServerChanges) hasAnyServerChanges = true;
  }

  return {
    rebasedBaseline,
    rebasedWorking,
    conflicts,
    allConflicts,
    hasAnyConflicts,
    hasAnyLocalChanges,
    hasAnyServerChanges,
  };
}

/**
 * Resolves conflicts for a category by either accepting server values or keeping local values.
 */
export function resolveCategoryConflicts<T extends object>(
  baseline: T,
  working: T,
  server: T,
  conflicts: FieldConflict[],
  resolution: "accept_server" | "keep_local",
): { rebasedBaseline: T; rebasedWorking: T } {
  const nextWorking = { ...working };
  const nextBaseline = { ...baseline };

  for (const c of conflicts) {
    const key = c.field as keyof T;
    if (resolution === "accept_server") {
      nextWorking[key] = server[key];
      nextBaseline[key] = server[key];
    } else {
      // keep local: working copy keeps local value, baseline takes server value so diff against baseline includes this field for PATCH
      nextWorking[key] = working[key];
      nextBaseline[key] = server[key];
    }
  }

  return { rebasedBaseline: nextBaseline, rebasedWorking: nextWorking };
}
