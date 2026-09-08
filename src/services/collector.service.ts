import { authenticatedFetch } from "./api";

export interface CreateCollectorPayload {
  name: string;
  email: string;
  password: string;
  phone?: string;
  location?: string;
  district?: string;
}

export interface UpdateCollectorPayload {
  name?: string;
  email?: string;
  phone?: string;
  location?: string;
  district?: string;
  isActive?: boolean;
}

export interface CollectorRecord {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: "COLLECTOR" | "collector";
  isActive: boolean;
  totalCollections?: number;
  location?: string | null;
  district?: string | null;
  createdAt: string;
}

export async function createCollectorApi(
  payload: CreateCollectorPayload,
): Promise<CollectorRecord> {
  const res = await authenticatedFetch("/collectors", {
    method: "POST",
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errorData = await res
      .json()
      .catch(() => ({ message: "Failed to create collector" }));
    const errorMsg = Array.isArray(errorData.message)
      ? errorData.message.join(", ")
      : errorData.message || "Failed to create collector";
    throw new Error(errorMsg);
  }

  const json = await res.json();
  return json.data ?? json;
}

export async function fetchCollectorsApi(
  search?: string,
  isActive?: boolean,
  district?: string,
): Promise<CollectorRecord[]> {
  const params = new URLSearchParams();
  if (search) params.append("search", search);
  if (isActive !== undefined) params.append("isActive", String(isActive));
  if (district) params.append("district", district);

  const queryString = params.toString() ? `?${params.toString()}` : "";
  const res = await authenticatedFetch(`/collectors${queryString}`);

  if (!res.ok) {
    throw new Error("Failed to fetch collectors");
  }

  const json = await res.json();
  return json.data ?? json;
}

export async function updateCollectorApi(
  id: string,
  payload: UpdateCollectorPayload,
): Promise<CollectorRecord> {
  const res = await authenticatedFetch(`/collectors/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errorData = await res
      .json()
      .catch(() => ({ message: "Failed to update collector" }));
    const errorMsg = Array.isArray(errorData.message)
      ? errorData.message.join(", ")
      : errorData.message || "Failed to update collector";
    throw new Error(errorMsg);
  }

  const json = await res.json();
  return json.data ?? json;
}

export async function deleteCollectorApi(
  id: string,
): Promise<{ success: boolean; message?: string }> {
  const res = await authenticatedFetch(`/collectors/${id}`, {
    method: "DELETE",
  });

  if (!res.ok) {
    const errorData = await res
      .json()
      .catch(() => ({ message: "Failed to delete collector" }));
    const errorMsg = Array.isArray(errorData.message)
      ? errorData.message.join(", ")
      : errorData.message || "Failed to delete collector";
    throw new Error(errorMsg);
  }

  const json = await res.json();
  return json.data ?? json;
}
