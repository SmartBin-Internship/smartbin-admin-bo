import {
  AUTH_TOKEN_STORAGE_KEY,
  REFRESH_TOKEN_STORAGE_KEY,
  logout,
  setAuthTokens,
} from "./auth.service";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

export function getApiUrl(path: string): string {
  return `${API_BASE_URL.replace(/\/$/, "")}${path.startsWith("/") ? path : `/${path}`}`;
}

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
      headers: { "Content-Type": "application/json" },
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

  const headers: Record<string, string> = {
    ...(!isFormData ? { "Content-Type": "application/json" } : {}),
    ...(getAuthHeaders() as Record<string, string>),
    ...((options.headers as Record<string, string>) || {}),
  };

  const response = await fetch(getApiUrl(path), {
    ...options,
    headers,
  });

  // 2. Intercept 401 Unauthorized
  if (response.status === 401 && typeof window !== "undefined") {
    // Avoid infinite loop if the refresh endpoint itself returns 401
    if (path.includes("/auth/refresh")) {
      logout();
      window.location.href = "/login";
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
