import { authenticatedFetch, getApiUrl } from "./api";

export type AuthUserRole =
  | "ADMIN"
  | "SUPER_ADMIN"
  | "SUB_ADMIN"
  | "USER"
  | "OWNER"
  | "COLLECTOR"
  | "TECHNICIAN"
  | string;

export const AUTH_TOKEN_STORAGE_KEY = "smartbin-auth-token";
export const REFRESH_TOKEN_STORAGE_KEY = "smartbin-refresh-token";
export const AUTH_USER_STORAGE_KEY = "smartbin-auth-user";
export const AUTH_REMEMBER_ME_STORAGE_KEY = "smartbin-auth-remember-me";
export const AUTH_PROFILE_VERSION_STORAGE_KEY = "smartbin-profile-version";

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: AuthUserRole;
  district?: string | null;
  phone?: string | null;
  avatar_url?: string | null;
  location?: string | null;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface LoginResponse {
  accessToken: string;
  user: AuthUser;
}

interface ErrorResponse {
  message?: string | string[];
}

export async function login(
  credentials: LoginCredentials,
): Promise<LoginResponse> {
  const response = await fetch(getApiUrl("/auth/login"), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-version": process.env.NEXT_PUBLIC_API_VERSION ?? "1.0",
    },
    body: JSON.stringify(credentials),
  });

  const payload = (await response.json().catch(() => null)) as
    LoginResponse | ErrorResponse | null;

  if (!response.ok) {
    const message =
      payload && "message" in payload
        ? Array.isArray(payload.message)
          ? payload.message[0]
          : payload.message
        : "Unable to sign in";

    throw new Error(message ?? "Unable to sign in");
  }

  const data =
    payload && typeof payload === "object" && "data" in payload
      ? payload.data
      : payload;
  return data as LoginResponse;
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return (
    window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY) ??
    window.sessionStorage.getItem(AUTH_TOKEN_STORAGE_KEY)
  );
}

export function getStoredUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  const raw =
    window.localStorage.getItem(AUTH_USER_STORAGE_KEY) ??
    window.sessionStorage.getItem(AUTH_USER_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

export function isAdminRole(role?: string): boolean {
  if (!role) return false;
  const normalized = role.trim().toUpperCase();
  return normalized === "ADMIN" || normalized === "SUPER_ADMIN";
}

export function isSuperAdminRole(role?: string): boolean {
  if (!role) return false;
  const normalized = role.trim().toUpperCase();
  return normalized === "SUPER_ADMIN" || normalized === "ADMIN";
}

export function isSubAdminRole(role?: string): boolean {
  if (!role) return false;
  const normalized = role.trim().toUpperCase();
  return normalized === "SUB_ADMIN";
}

/**
 * Portal Admission Predicate: controls whether a user can sign in and enter the Admin Back-Office.
 * Admits global administrators (ADMIN, SUPER_ADMIN) and regional administrators (SUB_ADMIN).
 */
export function hasPortalAccess(role?: string): boolean {
  if (!role) return false;
  const normalized = role.trim().toUpperCase();
  return (
    normalized === "ADMIN" ||
    normalized === "SUPER_ADMIN" ||
    normalized === "SUB_ADMIN"
  );
}

export const canAccessPortal = hasPortalAccess;

/**
 * Capability Checks: Fine-grained authorization predicates
 */
export function canManageUsers(role?: string): boolean {
  return isSuperAdminRole(role) || isSubAdminRole(role);
}

export function canManageGateways(role?: string): boolean {
  return isSuperAdminRole(role) || isSubAdminRole(role);
}

export function canManageGlobalBins(role?: string): boolean {
  return isAdminRole(role);
}

export function isDistrictScoped(role?: string): boolean {
  return isSubAdminRole(role);
}

/**
 * Maintenance restriction check: non-super-admin users are barred from platform during maintenance mode
 */
export function isMaintenanceRestricted(
  role?: string,
  isMaintenanceMode?: boolean,
): boolean {
  if (!isMaintenanceMode) return false;
  return !isSuperAdminRole(role);
}

/**
 * Per-route authorization check
 */
export function canAccessRoute(
  pathname: string,
  role?: string,
  isMaintenanceMode?: boolean,
): boolean {
  if (!hasPortalAccess(role)) return false;
  if (isMaintenanceRestricted(role, isMaintenanceMode)) return false;

  return true;
}

let inMemoryProfileMutationVersion = 0;

export function getProfileMutationVersion(): number {
  if (typeof window === "undefined") return inMemoryProfileMutationVersion;
  const raw =
    window.localStorage.getItem(AUTH_PROFILE_VERSION_STORAGE_KEY) ??
    window.sessionStorage.getItem(AUTH_PROFILE_VERSION_STORAGE_KEY);
  if (raw) {
    const parsed = parseInt(raw, 10);
    if (!isNaN(parsed) && parsed > inMemoryProfileMutationVersion) {
      inMemoryProfileMutationVersion = parsed;
    }
  }
  return inMemoryProfileMutationVersion;
}

export function bumpProfileMutationVersion(): number {
  inMemoryProfileMutationVersion++;
  if (typeof window !== "undefined") {
    const isLocalStorage =
      !!window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY) ||
      window.localStorage.getItem(AUTH_REMEMBER_ME_STORAGE_KEY) === "true";
    const storage = isLocalStorage
      ? window.localStorage
      : window.sessionStorage;
    storage.setItem(
      AUTH_PROFILE_VERSION_STORAGE_KEY,
      String(inMemoryProfileMutationVersion),
    );
  }
  return inMemoryProfileMutationVersion;
}

