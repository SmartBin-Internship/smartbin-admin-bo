import { mockContents } from "./mockContents";
import type { CmsContent, ContentStatus } from "../types/content.type";
import {
  createMediaReference,
  getMediaIdFromReference,
  getMediaItems,
  resolveMediaReference,
  updateMediaItems,
} from "../../media/data/mediaStore";
import {
  isMediaDeletionPending,
  isMediaUrlOperationPending,
} from "../../products/data/productStore";

const STORAGE_KEY = "smartbin-cms-content";
const CONTENT_USAGE_MODULE = "content";
const CONTENT_WRITE_LOCK_KEY = `${STORAGE_KEY}-lock`;
const CONTENT_VERSION_KEY = `${STORAGE_KEY}-version`;
const CONTENT_DELETION_TOMBSTONES_KEY =
  "smartbin-cms-content-deletion-tombstones";
const CONTENT_REPLACEMENT_TOMBSTONES_KEY =
  "smartbin-cms-content-replacement-tombstones";
const CONTENT_ITEM_DELETION_TOMBSTONES_KEY =
  "smartbin-cms-content-item-deletion-tombstones";

type ContentDeletionTombstone = {
  mediaId: string;
  mediaUrl?: string;
};

type ContentReplacementTombstone = {
  mediaId: string;
  currentUrl: string;
};

type ContentItemDeletionTombstone = {
  contentId: string;
};

type StoredContentData = {
  version: number;
  items: CmsContent[];
};

function getStoredContentData(): StoredContentData {
  if (typeof window === "undefined") {
    return { version: 0, items: mockContents };
  }

  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) {
      return { version: 0, items: mockContents };
    }

    const parsed: unknown = JSON.parse(stored);

    if (
      parsed &&
      typeof parsed === "object" &&
      "items" in parsed &&
      Array.isArray((parsed as StoredContentData).items)
    ) {
      const data = parsed as Partial<StoredContentData>;

      return {
        version:
          typeof data.version === "number" && Number.isFinite(data.version)
            ? data.version
            : 0,
        items: (data.items as CmsContent[]).map((item) =>
          normalizeContent(item as Partial<CmsContent>),
        ),
      };
    }

    if (Array.isArray(parsed)) {
      return {
        version: Number(
          window.localStorage.getItem(CONTENT_VERSION_KEY) ?? "0",
        ),
        items: parsed.map((item) =>
          normalizeContent(item as Partial<CmsContent>),
        ),
      };
    }

    return { version: 0, items: mockContents };
  } catch {
    return { version: 0, items: mockContents };
  }
}

function getVersionFromStorageRecord(): number {
  if (typeof window === "undefined") return 0;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return 0;

    const parsed: unknown = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === "object" &&
      "version" in parsed &&
      typeof (parsed as { version?: unknown }).version === "number" &&
      Number.isFinite((parsed as { version?: number }).version)
    ) {
      return (parsed as { version: number }).version;
    }
  } catch {
    // Ignore malformed content records and fall back to the version key.
  }

  return 0;
}

function getVersionFromLegacyStorageKey(): number {
  if (typeof window === "undefined") return 0;

  const raw = window.localStorage.getItem(CONTENT_VERSION_KEY);
  const version = Number(raw ?? "0");

  return Number.isFinite(version) && version >= 0 ? version : 0;
}

function getContentVersion(): number {
  const recordVersion = getVersionFromStorageRecord();
  const versionKeyVersion = getVersionFromLegacyStorageKey();
  const currentVersion = Math.max(recordVersion, versionKeyVersion);

  if (recordVersion !== currentVersion && currentVersion > recordVersion) {
    try {
      const items = getStoredContentData().items;
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ version: currentVersion, items }),
      );
    } catch {
      // Ignore storage failures and continue with the higher version.
    }
  }

  return currentVersion;
}

export function createContentMediaReference(mediaId: string) {
  return createMediaReference(mediaId);
}

export function getContentMediaIdFromReference(reference?: string) {
  if (!reference) return null;

  const mediaId = getMediaIdFromReference(reference);
  if (mediaId) return mediaId;

  const directUrlMatch = getMediaItems().find(
    (item: { url: string; id: string }) => item.url === reference,
  );
  return directUrlMatch?.id ?? null;
}

