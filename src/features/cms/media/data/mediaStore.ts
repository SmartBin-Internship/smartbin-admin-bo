import { listMediaItemsApi } from "@/services/media.service";
import { mockMedia } from "./mockMedia";
import type { MediaItem, MediaUsage } from "../types/media.types";

export const MEDIA_STORAGE_KEY = "smartbin-cms-media";
const STORAGE_KEY = MEDIA_STORAGE_KEY;
const VERSION_STORAGE_KEY = `${STORAGE_KEY}-version`;
const LOCK_KEY = `${STORAGE_KEY}-lock`;
const MEDIA_REFERENCE_PREFIX = "media:";

export function createMediaReference(mediaId: string) {
  return `${MEDIA_REFERENCE_PREFIX}${mediaId}`;
}

export function getMediaIdFromReference(reference: string) {
  return reference.startsWith(MEDIA_REFERENCE_PREFIX)
    ? reference.slice(MEDIA_REFERENCE_PREFIX.length)
    : null;
}

export function resolveMediaReference(reference: string) {
  const mediaId = getMediaIdFromReference(reference);
  if (!mediaId) return reference;
  return getMediaItems().find((item) => item.id === mediaId)?.url ?? null;
}

/**
 * Fetch the backend media library and mirror it into this local cache
 * (keeping any usage data already recorded there). `resolveMediaReference`
 * and `getMediaItems` only ever read this browser-local cache, not the
 * backend, so a fresh session that loads content referencing `media:<id>`
 * without first opening the Media Picker would otherwise resolve against an
 * empty cache — call this alongside any content/product fetch that may
 * surface persisted media references.
 *
 * The backend list is treated as authoritative: cached items absent from it
 * (deleted by another admin, or another tab/session) are dropped rather than
 * retained, so a stale cache can't make `resolveMediaReference` validate a
 * `media:<id>` reference that no longer exists.
 */
export async function hydrateMediaCache(): Promise<MediaItem[]> {
  const items = await listMediaItemsApi();
  await updateMediaItems((cached) => {
    const cachedById = new Map(cached.map((item) => [item.id, item]));
    return items.map((item) => ({
      ...item,
      usedBy: cachedById.get(item.id)?.usedBy ?? item.usedBy,
    }));
  });
  return items;
}

export async function syncProductMediaUsage(
  productId: string,
  productName: string,
  references: string[],
) {
  const referencedIds = new Set<string>();
  const referencedUrls = new Set<string>();

  for (const reference of references) {
    const mediaId = getMediaIdFromReference(reference);
    if (mediaId) {
      referencedIds.add(mediaId);
      continue;
    }

    referencedUrls.add(reference);
  }
  const usageId = `product:${productId}`;

  return updateMediaItems((media) =>
    media.map((item) => {
      const isReferenced =
        referencedIds.has(item.id) || referencedUrls.has(item.url);
      const withoutProduct = item.usedBy.filter(
        (usage) => usage.id !== usageId,
      );

      if (!isReferenced) {
        return { ...item, usedBy: withoutProduct };
      }

      return {
        ...item,
        usedBy: [
          ...withoutProduct,
          {
            id: usageId,
            label: productName || productId,
            module: "product" as const,
          },
        ],
      };
    }),
  );
}

export async function removeProductMediaUsage(productId: string) {
  const usageIds = new Set([productId, `product:${productId}`]);

  return updateMediaItems((media) =>
    media.map((item) => ({
      ...item,
      usedBy: item.usedBy.filter((usage) => !usageIds.has(usage.id)),
    })),
  );
}

export async function syncContentMediaUsage(
  contentId: string,
  contentTitle: string,
  reference?: string,
) {
  const usageId = `content:${contentId}`;
  const referencedIds = new Set<string>();
  const referencedUrls = new Set<string>();

  if (reference) {
    const mediaId = getMediaIdFromReference(reference);
    if (mediaId) {
      referencedIds.add(mediaId);
    } else {
      referencedUrls.add(reference);
    }
  }

  return updateMediaItems((media) =>
    media.map((item) => {
      const isReferenced =
        referencedIds.has(item.id) || referencedUrls.has(item.url);
      const withoutContent = item.usedBy.filter(
        (usage) => usage.id !== usageId,
      );

      if (!isReferenced) {
        return { ...item, usedBy: withoutContent };
      }

      return {
        ...item,
        usedBy: [
          ...withoutContent,
          {
            id: usageId,
            label: contentTitle || contentId,
            module: "content" as const,
          },
        ],
      };
    }),
  );
}

export async function removeContentMediaUsage(contentId: string) {
  const usageIds = new Set([contentId, `content:${contentId}`]);

  return updateMediaItems((media) =>
    media.map((item) => ({
      ...item,
      usedBy: item.usedBy.filter((usage) => !usageIds.has(usage.id)),
    })),
  );
}