export function setAuthTokens(
  accessToken: string,
  refreshToken?: string,
): void {
  if (typeof window === "undefined") return;

  const isLocalStorage =
    !!window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY) ||
    window.localStorage.getItem(AUTH_REMEMBER_ME_STORAGE_KEY) === "true";
  const storage = isLocalStorage ? window.localStorage : window.sessionStorage;

  storage.setItem(AUTH_TOKEN_STORAGE_KEY, accessToken);
  if (refreshToken) {
    storage.setItem(REFRESH_TOKEN_STORAGE_KEY, refreshToken);
  }
  bumpProfileMutationVersion();
  window.dispatchEvent(new Event("auth-change"));
}

export function logout(): void {
  if (typeof window === "undefined") {
    return;
  }

  bumpProfileMutationVersion();
  window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
  window.localStorage.removeItem(REFRESH_TOKEN_STORAGE_KEY);
  window.localStorage.removeItem(AUTH_USER_STORAGE_KEY);
  window.localStorage.removeItem(AUTH_PROFILE_VERSION_STORAGE_KEY);
  window.sessionStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
  window.sessionStorage.removeItem(REFRESH_TOKEN_STORAGE_KEY);
  window.sessionStorage.removeItem(AUTH_USER_STORAGE_KEY);
  window.sessionStorage.removeItem(AUTH_PROFILE_VERSION_STORAGE_KEY);
  window.localStorage.removeItem(AUTH_REMEMBER_ME_STORAGE_KEY);
  window.dispatchEvent(new Event("auth-change"));
}

export function updateStoredUser(
  updatedFields: Partial<AuthUser>,
): AuthUser | null {
  if (typeof window === "undefined") return null;

  // Enforce session integrity: never persist or resurrect user data if no active auth token exists
  const token = getStoredToken();
  if (!token) {
    return null;
  }

  const current = getStoredUser() || {
    id: "",
    name: "",
    email: "",
    role: "ADMIN",
  };
  const newUser: AuthUser = { ...current, ...updatedFields };
  const jsonStr = JSON.stringify(newUser);

  const isLocalStorage =
    !!window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY) ||
    window.localStorage.getItem(AUTH_REMEMBER_ME_STORAGE_KEY) === "true";
  const storage = isLocalStorage ? window.localStorage : window.sessionStorage;

  storage.setItem(AUTH_USER_STORAGE_KEY, jsonStr);
  bumpProfileMutationVersion();

  window.dispatchEvent(new Event("auth-change"));
  return newUser;
}

