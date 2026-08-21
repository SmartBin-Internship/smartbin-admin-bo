import { authenticatedFetch } from "./api";

export interface CreateUserPayload {
  name: string;
  email: string;
  password: string;
  role: "SUPER_ADMIN" | "OWNER" | "COLLECTOR" | "USER";
}

export interface GenericUserRecord {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: string;
  isActive: boolean;
  createdAt: string;
}

export async function createUserApi(
  payload: CreateUserPayload,
): Promise<GenericUserRecord> {
  const res = await authenticatedFetch("/users", {
    method: "POST",
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errorData = await res
      .json()
      .catch(() => ({ message: "Failed to create user" }));
    const errorMsg = Array.isArray(errorData.message)
      ? errorData.message.join(", ")
      : errorData.message || "Failed to create user";
    throw new Error(errorMsg);
  }

  return res.json();
}

export async function fetchUsersApi(): Promise<GenericUserRecord[]> {
  const res = await authenticatedFetch("/users");

  if (!res.ok) {
    throw new Error("Failed to fetch users");
  }

  return res.json();
}