function isMediaUsage(value: unknown): value is MediaUsage {
  if (!value || typeof value !== "object") return false;
  const usage = value as Partial<MediaUsage>;
  return (
    typeof usage.id === "string" &&
    typeof usage.label === "string" &&
    typeof usage.module === "string"
  );
}

function normalizeMediaItem(value: unknown): MediaItem | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Partial<MediaItem> & {
    type?: string;
    usage?: string;
  };

  if (
    typeof item.id !== "string" ||
    typeof item.name !== "string" ||
    typeof item.url !== "string" ||
    typeof item.mimeType !== "string" ||
    !item.mimeType.startsWith("image/")
  ) {
    return null;
  }

  const legacyUsage =
    typeof item.usage === "string" && item.usage !== "Unassigned"
      ? [
          {
            id: `legacy-${item.id}`,
            label: item.usage,
            module: "other" as const,
          },
        ]
      : [];

  return {
    id: item.id,
    name: item.name,
    url: item.url,
    mimeType: item.mimeType,
    size: typeof item.size === "number" ? item.size : 0,
    uploadedAt:
      typeof item.uploadedAt === "string" ? item.uploadedAt : "Unknown date",
    usedBy: Array.isArray(item.usedBy)
      ? item.usedBy.filter(isMediaUsage)
      : legacyUsage,
  };
}

export function getMediaItems(): MediaItem[] {
  if (typeof window === "undefined") return mockMedia;

  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return mockMedia;
    const parsed: unknown = JSON.parse(stored);
    return Array.isArray(parsed)
      ? parsed
          .map(normalizeMediaItem)
          .filter((item): item is MediaItem => item !== null)
      : mockMedia;
  } catch {
    return mockMedia;
  }
}

export function getSerializedMediaSize(media: MediaItem[]): number {
  return new Blob([JSON.stringify(media)]).size;
}

export function saveMediaItems(media: MediaItem[]): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(media));
    const currentVersion = Number(
      window.localStorage.getItem(VERSION_STORAGE_KEY) ?? "0",
    );
    window.localStorage.setItem(
      VERSION_STORAGE_KEY,
      String(Number.isFinite(currentVersion) ? currentVersion + 1 : 1),
    );
    return true;
  } catch {
    return false;
  }
}

function getLockOwner() {
  return `${Date.now()}-${crypto.randomUUID()}`;
}

async function withMediaWriteLock<T>(operation: () => Promise<T>): Promise<T> {
  const navigatorWithLocks = navigator as Navigator & {
    locks?: {
      request<T>(name: string, callback: () => T | Promise<T>): Promise<T>;
    };
  };

  if (typeof navigator !== "undefined" && navigatorWithLocks.locks) {
    return navigatorWithLocks.locks.request(LOCK_KEY, operation);
  }

  const owner = getLockOwner();
  const expiresAt = Date.now() + 5_000;

  while (true) {
    const rawLock = window.localStorage.getItem(LOCK_KEY);
    let lock: { owner: string; expiresAt: number } | null = null;
    try {
      lock = rawLock ? JSON.parse(rawLock) : null;
    } catch {
      lock = null;
    }

    if (!lock || lock.expiresAt < Date.now()) {
      window.localStorage.setItem(
        LOCK_KEY,
        JSON.stringify({ owner, expiresAt }),
      );

      try {
        const verified = window.localStorage.getItem(LOCK_KEY);
        if (verified !== JSON.stringify({ owner, expiresAt })) continue;
        return await operation();
      } finally {
        const currentLock = window.localStorage.getItem(LOCK_KEY);
        if (currentLock === JSON.stringify({ owner, expiresAt })) {
          window.localStorage.removeItem(LOCK_KEY);
        }
      }
    }

    await new Promise((resolve) => window.setTimeout(resolve, 10));
  }
}

/**
 * Apply a media mutation to the value currently in storage. This keeps a tab
 * that has been open for a while from writing its initial snapshot back over
 * changes made by another tab.
 */
export async function updateMediaItems(
  update: (media: MediaItem[]) => MediaItem[] | Promise<MediaItem[]>,
): Promise<boolean> {
  return withMediaWriteLock(async () => {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const version = window.localStorage.getItem(VERSION_STORAGE_KEY);
      const latestMedia = getMediaItems();

      if (window.localStorage.getItem(VERSION_STORAGE_KEY) !== version) {
        continue;
      }

      const nextMedia = await update(latestMedia);
      if (window.localStorage.getItem(VERSION_STORAGE_KEY) !== version) {
        continue;
      }

      if (saveMediaItems(nextMedia)) {
        return true;
      }
    }

    return false;
  });
}
