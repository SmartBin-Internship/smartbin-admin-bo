import { authenticatedFetch, type RecordPresence } from "./api";
import type { MediaItem } from "@/features/cms/media/types/media.types";

/** Shape returned by the backend's POST /media (MinIO-backed upload). */
export interface UploadedMedia {
  /** Object key inside the MinIO bucket — needed to delete the file later. */
  key: string;
  /** Publicly reachable URL the frontend can render directly. */
  url: string;
  name: string;
  mimeType: string;
  size: number;
}

async function extractErrorMessage(
  res: Response,
  fallbackMessage: string,
): Promise<string> {
  try {
    const contentType = res.headers.get("content-type");
    if (contentType && contentType.includes("application/json")) {
      const errorData = await res.json().catch(() => null);
      if (errorData) {
        if (Array.isArray(errorData.message)) {
          return errorData.message.join(", ");
        }
        if (typeof errorData.message === "string" && errorData.message.trim()) {
          return errorData.message;
        }
      }
    }
  } catch {
    // Ignore — fall through to the generic message below.
  }
  return `${fallbackMessage} (Status ${res.status})`;
}

/** A media object as returned by GET /media (the whole MinIO bucket). */
export interface StoredMedia extends UploadedMedia {
  /** ISO timestamp of when the object was last written. */
  lastModified: string;
}

/** List every image in the media library (MinIO bucket). */
export async function listMediaApi(): Promise<StoredMedia[]> {
  const res = await authenticatedFetch("/media");

  if (!res.ok) {
    throw new Error(await extractErrorMessage(res, "Failed to load media"));
  }

  const json = await res.json();
  return json.data ?? json;
}

/** Map a backend media object onto the CMS UI's `MediaItem` shape. */
export function toMediaItem(stored: StoredMedia): MediaItem {
  return {
    id: stored.key,
    name: stored.name,
    url: stored.url,
    mimeType: stored.mimeType,
    size: stored.size,
    uploadedAt: stored.lastModified.slice(0, 10),
    usedBy: [],
    storageKey: stored.key,
  };
}

/** List the media library already mapped to the CMS UI's `MediaItem` shape. */
export async function listMediaItemsApi(): Promise<MediaItem[]> {
  const stored = await listMediaApi();
  return stored.map(toMediaItem);
}

/** Upload a single image to the backend, which stores it in MinIO. */
export async function uploadMediaApi(file: File): Promise<UploadedMedia> {
  const formData = new FormData();
  formData.append("file", file);

  const res = await authenticatedFetch("/media", {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    throw new Error(await extractErrorMessage(res, "Failed to upload image"));
  }

  const json = await res.json();
  return json.data ?? json;
}

/** Fetch a remote image URL server-side and store it in MinIO. */
export async function uploadMediaFromUrlApi(
  url: string,
  name?: string,
): Promise<UploadedMedia> {
  const res = await authenticatedFetch("/media/from-url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url, name: name || undefined }),
  });

  if (!res.ok) {
    throw new Error(
      await extractErrorMessage(res, "Failed to add image from URL"),
    );
  }

  const json = await res.json();
  return json.data ?? json;
}

/** Delete a previously uploaded image from MinIO by its object key. */
export async function deleteMediaApi(key: string): Promise<void> {
  const res = await authenticatedFetch(`/media/${encodeURIComponent(key)}`, {
    method: "DELETE",
  });

  if (!res.ok) {
    throw new Error(await extractErrorMessage(res, "Failed to delete image"));
  }
}

/**
 * Look the bucket up again to find out whether a delete actually landed, for
 * a caller whose DELETE failed without a usable answer.
 *
 * There is no per-key read endpoint (see the backend's media.controller.ts),
 * so presence is decided from the one listing `GET /media` returns. A listing
 * we could not fetch settles nothing, hence `unknown` rather than a guess —
 * see `RecordPresence`. Never throws, so a rollback path can always reach a
 * decision.
 */
export async function checkMediaPresence(key: string): Promise<RecordPresence> {
  try {
    const stored = await listMediaApi();
    return stored.some((item) => item.key === key) ? "present" : "deleted";
  } catch {
    return "unknown";
  }
}
