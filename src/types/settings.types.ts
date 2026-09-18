export type SettingCategory =
  "authentication" | "notifications" | "api" | "maintenance";

export type AlertDigestFrequency = "daily" | "weekly";

export interface AuthenticationSettings {
  passwordMinLength: number;
  requireUppercase: boolean;
  requireLowercase: boolean;
  requireNumbers: boolean;
  requireSpecialCharacters: boolean;
  maxLoginAttempts: number;
  lockoutDurationMinutes: number;
  sessionTimeoutMinutes: number;
}

export interface NotificationsSettings {
  systemEmailNotifications: boolean;
  adminAlertDigest: boolean;
  alertDigestFrequency: AlertDigestFrequency;
  criticalAlertNotification: boolean;
  senderDisplayName: string;
}

export interface ApiSettings {
  enablePublicApi: boolean;
  apiVersionHeaderRequired: boolean;
}

export interface MaintenanceSettings {
  isMaintenanceMode: boolean;
  maintenanceMessage: string;
  estimatedEndTime: string | null;
}

export interface SettingsCategoryMap {
  authentication: AuthenticationSettings;
  notifications: NotificationsSettings;
  api: ApiSettings;
  maintenance: MaintenanceSettings;
}

export interface CategoryMetadata {
  updatedAt?: string | null;
  updatedBy?: {
    id: string;
    name: string;
    email: string;
  } | null;
}

export interface SettingCategoryResponse<T = unknown> {
  category: SettingCategory;
  values: T;
  updatedAt?: string;
  updatedBy?: {
    id: string;
    name: string;
    email: string;
  } | null;
}

export interface ApiResponse<T> {
  success: boolean;
  statusCode: number;
  message: string;
  data: T;
  timestamp: string;
}

export interface PublicMaintenanceResponse {
  isMaintenanceMode: boolean;
  maintenanceMessage: string;
  estimatedEndTime: string | null;
}

export type AllSettingsData = SettingsCategoryMap;

export interface CategoryValidationErrors {
  [key: string]: string | undefined;
}