function normalizeContent(item: Partial<CmsContent>): CmsContent {
  const normalized = {
    ...(item as CmsContent),
    type: item.type ?? "page",
  };

  if ("image" in item || "imageUrl" in item) {
    const image = item.image ?? item.imageUrl ?? "";
    normalized.image = image;
    normalized.imageUrl = item.imageUrl ?? image;
  }

  return normalized;
}

export function getContentItems(): CmsContent[] {
  return getStoredContentData().items;
}

export function saveContentItems(
  contents: CmsContent[],
  expectedVersion?: number,
): boolean {
  try {
    const currentVersion = getContentVersion();

    if (
      expectedVersion !== undefined &&
      (!Number.isFinite(expectedVersion) || expectedVersion !== currentVersion)
    ) {
      return false;
    }

    const nextVersion = currentVersion + 1;
    const normalized = contents.map((item) =>
      normalizeContent(item as Partial<CmsContent>),
    );

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    window.localStorage.setItem(CONTENT_VERSION_KEY, String(nextVersion));

    return window.localStorage.getItem(STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

export async function upsertContent(content: CmsContent) {
  try {
    return await withContentWriteLock((expectedVersion) => {
      const image = content.image ?? content.imageUrl ?? "";
      const mediaId = getContentMediaIdFromReference(image);
      const urlOperationPending =
        !mediaId &&
        (isMediaUrlOperationPending(image) ||
          isContentMediaUrlOperationPending(image));

      if (
        urlOperationPending ||
        (mediaId &&
          (!resolveMediaReference(image) ||
            isMediaDeletionPending(mediaId) ||
            getContentDeletionTombstones().some(
              (tombstone) => tombstone.mediaId === mediaId,
            )))
      ) {
        return false;
      }

      const contents = getContentItems();
      if (isContentItemDeletionPending(content.id)) {
        return false;
      }
      const exists = contents.some((item) => item.id === content.id);
      const nextContents = exists
        ? contents.map((item) => (item.id === content.id ? content : item))
        : [content, ...contents];

      return saveContentItems(nextContents, expectedVersion);
    });
  } catch {
    return false;
  }
}

export async function updateContentStatus(
  contentId: string,
  status: ContentStatus,
) {
  try {
    return await withContentWriteLock((expectedVersion) => {
      const contents = getContentItems();
      const content = contents.find((item) => item.id === contentId);

      if (!content) {
        return {
          saved: false,
          contents,
          error: "Content item was not found.",
        };
      }

      const image = content.image ?? content.imageUrl ?? "";
      const mediaId = getContentMediaIdFromReference(image);

      const mediaOperationPending =
        !mediaId &&
        (isMediaUrlOperationPending(image) ||
          isContentMediaUrlOperationPending(image));

      const mediaReferencePending =
        mediaId &&
        (isMediaDeletionPending(mediaId) ||
          getContentDeletionTombstones().some(
            (tombstone) => tombstone.mediaId === mediaId,
          ) ||
          getContentReplacementTombstones().some(
            (tombstone) => tombstone.mediaId === mediaId,
          ));

      if (mediaOperationPending || mediaReferencePending) {
        return {
          saved: false,
          contents,
          error:
            "This content is currently being updated by a media operation. Please try again.",
        };
      }

      const nextContents = contents.map((item) =>
        item.id === contentId
          ? {
              ...item,
              status,
              updatedAt: new Date().toISOString().slice(0, 10),
            }
          : item,
      );

      if (!saveContentItems(nextContents, expectedVersion)) {
        return {
          saved: false,
          contents,
          error:
            "We could not save that change because browser storage is unavailable.",
        };
      }

      return {
        saved: true,
        contents: nextContents,
      };
    });
  } catch {
    return {
      saved: false,
      contents: getContentItems(),
      error: "We could not save that change.",
    };
  }
}

export async function removeContentItem(contentId: string) {
  try {
    return await withContentWriteLock(async (expectedVersion) => {
      // Mark the content item as deleting before touching either
      // content storage or media usage.
      if (!markContentItemDeletionPending(contentId)) {
        return {
          contents: getContentItems(),
          deleted: false,
          saved: false,
        };
      }

      try {
        const contents = getContentItems();
        const content = contents.find((item) => item.id === contentId);

        if (!content) {
          return {
            contents,
            deleted: false,
            saved: true,
          };
        }

        // Remove the media usage while the content deletion tombstone
        // is already active. A concurrent content save is therefore
        // rejected by upsertContent().
        const usageId = `content:${contentId}`;

        const mediaUsageRemoved = await updateMediaItems((media) =>
          media.map((item) => ({
            ...item,
            usedBy: item.usedBy.filter(
              (usage) => usage.id !== usageId && usage.id !== contentId,
            ),
          })),
        );

        if (!mediaUsageRemoved) {
          return {
            contents,
            deleted: false,
            saved: false,
          };
        }

        const next = contents.filter((item) => item.id !== contentId);

        if (!saveContentItems(next, expectedVersion)) {
          return {
            contents,
            deleted: false,
            saved: false,
          };
        }

        return {
          contents: next,
          deleted: true,
          saved: true,
        };
      } finally {
        clearContentItemDeletionPending(contentId);
      }
    });
  } catch {
    return {
      contents: getContentItems(),
      deleted: false,
      saved: false,
    };
  }
}

function getContentDeletionTombstones(): ContentDeletionTombstone[] {
  if (typeof window === "undefined") return [];

  try {
    const stored = window.localStorage.getItem(CONTENT_DELETION_TOMBSTONES_KEY);
    const parsed: unknown = stored ? JSON.parse(stored) : [];
    return Array.isArray(parsed)
      ? parsed.filter((item): item is ContentDeletionTombstone =>
          Boolean(
            item &&
            typeof item === "object" &&
            typeof (item as ContentDeletionTombstone).mediaId === "string",
          ),
        )
      : [];
  } catch {
    return [];
  }
}

function saveContentDeletionTombstones(tombstones: ContentDeletionTombstone[]) {
  try {
    if (tombstones.length === 0) {
      window.localStorage.removeItem(CONTENT_DELETION_TOMBSTONES_KEY);
    } else {
      window.localStorage.setItem(
        CONTENT_DELETION_TOMBSTONES_KEY,
        JSON.stringify(tombstones),
      );
    }
    return true;
  } catch {
    return false;
  }
}

function getContentItemDeletionTombstones(): ContentItemDeletionTombstone[] {
  if (typeof window === "undefined") return [];

  try {
    const stored = window.localStorage.getItem(
      CONTENT_ITEM_DELETION_TOMBSTONES_KEY,
    );
    const parsed: unknown = stored ? JSON.parse(stored) : [];

    return Array.isArray(parsed)
      ? parsed.filter((item): item is ContentItemDeletionTombstone =>
          Boolean(
            item &&
            typeof item === "object" &&
            typeof (item as ContentItemDeletionTombstone).contentId ===
              "string",
          ),
        )
      : [];
  } catch {
    return [];
  }
}

function saveContentItemDeletionTombstones(
  tombstones: ContentItemDeletionTombstone[],
) {
  try {
    if (tombstones.length === 0) {
      window.localStorage.removeItem(CONTENT_ITEM_DELETION_TOMBSTONES_KEY);
    } else {
      window.localStorage.setItem(
        CONTENT_ITEM_DELETION_TOMBSTONES_KEY,
        JSON.stringify(tombstones),
      );
    }

    return true;
  } catch {
    return false;
  }
}

function markContentItemDeletionPending(contentId: string) {
  const tombstones = getContentItemDeletionTombstones().filter(
    (tombstone) => tombstone.contentId !== contentId,
  );

  return saveContentItemDeletionTombstones([...tombstones, { contentId }]);
}

function clearContentItemDeletionPending(contentId: string) {
  return saveContentItemDeletionTombstones(
    getContentItemDeletionTombstones().filter(
      (tombstone) => tombstone.contentId !== contentId,
    ),
  );
}

function isContentItemDeletionPending(contentId: string) {
  return getContentItemDeletionTombstones().some(
    (tombstone) => tombstone.contentId === contentId,
  );
}

function getContentReplacementTombstones(): ContentReplacementTombstone[] {
  if (typeof window === "undefined") return [];

  try {
    const stored = window.localStorage.getItem(
      CONTENT_REPLACEMENT_TOMBSTONES_KEY,
    );
    const parsed: unknown = stored ? JSON.parse(stored) : [];
    return Array.isArray(parsed)
      ? parsed.filter((item): item is ContentReplacementTombstone =>
          Boolean(
            item &&
            typeof item === "object" &&
            typeof (item as ContentReplacementTombstone).mediaId === "string" &&
            typeof (item as ContentReplacementTombstone).currentUrl ===
              "string",
          ),
        )
      : [];
  } catch {
    return [];
  }
}

function saveContentReplacementTombstones(
  tombstones: ContentReplacementTombstone[],
) {
  try {
    if (tombstones.length === 0) {
      window.localStorage.removeItem(CONTENT_REPLACEMENT_TOMBSTONES_KEY);
    } else {
      window.localStorage.setItem(
        CONTENT_REPLACEMENT_TOMBSTONES_KEY,
        JSON.stringify(tombstones),
      );
    }
    return true;
  } catch {
    return false;
  }
}

export function markContentDeletionPending(mediaId: string, mediaUrl?: string) {
  const tombstones = getContentDeletionTombstones().filter(
    (tombstone) => tombstone.mediaId !== mediaId,
  );
  return saveContentDeletionTombstones([...tombstones, { mediaId, mediaUrl }]);
}

export function clearContentDeletionPending(mediaId: string) {
  return saveContentDeletionTombstones(
    getContentDeletionTombstones().filter(
      (tombstone) => tombstone.mediaId !== mediaId,
    ),
  );
}

export function markContentReplacementPending(
  currentUrl: string,
  mediaId: string,
) {
  const tombstones = getContentReplacementTombstones().filter(
    (tombstone) => tombstone.mediaId !== mediaId,
  );
  return saveContentReplacementTombstones([
    ...tombstones,
    { currentUrl, mediaId },
  ]);
}

export function clearContentReplacementPending(mediaId: string) {
  return saveContentReplacementTombstones(
    getContentReplacementTombstones().filter(
      (tombstone) => tombstone.mediaId !== mediaId,
    ),
  );
}

export function isContentMediaUrlOperationPending(mediaUrl: string) {
  return (
    getContentDeletionTombstones().some(
      (tombstone) => tombstone.mediaUrl === mediaUrl,
    ) ||
    getContentReplacementTombstones().some(
      (tombstone) => tombstone.currentUrl === mediaUrl,
    )
  );
}

function updateContentImages(
  contents: CmsContent[],
  updater: (image: string) => string,
) {
  return contents.map((content) => {
    const nextImage = updater(content.image ?? content.imageUrl ?? "");
    if (nextImage === (content.image ?? content.imageUrl ?? "")) {
      return content;
    }

    return {
      ...content,
      image: nextImage,
      imageUrl: nextImage,
    };
  });
}

async function operationWithContentVersionCheck<T>(
  operation: () => T | Promise<T>,
  expectedLock: string,
  expectedVersion: string,
): Promise<T | null> {
  const actualLock = window.localStorage.getItem(CONTENT_WRITE_LOCK_KEY);
  const actualVersion = String(getContentVersion());
  console.log("VERSION CHECK BEFORE OPERATION:", {
    expectedLock,
    actualLock,
    expectedVersion,
    actualVersion,
    lockMatches: actualLock === expectedLock,
    versionMatches: actualVersion === expectedVersion,
  });

  if (actualLock !== expectedLock || actualVersion !== expectedVersion) {
    console.log("VERSION CHECK FAILED BEFORE OPERATION");
    return null;
  }

  try {
    console.log("STARTING OPERATION");

    const result = await operation();

    console.log("OPERATION FINISHED:", {
      result,
      lockAfterOperation: window.localStorage.getItem(CONTENT_WRITE_LOCK_KEY),
      versionAfterOperation:
        window.localStorage.getItem(CONTENT_VERSION_KEY) ?? "0",
    });

    return result;
  } finally {
    const currentLock = window.localStorage.getItem(CONTENT_WRITE_LOCK_KEY);

    console.log("RELEASING LOCK:", {
      expectedLock,
      currentLock,
      ownsLock: currentLock === expectedLock,
    });

    if (currentLock === expectedLock) {
      window.localStorage.removeItem(CONTENT_WRITE_LOCK_KEY);
    }
  }
}

async function withContentWriteLock<T>(
  operation: (expectedVersion: number) => T | Promise<T>,
) {
  console.log(
    "CONTENT LOCK:",
    typeof navigator !== "undefined" ? navigator.locks : "no navigator",
  );

  const navigatorWithLocks =
    typeof navigator !== "undefined"
      ? (navigator as Navigator & {
          locks?: {
            request<T>(
              name: string,
              callback: () => T | Promise<T>,
            ): Promise<T>;
          };
        })
      : null;

  if (navigatorWithLocks?.locks) {
    return navigatorWithLocks.locks.request(CONTENT_WRITE_LOCK_KEY, () =>
      operation(getContentVersion()),
    );
  }

  const owner = `${Date.now()}-${crypto.randomUUID()}`;
  const leaseDuration = 5_000;

  while (true) {
    const now = Date.now();
    const rawLock = window.localStorage.getItem(CONTENT_WRITE_LOCK_KEY);

    let lock: { owner: string; expiresAt: number } | null = null;

    try {
      lock = rawLock ? JSON.parse(rawLock) : null;
    } catch {
      lock = null;
    }

    if (!lock || lock.expiresAt <= now) {
      /*
       * Recompute the lease on every acquisition attempt.
       * This prevents a waiter from acquiring an already-expired lease.
       */
      const expiresAt = Date.now() + leaseDuration;
      const nextLock = JSON.stringify({ owner, expiresAt });

      window.localStorage.setItem(CONTENT_WRITE_LOCK_KEY, nextLock);

      /*
       * Verify that this tab still owns the lock.
       */
      if (window.localStorage.getItem(CONTENT_WRITE_LOCK_KEY) !== nextLock) {
        continue;
      }
      const storedLock = window.localStorage.getItem(CONTENT_WRITE_LOCK_KEY);

      console.log("LOCK ATTEMPT:", {
        nextLock,
        storedLock,
        matches: storedLock === nextLock,
      });

      /*
       * Verify that this tab still owns the lock.
       */
      if (storedLock !== nextLock) {
        console.log("LOCK FAILED - RETRYING");
        continue;
      }

      /*
       * Capture the content version after acquiring the lock.
       * The version must remain unchanged until the operation commits.
       */
      const startVersion = String(getContentVersion());

      console.log("LOCK ACQUIRED:", {
        startVersion,
        lock: window.localStorage.getItem(CONTENT_WRITE_LOCK_KEY),
      });
      const result = await operationWithContentVersionCheck(
        () => operation(Number(startVersion)),
        nextLock,
        startVersion,
      );

      if (result !== null) {
        return result;
      }

      continue;
    }

    await new Promise((resolve) => window.setTimeout(resolve, 10));
  }
}

export async function migrateMediaUrlToReferenceInContent(
  currentUrl: string,
  mediaId: string,
) {
  return withContentWriteLock((expectedVersion) => {
    if (!markContentReplacementPending(currentUrl, mediaId)) return false;

    const mediaReference = createMediaReference(mediaId);
    const contents = getContentItems();
    let changed = false;

    const next = updateContentImages(contents, (image) => {
      if (image !== currentUrl) return image;
      changed = true;
      return mediaReference;
    });

    return changed ? saveContentItems(next, expectedVersion) : true;
  });
}

export async function removeMediaReferenceFromContent(
  mediaId: string,
  mediaUrl?: string,
) {
  return withContentWriteLock((expectedVersion) => {
    if (!markContentDeletionPending(mediaId, mediaUrl)) return false;

    const mediaReference = createMediaReference(mediaId);
    const contents = getContentItems();
    let changed = false;

    const next = updateContentImages(contents, (image) => {
      if (
        image === mediaReference ||
        (mediaUrl !== undefined && image === mediaUrl)
      ) {
        changed = true;
        return "";
      }
      return image;
    });

    return changed ? saveContentItems(next, expectedVersion) : true;
  });
}

export function restoreContentSnapshot(
  contents: CmsContent[],
  mediaId: string,
  replacementCurrentUrl?: string,
  deletedMediaUrl?: string,
) {
  return withContentWriteLock((expectedVersion) => {
    const mediaReference = createMediaReference(mediaId);
    const latestContents = getContentItems();
    const snapshotById = new Map(
      contents.map((content) => [content.id, content]),
    );

    const nextContents = latestContents.map((latestContent) => {
      const snapshotContent = snapshotById.get(latestContent.id);
      if (!snapshotContent) return latestContent;

      const snapshotImage =
        snapshotContent.image ?? snapshotContent.imageUrl ?? "";
      const latestImage = latestContent.image ?? latestContent.imageUrl ?? "";
      const expectedImage = replacementCurrentUrl
        ? snapshotImage === replacementCurrentUrl
          ? mediaReference
          : snapshotImage
        : snapshotImage === mediaReference || snapshotImage === deletedMediaUrl
          ? ""
          : snapshotImage;
      const mediaOperationChangedContent = replacementCurrentUrl
        ? snapshotImage === replacementCurrentUrl
        : snapshotImage === mediaReference || snapshotImage === deletedMediaUrl;

      if (!mediaOperationChangedContent || latestImage !== expectedImage) {
        return latestContent;
      }

      return {
        ...latestContent,
        image: snapshotImage,
        imageUrl: snapshotContent.imageUrl ?? snapshotImage,
      };
    });

    const restored = saveContentItems(nextContents, expectedVersion);
    const tombstoneCleared = clearContentDeletionPending(mediaId);
    const replacementTombstoneCleared = replacementCurrentUrl
      ? clearContentReplacementPending(mediaId)
      : true;
    return restored && tombstoneCleared && replacementTombstoneCleared;
  });
}

export async function restoreContentItemIfUnchanged(
  contentId: string,
  expectedContent: CmsContent,
  previousContentOrContents?: CmsContent | CmsContent[],
) {
  return withContentWriteLock((expectedVersion) => {
    const latestContents = getContentItems();
    const latestContent = latestContents.find(
      (content) => content.id === contentId,
    );
    const previousContent = Array.isArray(previousContentOrContents)
      ? previousContentOrContents.find((content) => content.id === contentId)
      : previousContentOrContents;

    if (!latestContent) {
      return false;
    }

    const latestSignature = JSON.stringify(latestContent);
    const expectedSignature = JSON.stringify(expectedContent);

    if (latestSignature !== expectedSignature) {
      return false;
    }

    const nextContents = previousContent
      ? latestContents.map((content) =>
          content.id === contentId ? previousContent : content,
        )
      : latestContents.filter((content) => content.id !== contentId);

    return saveContentItems(nextContents, expectedVersion);
  });
}

export function syncContentMediaUsage(
  contentId: string,
  contentTitle: string,
  reference?: string,
) {
  return import("../../media/data/mediaStore").then(({ updateMediaItems }) => {
    const mediaId = getContentMediaIdFromReference(reference);
    const usageId = `content:${contentId}`;

    return updateMediaItems((media) =>
      media.map((item) => {
        const withoutContent = item.usedBy.filter(
          (usage) => usage.id !== usageId,
        );

        if (!mediaId || item.id !== mediaId) {
          return { ...item, usedBy: withoutContent };
        }

        return {
          ...item,
          usedBy: [
            ...withoutContent,
            {
              id: usageId,
              label: contentTitle || contentId,
              module: CONTENT_USAGE_MODULE,
            },
          ],
        };
      }),
    );
  });
}

export function removeContentMediaUsage(contentId: string) {
  return import("../../media/data/mediaStore").then(({ updateMediaItems }) => {
    const usageIds = new Set([contentId, `content:${contentId}`]);
    return updateMediaItems((media) =>
      media.map((item) => ({
        ...item,
        usedBy: item.usedBy.filter((usage) => !usageIds.has(usage.id)),
      })),
    );
  });
}
