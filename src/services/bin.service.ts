import { authenticatedFetch } from "./api";

export enum BinStatusEnum {
  AVAILABLE = "available",
  WARNING = "warning",
  FULL = "full",
  OFFLINE = "offline",
  MAINTENANCE = "maintenance",
}

export interface BinStatusRecord {
  id: string;
  binId: string;
  fillLevelPct: number;
  batteryPct?: number | null;
  rssi?: number | null;
  snr?: number | null;
  status: BinStatusEnum;
  recordedAt?: string | null;
  lastCollectedAt?: string | null;
}

export interface SmartBinRecord {
  id: string;
  ownerId: string;
  owner?: {
    id: string;
    name: string;
    email: string;
    phone?: string;
  };
  gatewayId?: string | null;
  gateway?: {
    id: string;
    name: string;
    eui: string;
    isOnline: boolean;
    locationName?: string | null;
  } | null;
  deviceEui: string;
  name: string;
  locationName?: string | null;
  district?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  binDepthCm: number;
  warningThreshold: number;
  criticalThreshold: number;
  createdAt: string;
  updatedAt: string;
  status?: BinStatusRecord;
}

export interface BinStatsRecord {
  total: number;
  available: number;
  warning: number;
  full: number;
  offline: number;
  maintenance: number;
}

export interface CreateBinPayload {
  ownerId: string;
  deviceEui: string;
  name: string;
  locationName?: string;
  district?: string | null;
  latitude?: number;
  longitude?: number;
  binDepthCm?: number;
  warningThreshold?: number;
  criticalThreshold?: number;
}

export interface BatchCreateBinItem {
  id?: string;
  name: string;
  deviceEui: string;
}

export interface BatchCreateBinPayload {
  ownerId: string;
  items: BatchCreateBinItem[];
  locationName?: string;
  district?: string | null;
  latitude?: number;
  longitude?: number;
  binDepthCm?: number;
  warningThreshold?: number;
  criticalThreshold?: number;
}

export interface BatchCreateBinResult {
  successful: SmartBinRecord[];
  failed: { item: BatchCreateBinItem; error: string }[];
}

export interface UpdateBinPayload {
  ownerId?: string;
  deviceEui?: string;
  name?: string;
  locationName?: string;
  district?: string | null;
  latitude?: number;
  longitude?: number;
  binDepthCm?: number;
  warningThreshold?: number;
  criticalThreshold?: number;
}

export async function fetchBinStatsApi(
  district?: string,
): Promise<BinStatsRecord> {
  const url =
    district && district !== "all"
      ? `/bins/stats?district=${encodeURIComponent(district)}`
      : "/bins/stats";
  const res = await authenticatedFetch(url);
  if (!res.ok) {
    const errorData = await res
      .json()
      .catch(() => ({ message: "Failed to fetch bin statistics" }));
    const errorMsg = Array.isArray(errorData.message)
      ? errorData.message.join(", ")
      : errorData.message || "Failed to fetch bin statistics";
    throw new Error(errorMsg);
  }
  const json = await res.json();
  return json.data ?? json;
}

export async function fetchBinsApi(filters?: {
  search?: string;
  ownerId?: string;
  status?: BinStatusEnum;
  district?: string;
}): Promise<SmartBinRecord[]> {
  const params = new URLSearchParams();
  if (filters?.search) params.append("search", filters.search);
  if (filters?.ownerId) params.append("ownerId", filters.ownerId);
  if (filters?.status) params.append("status", filters.status);
  if (filters?.district && filters.district !== "all") {
    params.append("district", filters.district);
  }

  const queryString = params.toString() ? `?${params.toString()}` : "";
  const res = await authenticatedFetch(`/bins${queryString}`);

  if (!res.ok) {
    const errorData = await res
      .json()
      .catch(() => ({ message: "Failed to fetch smart bins" }));
    const errorMsg = Array.isArray(errorData.message)
      ? errorData.message.join(", ")
      : errorData.message || "Failed to fetch smart bins";
    throw new Error(errorMsg);
  }

  const json = await res.json();
  return json.data ?? json;
}

