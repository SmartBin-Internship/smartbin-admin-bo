import { authenticatedFetch } from "./api";

export type BackendUserRole =
  "super_admin" | "sub_admin" | "owner" | "collector" | "technician";

export interface CreateUserPayload {
  name: string;
  email: string;
  password: string;
  role: BackendUserRole;
  phone?: string;
  location?: string;
  district?: string;
  avatar_url?: string;
}

export interface UpdateUserPayload {
  name?: string;
  email?: string;
  phone?: string | null;
  avatar_url?: string | null;
  location?: string | null;
  district?: string | null;
  isActive?: boolean;
}

export interface GenericUserRecord {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: string;
  isActive: boolean;
  location?: string;
  district?: string;
  avatar_url?: string;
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

  const json = await res.json();
  return json.data ?? json;
}

export async function fetchUsersApi(): Promise<GenericUserRecord[]> {
  const res = await authenticatedFetch("/users");

  if (!res.ok) {
    throw new Error("Failed to fetch users");
  }

  const json = await res.json();
  return json.data ?? json;
}

export async function updateUserApi(
  id: string,
  payload: UpdateUserPayload,
): Promise<GenericUserRecord> {
  const res = await authenticatedFetch(`/users/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errorData = await res
      .json()
      .catch(() => ({ message: "Failed to update user" }));
    const errorMsg = Array.isArray(errorData.message)
      ? errorData.message.join(", ")
      : errorData.message || "Failed to update user";
    throw new Error(errorMsg);
  }

  const json = await res.json();
  return json.data ?? json;
}

export async function deleteUserApi(id: string): Promise<{ message: string }> {
  const res = await authenticatedFetch(`/users/${id}`, {
    method: "DELETE",
  });

  if (!res.ok) {
    const errorData = await res
      .json()
      .catch(() => ({ message: "Failed to delete user" }));
    const errorMsg = Array.isArray(errorData.message)
      ? errorData.message.join(", ")
      : errorData.message || "Failed to delete user";
    throw new Error(errorMsg);
  }

  const json = await res.json();
  return json.data ?? json;
}

export async function toggleUserStatusApi(
  id: string,
  isActive: boolean,
): Promise<GenericUserRecord> {
  return updateUserApi(id, { isActive });
}
