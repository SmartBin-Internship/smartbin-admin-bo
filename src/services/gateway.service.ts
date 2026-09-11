import { authenticatedFetch } from "./api";
import { SmartBinRecord } from "./bin.service";

export interface GatewayRecord {
  id: string;
  eui: string;
  name: string;
  description?: string | null;
  locationName?: string | null;
  district?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  isOnline: boolean;
  lastSeenAt?: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
  bins?: SmartBinRecord[];
  connectedBinsCount?: number;
}

export interface GatewayStatsRecord {
  total: number;
  online: number;
  offline: number;
  totalConnectedBins: number;
}

export interface CreateGatewayPayload {
  eui: string;
  name: string;
  description?: string;
  locationName?: string | null;
  district?: string | null;
  latitude?: number;
  longitude?: number;
}

export interface UpdateGatewayPayload {
  eui?: string;
  name?: string;
  description?: string | null;
  locationName?: string | null;
  district?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

export interface QueryGatewaysFilters {
  search?: string;
  isOnline?: boolean;
  district?: string;
}

/**
 * Fetch summary statistics of gateways (Total, Online, Offline, Connected Bins)
 */
export async function fetchGatewayStatsApi(
  district?: string,
): Promise<GatewayStatsRecord> {
  const url =
    district && district !== "all"
      ? `/gateways/stats?district=${encodeURIComponent(district)}`
      : "/gateways/stats";
  const res = await authenticatedFetch(url);
  if (!res.ok) {
    throw new Error("Failed to fetch gateway statistics");
  }
  const json = await res.json();
  return json.data ?? json;
}

/**
 * List all gateways with optional search and online filter
 */
export async function fetchGatewaysApi(
  filters?: QueryGatewaysFilters,
): Promise<GatewayRecord[]> {
  const params = new URLSearchParams();
  if (filters?.search && filters.search.trim()) {
    params.append("search", filters.search.trim());
  }
  if (filters?.isOnline !== undefined) {
    params.append("isOnline", String(filters.isOnline));
  }
  if (filters?.district && filters.district !== "all") {
    params.append("district", filters.district.trim());
  }

  const queryString = params.toString() ? `?${params.toString()}` : "";
  const res = await authenticatedFetch(`/gateways${queryString}`);

  if (!res.ok) {
    throw new Error("Failed to fetch gateways");
  }

  const json = await res.json();
  return json.data ?? json;
}

/**
 * Get single gateway details with connected bins
 */
export async function fetchGatewayByIdApi(id: string): Promise<GatewayRecord> {
  const res = await authenticatedFetch(`/gateways/${id}`);
  if (!res.ok) {
    throw new Error("Failed to fetch gateway details");
  }
  const json = await res.json();
  return json.data ?? json;
}

/**
 * Register a new gateway
 */
export async function createGatewayApi(
  payload: CreateGatewayPayload,
): Promise<GatewayRecord> {
  const res = await authenticatedFetch("/gateways", {
    method: "POST",
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errorData = await res
      .json()
      .catch(() => ({ message: "Failed to register gateway" }));
    const errorMsg = Array.isArray(errorData.message)
      ? errorData.message.join(", ")
      : errorData.message || "Failed to register gateway";
    throw new Error(errorMsg);
  }

  const json = await res.json();
  return json.data ?? json;
}

/**
 * Update gateway details
 */
export async function updateGatewayApi(
  id: string,
  payload: UpdateGatewayPayload,
): Promise<GatewayRecord> {
  const res = await authenticatedFetch(`/gateways/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errorData = await res
      .json()
      .catch(() => ({ message: "Failed to update gateway" }));
    const errorMsg = Array.isArray(errorData.message)
      ? errorData.message.join(", ")
      : errorData.message || "Failed to update gateway";
    throw new Error(errorMsg);
  }

  const json = await res.json();
  return json.data ?? json;
}

/**
 * Soft-delete a gateway and unassign connected bins
 */
export async function deleteGatewayApi(id: string): Promise<void> {
  const res = await authenticatedFetch(`/gateways/${id}`, {
    method: "DELETE",
  });

  if (!res.ok && res.status !== 204) {
    const errorData = await res
      .json()
      .catch(() => ({ message: "Failed to delete gateway" }));
    const errorMsg = Array.isArray(errorData.message)
      ? errorData.message.join(", ")
      : errorData.message || "Failed to delete gateway";
    throw new Error(errorMsg);
  }
}

/**
 * Assign one or more SmartBins to a Gateway
 */
export async function assignBinsToGatewayApi(
  id: string,
  binIds: string[],
): Promise<unknown> {
  const res = await authenticatedFetch(`/gateways/${id}/bins`, {
    method: "POST",
    body: JSON.stringify({ binIds }),
  });

  if (!res.ok) {
    const errorData = await res
      .json()
      .catch(() => ({ message: "Failed to assign bins to gateway" }));
    const errorMsg = Array.isArray(errorData.message)
      ? errorData.message.join(", ")
      : errorData.message || "Failed to assign bins to gateway";
    throw new Error(errorMsg);
  }

  const json = await res.json();
  return json.data ?? json;
}

/**
 * Unassign a SmartBin from a Gateway
 */
export async function unassignBinFromGatewayApi(
  id: string,
  binId: string,
): Promise<unknown> {
  const res = await authenticatedFetch(`/gateways/${id}/bins/${binId}`, {
    method: "DELETE",
  });

  if (!res.ok) {
    const errorData = await res
      .json()
      .catch(() => ({ message: "Failed to unassign bin from gateway" }));
    const errorMsg = Array.isArray(errorData.message)
      ? errorData.message.join(", ")
      : errorData.message || "Failed to unassign bin from gateway";
    throw new Error(errorMsg);
  }

  const json = await res.json();
  return json.data ?? json;
}

/**
 * Manually toggle gateway online/offline status
 */
export async function updateGatewayStatusApi(
  id: string,
  isOnline: boolean,
): Promise<GatewayRecord> {
  const res = await authenticatedFetch(`/gateways/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ isOnline }),
  });

  if (!res.ok) {
    const errorData = await res
      .json()
      .catch(() => ({ message: "Failed to update gateway status" }));
    const errorMsg = Array.isArray(errorData.message)
      ? errorData.message.join(", ")
      : errorData.message || "Failed to update gateway status";
    throw new Error(errorMsg);
  }

  const json = await res.json();
  return json.data ?? json;
}