export async function fetchBinByIdApi(id: string): Promise<SmartBinRecord> {
  const res = await authenticatedFetch(`/bins/${id}`);
  if (!res.ok) {
    const errorData = await res
      .json()
      .catch(() => ({ message: "Failed to fetch smart bin details" }));
    const errorMsg = Array.isArray(errorData.message)
      ? errorData.message.join(", ")
      : errorData.message || "Failed to fetch smart bin details";
    throw new Error(errorMsg);
  }
  const json = await res.json();
  return json.data ?? json;
}

export async function createBinApi(
  payload: CreateBinPayload,
): Promise<SmartBinRecord> {
  const res = await authenticatedFetch("/bins", {
    method: "POST",
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errorData = await res
      .json()
      .catch(() => ({ message: "Failed to create smart bin" }));
    const errorMsg = Array.isArray(errorData.message)
      ? errorData.message.join(", ")
      : errorData.message || "Failed to create smart bin";
    throw new Error(errorMsg);
  }

  const json = await res.json();
  return json.data ?? json;
}

export async function createBinsBatchApi(
  payload: BatchCreateBinPayload,
  onProgress?: (current: number, total: number) => void,
): Promise<BatchCreateBinResult> {
  const successful: SmartBinRecord[] = [];
  const failed: { item: BatchCreateBinItem; error: string }[] = [];
  const total = payload.items.length;

  for (let i = 0; i < total; i++) {
    const item = payload.items[i];
    onProgress?.(i + 1, total);

    try {
      const created = await createBinApi({
        ownerId: payload.ownerId,
        name: item.name.trim(),
        deviceEui: item.deviceEui.trim().toUpperCase(),
        district: payload.district,
        locationName: payload.locationName?.trim() || undefined,
        latitude: payload.latitude,
        longitude: payload.longitude,
        binDepthCm: payload.binDepthCm,
        warningThreshold: payload.warningThreshold,
        criticalThreshold: payload.criticalThreshold,
      });
      successful.push(created);
    } catch (err: unknown) {
      failed.push({
        item,
        error:
          err instanceof Error
            ? err.message
            : `Failed to create bin ${item.name}`,
      });
    }
  }

  return { successful, failed };
}

export async function updateBinApi(
  id: string,
  payload: UpdateBinPayload,
): Promise<SmartBinRecord> {
  const res = await authenticatedFetch(`/bins/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errorData = await res
      .json()
      .catch(() => ({ message: "Failed to update smart bin" }));
    const errorMsg = Array.isArray(errorData.message)
      ? errorData.message.join(", ")
      : errorData.message || "Failed to update smart bin";
    throw new Error(errorMsg);
  }

  const json = await res.json();
  return json.data ?? json;
}

export async function updateBinStatusApi(
  id: string,
  status: BinStatusEnum,
): Promise<SmartBinRecord> {
  const res = await authenticatedFetch(`/bins/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });

  if (!res.ok) {
    const errorData = await res
      .json()
      .catch(() => ({ message: "Failed to update bin status" }));
    const errorMsg = Array.isArray(errorData.message)
      ? errorData.message.join(", ")
      : errorData.message || "Failed to update bin status";
    throw new Error(errorMsg);
  }

  const json = await res.json();
  return json.data ?? json;
}

export async function assignBinOwnerApi(
  id: string,
  ownerId: string,
): Promise<SmartBinRecord> {
  const res = await authenticatedFetch(`/bins/${id}/assign`, {
    method: "POST",
    body: JSON.stringify({ ownerId }),
  });

  if (!res.ok) {
    const errorData = await res
      .json()
      .catch(() => ({ message: "Failed to assign bin owner" }));
    const errorMsg = Array.isArray(errorData.message)
      ? errorData.message.join(", ")
      : errorData.message || "Failed to assign bin owner";
    throw new Error(errorMsg);
  }

  const json = await res.json();
  return json.data ?? json;
}

export async function deleteBinApi(id: string): Promise<void> {
  const res = await authenticatedFetch(`/bins/${id}`, {
    method: "DELETE",
  });

  if (!res.ok) {
    const errorData = await res
      .json()
      .catch(() => ({ message: "Failed to delete smart bin" }));
    const errorMsg = Array.isArray(errorData.message)
      ? errorData.message.join(", ")
      : errorData.message || "Failed to delete smart bin";
    throw new Error(errorMsg);
  }
}
