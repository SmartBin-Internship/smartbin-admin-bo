import {
  AuthenticationSettings,
  CategoryValidationErrors,
  MaintenanceSettings,
  NotificationsSettings,
  SettingCategory,
  SettingsCategoryMap,
} from "@/types/settings.types";

export function validateAuthentication(
  data: AuthenticationSettings,
): CategoryValidationErrors {
  const errors: CategoryValidationErrors = {};

  if (
    typeof data.passwordMinLength !== "number" ||
    isNaN(data.passwordMinLength) ||
    data.passwordMinLength < 6 ||
    data.passwordMinLength > 32
  ) {
    errors.passwordMinLength =
      "Password minimum length must be an integer between 6 and 32 characters.";
  }

  if (
    typeof data.maxLoginAttempts !== "number" ||
    isNaN(data.maxLoginAttempts) ||
    data.maxLoginAttempts < 3 ||
    data.maxLoginAttempts > 20
  ) {
    errors.maxLoginAttempts =
      "Maximum login attempts must be between 3 and 20.";
  }

  if (
    typeof data.lockoutDurationMinutes !== "number" ||
    isNaN(data.lockoutDurationMinutes) ||
    data.lockoutDurationMinutes < 5 ||
    data.lockoutDurationMinutes > 1440
  ) {
    errors.lockoutDurationMinutes =
      "Lockout duration must be between 5 and 1,440 minutes (24 hours).";
  }

  if (
    typeof data.sessionTimeoutMinutes !== "number" ||
    isNaN(data.sessionTimeoutMinutes) ||
    data.sessionTimeoutMinutes < 15 ||
    data.sessionTimeoutMinutes > 10080
  ) {
    errors.sessionTimeoutMinutes =
      "Session timeout must be between 15 and 10,080 minutes (7 days).";
  }

  return errors;
}

export function validateNotifications(
  data: NotificationsSettings,
): CategoryValidationErrors {
  const errors: CategoryValidationErrors = {};

  if (!data.senderDisplayName || !data.senderDisplayName.trim()) {
    errors.senderDisplayName = "Sender display name is required.";
  } else if (data.senderDisplayName.trim().length > 100) {
    errors.senderDisplayName =
      "Sender display name cannot exceed 100 characters.";
  }

  if (
    data.adminAlertDigest &&
    data.alertDigestFrequency !== "daily" &&
    data.alertDigestFrequency !== "weekly"
  ) {
    errors.alertDigestFrequency =
      "Alert digest frequency must be either daily or weekly.";
  }

  return errors;
}

export function validateMaintenance(
  data: MaintenanceSettings,
): CategoryValidationErrors {
  const errors: CategoryValidationErrors = {};

  if (!data.maintenanceMessage || !data.maintenanceMessage.trim()) {
    errors.maintenanceMessage = "Maintenance notice message is required.";
  } else if (data.maintenanceMessage.trim().length > 500) {
    errors.maintenanceMessage =
      "Maintenance notice message cannot exceed 500 characters.";
  }

  if (data.estimatedEndTime) {
    const parsed = new Date(data.estimatedEndTime);
    if (isNaN(parsed.getTime())) {
      errors.estimatedEndTime =
        "Estimated end time must be a valid ISO 8601 date.";
    }
  }

  return errors;
}

export function validateCategory(
  category: SettingCategory,
  settings: SettingsCategoryMap,
): CategoryValidationErrors {
  switch (category) {
    case "authentication":
      return validateAuthentication(settings.authentication);
    case "notifications":
      return validateNotifications(settings.notifications);
    case "maintenance":
      return validateMaintenance(settings.maintenance);
    case "api":
      return {};
  }
}

/**
 * Computes a diff object containing ONLY fields that changed from baseline
 */
export function computeCategoryDiff<T extends object>(
  baseline: T,
  current: T,
): Partial<T> {
  const diff: Partial<T> = {};
  for (const key of Object.keys(current) as Array<keyof T>) {
    if (baseline[key] !== current[key]) {
      diff[key] = current[key];
    }
  }
  return diff;
}
