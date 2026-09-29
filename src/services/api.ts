import {
  AUTH_TOKEN_STORAGE_KEY,
  REFRESH_TOKEN_STORAGE_KEY,
  logout,
  setAuthTokens,
} from "./auth.service";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";
export const API_VERSION = process.env.NEXT_PUBLIC_API_VERSION ?? "1.0";

export function getApiUrl(path: string): string {
  return `${API_BASE_URL.replace(/\/$/, "")}${path.startsWith("/") ? path : `/${path}`}`;
}

/**
 * What a follow-up read could establish about a record after a write whose
 * response never arrived.
 *
 * A DELETE the backend refused and a DELETE it committed but whose response
 * was lost (dropped connection, timed-out proxy) fail identically at the
 * fetch boundary, yet they leave the backend in opposite states. A screen
 * that stripped references before deleting has to tell them apart before it
 * compensates: putting the references back is only correct for `present`. On
 * `deleted` the stripped state is already the right one, and on `unknown`
 * restoring risks pointing live content at something that is gone — the
 * worse of the two outcomes — so only `present` earns a rollback.
 */
export type RecordPresence = "present" | "deleted" | "unknown";

export function getAuthHeaders(): HeadersInit {
  if (typeof window === "undefined") return {};
  const token =
    window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY) ??
    window.sessionStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// Concurrency lock: avoids duplicate refresh requests when multiple calls fail simultaneously
let refreshTokenPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (typeof window === "undefined") return null;

  const refreshToken =
    window.localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY) ??
    window.sessionStorage.getItem(REFRESH_TOKEN_STORAGE_KEY);

  if (!refreshToken) return null;

  try {
    const response = await fetch(getApiUrl("/auth/refresh"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-version": API_VERSION,
      },
      body: JSON.stringify({ refreshToken }),
    });

    if (!response.ok) return null;

    const data = await response.json();
    // Persist new tokens via your auth service helper
    setAuthTokens(data.accessToken, data.refreshToken);
    return data.accessToken;
  } catch {
    return null;
  }
}

/**
 * Global authenticated fetch wrapper with automatic token refresh
 * and dynamic FormData handling.
 */
export async function authenticatedFetch(
  path: string,
  options: RequestInit = {},
): Promise<Response> {
  // 1. Dynamic Content-Type handling for FormData
  const isFormData =
    typeof FormData !== "undefined" && options.body instanceof FormData;

  const customHeaders: Record<string, string> = {};
  if (options.headers) {
    if (options.headers instanceof Headers) {
      options.headers.forEach((value, key) => {
        customHeaders[key] = value;
      });
    } else if (Array.isArray(options.headers)) {
      options.headers.forEach(([key, value]) => {
        customHeaders[key] = value;
      });
    } else {
      Object.assign(customHeaders, options.headers);
    }
  }

  const headers: Record<string, string> = {
    ...(!isFormData ? { "Content-Type": "application/json" } : {}),
    "x-api-version": API_VERSION,
    ...(getAuthHeaders() as Record<string, string>),
    ...customHeaders,
  };

  const response = await fetch(getApiUrl(path), {
    ...options,
    headers,
  });

  // 2. Intercept 401 Unauthorized
  if (response.status === 401 && typeof window !== "undefined") {
    // Avoid infinite loop if the refresh endpoint itself returns 401
    if (path.includes("/auth/refresh")) {
      console.error(
        "[refreshToken] 401 on refresh endpoint - destroying session",
      );
      logout();
      if (window.location.pathname !== "/login") {
        window.location.href = "/login";
      }
      return response;
    }

    // Reuse existing refresh call or start a new one
    if (!refreshTokenPromise) {
      refreshTokenPromise = refreshAccessToken().finally(() => {
        refreshTokenPromise = null;
      });
    }

    const newToken = await refreshTokenPromise;

    if (newToken) {
      // 3. Retry original request with the fresh token
      const retryHeaders = {
        ...headers,
        Authorization: `Bearer ${newToken}`,
      };

      return fetch(getApiUrl(path), {
        ...options,
        headers: retryHeaders,
      });
    }

    // Refresh failed -> destroy session and redirect
    logout();
    if (window.location.pathname !== "/login") {
      window.location.href = "/login";
    }
  }

  return response;
}