export interface ProfileDataInput {
  name?: string;
  email?: string;
  phone?: string;
  avatar_url?: string;
}

export async function updateProfileService(
  data: ProfileDataInput,
): Promise<AuthUser> {
  const response = await authenticatedFetch("/users/profile", {
    method: "PATCH",
    body: JSON.stringify(data),
  });

  const json = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      json && typeof json === "object" && "message" in json
        ? Array.isArray(json.message)
          ? json.message[0]
          : json.message
        : "Failed to update profile";

    throw new Error(message ?? "Failed to update profile");
  }

  const updated = (json?.data ?? json) as AuthUser;

  if (updated && (updated.name || updated.email)) {
    updateStoredUser(updated);
  } else if (data.name || data.email) {
    updateStoredUser({ name: data.name, email: data.email });
  }

  return updated;
}

export function getAvatarUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("data:") ||
    trimmed.startsWith("blob:")
  ) {
    return trimmed;
  }
  return getApiUrl(trimmed);
}

export async function uploadAvatarService(file: File): Promise<AuthUser> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await authenticatedFetch("/users/profile/avatar", {
    method: "POST",
    body: formData,
  });

  const json = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      json && typeof json === "object" && "message" in json
        ? Array.isArray(json.message)
          ? json.message[0]
          : json.message
        : "Failed to upload avatar image";

    throw new Error(message ?? "Failed to upload avatar image");
  }

  const updated = (json?.data ?? json) as AuthUser;
  if (updated) {
    updateStoredUser(updated);
  }
  return updated;
}

export interface FetchProfileOptions {
  signal?: AbortSignal;
  persist?: boolean;
}

export async function fetchProfileService(
  options?: FetchProfileOptions,
): Promise<AuthUser | null> {
  const initialToken = getStoredToken();
  const initialUser = getStoredUser();
  const initialUserId = initialUser?.id;
  const initialMutationVersion = getProfileMutationVersion();

  try {
    const response = await authenticatedFetch("/users/profile", {
      signal: options?.signal,
    });
    if (!response.ok) return null;

    const json = await response.json().catch(() => null);
    const data = (json?.data ?? json) as AuthUser | null;

    const shouldPersist = options?.persist !== false;
    if (shouldPersist && data && (data.name || data.email)) {
      const currentToken = getStoredToken();
      const currentUser = getStoredUser();
      const currentMutationVersion = getProfileMutationVersion();

      // Enforce scope & version: only persist if identity and version still match
      if (
        currentToken &&
        currentToken === initialToken &&
        currentUser &&
        currentUser.id === initialUserId &&
        currentMutationVersion === initialMutationVersion
      ) {
        updateStoredUser(data);
      }
    }

    return data;
  } catch (err: unknown) {
    if (err instanceof Error && err.name === "AbortError") {
      return null;
    }
    return null;
  }
}

export interface ChangePasswordInput {
  currentPassword?: string;
  newPassword: string;
}

export async function changePasswordService(
  data: ChangePasswordInput,
): Promise<{ message: string }> {
  const body = {
    currentPassword: data.currentPassword,
    newPassword: data.newPassword,
  };

  const response = await authenticatedFetch("/users/change-password", {
    method: "PATCH",
    body: JSON.stringify(body),
  });

  const json = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      json && typeof json === "object" && "message" in json
        ? Array.isArray(json.message)
          ? json.message[0]
          : json.message
        : "Failed to update password";

    throw new Error(message ?? "Failed to update password");
  }

  return (json?.data ?? json) as { message: string };
}
