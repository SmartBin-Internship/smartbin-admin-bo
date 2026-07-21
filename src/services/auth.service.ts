import { getApiUrl } from "./api";

export type AuthUserRole = "ADMIN" | "USER" | "OWNER" | string;

export const AUTH_TOKEN_STORAGE_KEY = "smartbin-auth-token";
export const AUTH_USER_STORAGE_KEY = "smartbin-auth-user";
export const AUTH_REMEMBER_ME_STORAGE_KEY = "smartbin-auth-remember-me";

export interface LoginCredentials {
	email: string;
	password: string;
}

export interface AuthUser {
	id: string;
	name: string;
	email: string;
	role: AuthUserRole;
}

export interface LoginResponse {
	accessToken: string;
	user: AuthUser;
}

interface ErrorResponse {
	message?: string | string[];
}

export async function login(credentials: LoginCredentials): Promise<LoginResponse> {
	const response = await fetch(getApiUrl("/auth/login"), {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
		},
		body: JSON.stringify(credentials),
	});

	const payload = (await response.json().catch(() => null)) as LoginResponse | ErrorResponse | null;

	if (!response.ok) {
		const message =
			payload && "message" in payload
				? Array.isArray(payload.message)
					? payload.message[0]
					: payload.message
				: "Unable to sign in";

		throw new Error(message ?? "Unable to sign in");
	}

	return payload as LoginResponse;
}

export function logout(): void {
	if (typeof window === "undefined") {
		return;
	}

	window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
	window.localStorage.removeItem(AUTH_USER_STORAGE_KEY);
	window.sessionStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
	window.sessionStorage.removeItem(AUTH_USER_STORAGE_KEY);
	window.localStorage.removeItem(AUTH_REMEMBER_ME_STORAGE_KEY);
}
