import { authenticatedFetch } from "./api";

export interface CreateOwnerPayload {
  name: string;
  email: string;
  password: string;
  phone?: string;
  avatar_url?: string;
  location?: string;
  district?: string;
}

export interface UpdateOwnerPayload {
  name?: string;
  email?: string;
  phone?: string;
  avatar_url?: string;
  location?: string;
  district?: string;
}

export interface OwnerRecord {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: "OWNER" | "owner";
  isActive: boolean;
  assignedBinsCount?: number;
  assignedGatewaysCount?: number;
  location?: string | null;
  district?: string | null;
  createdAt: string;
}

export async function createOwnerApi(
  payload: CreateOwnerPayload,
): Promise<OwnerRecord> {
  const res = await authenticatedFetch("/owners", {
    method: "POST",
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errorData = await res
      .json()
      .catch(() => ({ message: "Failed to create owner" }));
    const errorMsg = Array.isArray(errorData.message)
      ? errorData.message.join(", ")
      : errorData.message || "Failed to create owner";
    throw new Error(errorMsg);
  }

  const json = await res.json();
  return json.data ?? json;
}

export async function fetchOwnersApi(
  search?: string,
  isActive?: boolean,
  district?: string,
): Promise<OwnerRecord[]> {
  const params = new URLSearchParams();
  if (search) params.append("search", search);
  if (isActive !== undefined) params.append("isActive", String(isActive));
  if (district) params.append("district", district);

  const queryString = params.toString() ? `?${params.toString()}` : "";
  const res = await authenticatedFetch(`/owners${queryString}`);

  if (!res.ok) {
    throw new Error("Failed to fetch owners");
  }

  const json = await res.json();
  return json.data ?? json;
}

export async function updateOwnerApi(
  id: string,
  payload: UpdateOwnerPayload,
): Promise<OwnerRecord> {
  const res = await authenticatedFetch(`/owners/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errorData = await res
      .json()
      .catch(() => ({ message: "Failed to update owner" }));
    const errorMsg = Array.isArray(errorData.message)
      ? errorData.message.join(", ")
      : errorData.message || "Failed to update owner";
    throw new Error(errorMsg);
  }

  const json = await res.json();
  return json.data ?? json;
}

export async function toggleOwnerStatusApi(
  id: string,
  isActive: boolean,
): Promise<OwnerRecord> {
  const res = await authenticatedFetch(`/owners/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ isActive }),
  });

  if (!res.ok) {
    const errorData = await res
      .json()
      .catch(() => ({ message: "Failed to toggle owner status" }));
    const errorMsg = Array.isArray(errorData.message)
      ? errorData.message.join(", ")
      : errorData.message || "Failed to toggle owner status";
    throw new Error(errorMsg);
  }

  const json = await res.json();
  return json.data ?? json;
}

export async function deleteOwnerApi(
  id: string,
): Promise<{ success: boolean; message?: string }> {
  const res = await authenticatedFetch(`/owners/${id}`, {
    method: "DELETE",
  });

  if (!res.ok) {
    const errorData = await res
      .json()
      .catch(() => ({ message: "Failed to delete owner" }));
    const errorMsg = Array.isArray(errorData.message)
      ? errorData.message.join(", ")
      : errorData.message || "Failed to delete owner";
    throw new Error(errorMsg);
  }

  const json = await res.json();
  return json.data ?? json;
}
