import { mockProducts } from "./mockProducts";
import type { CmsProduct } from "../types/product.types";

const STORAGE_KEY = "smartbin-cms-products";
const MEDIA_DELETION_TOMBSTONES_KEY = "smartbin-cms-media-deletion-tombstones";
const MEDIA_REPLACEMENT_TOMBSTONES_KEY =
  "smartbin-cms-media-replacement-tombstones";
const PRODUCT_WRITE_LOCK_KEY = `${STORAGE_KEY}-lock`;
export const MEDIA_REFERENCE_REMOVED_EVENT =
  "smartbin-cms-media-reference-removed";

type MediaDeletionTombstone = {
  mediaId: string;
  mediaUrl?: string;
};

type MediaReplacementTombstone = {
  mediaId: string;
  currentUrl: string;
};

function getMediaDeletionTombstones(): MediaDeletionTombstone[] {
  if (typeof window === "undefined") return [];

  try {
    const stored = window.localStorage.getItem(MEDIA_DELETION_TOMBSTONES_KEY);
    const parsed: unknown = stored ? JSON.parse(stored) : [];
    return Array.isArray(parsed)
      ? parsed.filter((item): item is MediaDeletionTombstone =>
          Boolean(
            item &&
            typeof item === "object" &&
            typeof (item as MediaDeletionTombstone).mediaId === "string",
          ),
        )
      : [];
  } catch {
    return [];
  }
}

function saveMediaDeletionTombstones(tombstones: MediaDeletionTombstone[]) {
  try {
    if (tombstones.length === 0) {
      window.localStorage.removeItem(MEDIA_DELETION_TOMBSTONES_KEY);
    } else {
      window.localStorage.setItem(
        MEDIA_DELETION_TOMBSTONES_KEY,
        JSON.stringify(tombstones),
      );
    }
    return true;
  } catch {
    return false;
  }
}

function getMediaReplacementTombstones(): MediaReplacementTombstone[] {
  if (typeof window === "undefined") return [];

  try {
    const stored = window.localStorage.getItem(
      MEDIA_REPLACEMENT_TOMBSTONES_KEY,
    );
    const parsed: unknown = stored ? JSON.parse(stored) : [];
    return Array.isArray(parsed)
      ? parsed.filter((item): item is MediaReplacementTombstone =>
          Boolean(
            item &&
            typeof item === "object" &&
            typeof (item as MediaReplacementTombstone).mediaId === "string" &&
            typeof (item as MediaReplacementTombstone).currentUrl === "string",
          ),
        )
      : [];
  } catch {
    return [];
  }
}

function saveMediaReplacementTombstones(
  tombstones: MediaReplacementTombstone[],
) {
  try {
    if (tombstones.length === 0) {
      window.localStorage.removeItem(MEDIA_REPLACEMENT_TOMBSTONES_KEY);
    } else {
      window.localStorage.setItem(
        MEDIA_REPLACEMENT_TOMBSTONES_KEY,
        JSON.stringify(tombstones),
      );
    }
    return true;
  } catch {
    return false;
  }
}

export function markMediaDeletionPending(mediaId: string, mediaUrl?: string) {
  const tombstones = getMediaDeletionTombstones().filter(
    (tombstone) => tombstone.mediaId !== mediaId,
  );
  return saveMediaDeletionTombstones([...tombstones, { mediaId, mediaUrl }]);
}

export function clearMediaDeletionPending(mediaId: string) {
  return saveMediaDeletionTombstones(
    getMediaDeletionTombstones().filter(
      (tombstone) => tombstone.mediaId !== mediaId,
    ),
  );
}

export function isMediaDeletionPending(mediaId: string, mediaUrl?: string) {
  return getMediaDeletionTombstones().some(
    (tombstone) =>
      tombstone.mediaId === mediaId &&
      (mediaUrl === undefined || tombstone.mediaUrl === mediaUrl),
  );
}

export function isMediaUrlOperationPending(mediaUrl: string) {
  return (
    getMediaDeletionTombstones().some(
      (tombstone) => tombstone.mediaUrl === mediaUrl,
    ) ||
    getMediaReplacementTombstones().some(
      (tombstone) => tombstone.currentUrl === mediaUrl,
    )
  );
}

export function markMediaReplacementPending(
  currentUrl: string,
  mediaId: string,
) {
  const tombstones = getMediaReplacementTombstones().filter(
    (tombstone) => tombstone.mediaId !== mediaId,
  );
  return saveMediaReplacementTombstones([
    ...tombstones,
    { currentUrl, mediaId },
  ]);
}

export function clearMediaReplacementPending(mediaId: string) {
  return saveMediaReplacementTombstones(
    getMediaReplacementTombstones().filter(
      (tombstone) => tombstone.mediaId !== mediaId,
    ),
  );
}

function referencesPendingMedia(images: string[]) {
  const deletionPending = getMediaDeletionTombstones().some((tombstone) =>
    images.some(
      (image) =>
        image === `media:${tombstone.mediaId}` ||
        (tombstone.mediaUrl !== undefined && image === tombstone.mediaUrl),
    ),
  );

  return (
    deletionPending ||
    getMediaReplacementTombstones().some((tombstone) =>
      images.includes(tombstone.currentUrl),
    )
  );
}

async function withProductWriteLock<T>(operation: () => T | Promise<T>) {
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
    return navigatorWithLocks.locks.request(PRODUCT_WRITE_LOCK_KEY, operation);
  }

  const owner = `${Date.now()}-${crypto.randomUUID()}`;
  const expiresAt = Date.now() + 5_000;

  while (true) {
    const rawLock = window.localStorage.getItem(PRODUCT_WRITE_LOCK_KEY);
    let lock: { owner: string; expiresAt: number } | null = null;
    try {
      lock = rawLock ? JSON.parse(rawLock) : null;
    } catch {
      lock = null;
    }

    if (!lock || lock.expiresAt < Date.now()) {
      const nextLock = JSON.stringify({ owner, expiresAt });
      window.localStorage.setItem(PRODUCT_WRITE_LOCK_KEY, nextLock);

      if (window.localStorage.getItem(PRODUCT_WRITE_LOCK_KEY) !== nextLock) {
        continue;
      }

      try {
        return await operation();
      } finally {
        if (window.localStorage.getItem(PRODUCT_WRITE_LOCK_KEY) === nextLock) {
          window.localStorage.removeItem(PRODUCT_WRITE_LOCK_KEY);
        }
      }
    }

    await new Promise((resolve) => window.setTimeout(resolve, 10));
  }
}

export function getProductItems(): CmsProduct[] {
  if (typeof window === "undefined") return mockProducts;

  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : mockProducts;
  } catch {
    return mockProducts;
  }
}

export function saveProductItems(products: CmsProduct[]): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(products));
    return true;
  } catch {
    return false;
  }
}

export function upsertProduct(product: CmsProduct) {
  return withProductWriteLock(() => {
    // Check while holding the same lock used by media-reference removal.
    if (referencesPendingMedia(product.images)) return false;

    const products = getProductItems();
    const exists = products.some((item) => item.id === product.id);
    return saveProductItems(
      exists
        ? products.map((item) => (item.id === product.id ? product : item))
        : [product, ...products],
    );
  });
}

export function updateProductItems(
  update: (products: CmsProduct[]) => CmsProduct[],
) {
  return withProductWriteLock(() => {
    const latestProducts = getProductItems();
    const nextProducts = update(latestProducts);

    if (
      nextProducts.some((product) => referencesPendingMedia(product.images))
    ) {
      return null;
    }

    return saveProductItems(nextProducts) ? nextProducts : null;
  });
}

export async function removeMediaReferenceFromProducts(
  mediaId: string,
  mediaUrl?: string,
) {
  return withProductWriteLock(() => {
    if (!markMediaDeletionPending(mediaId, mediaUrl)) return false;

    const mediaReference = `media:${mediaId}`;
    const updatedAt = new Date().toISOString().slice(0, 10);
    const products = getProductItems();
    let changed = false;

    const next = products.map((product) => {
      if (
        !product.images.some(
          (image) => image === mediaReference || image === mediaUrl,
        )
      ) {
        return product;
      }

      changed = true;
      const nextProduct = {
        ...product,
        images: product.images.filter(
          (image) => image !== mediaReference && image !== mediaUrl,
        ),
        updatedAt,
      };

      if (
        nextProduct.status === "published" &&
        nextProduct.images.length === 0
      ) {
        nextProduct.status = "unpublished";
      }

      return nextProduct;
    });

    if (!changed) return true;

    const saved = saveProductItems(next);
    if (saved && typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent(MEDIA_REFERENCE_REMOVED_EVENT, {
          detail: { mediaId, mediaUrl },
        }),
      );
    }
    return saved;
  });
}

export function restoreProductSnapshot(
  products: CmsProduct[],
  mediaId: string,
  replacementCurrentUrl?: string,
  deletedMediaUrl?: string,
) {
  return withProductWriteLock(() => {
    const mediaReference = `media:${mediaId}`;
    const latestProducts = getProductItems();
    const snapshotById = new Map(
      products.map((product) => [product.id, product]),
    );
    const nextProducts = latestProducts.map((latestProduct) => {
      const snapshotProduct = snapshotById.get(latestProduct.id);
      if (!snapshotProduct) return latestProduct;

      const expectedImages = replacementCurrentUrl
        ? snapshotProduct.images.map((image) =>
            image === replacementCurrentUrl ? mediaReference : image,
          )
        : snapshotProduct.images.filter(
            (image) => image !== mediaReference && image !== deletedMediaUrl,
          );
      const mediaOperationChangedProduct = replacementCurrentUrl
        ? snapshotProduct.images.includes(replacementCurrentUrl)
        : snapshotProduct.images.some(
            (image) => image === mediaReference || image === deletedMediaUrl,
          );

      if (
        !mediaOperationChangedProduct ||
        latestProduct.images.length !== expectedImages.length ||
        latestProduct.images.some(
          (image, index) => image !== expectedImages[index],
        )
      ) {
        return latestProduct;
      }

      const restoredStatus =
        !replacementCurrentUrl &&
        snapshotProduct.status === "published" &&
        expectedImages.length === 0 &&
        latestProduct.status === "unpublished"
          ? snapshotProduct.status
          : latestProduct.status;

      return {
        ...latestProduct,
        images: snapshotProduct.images,
        status: restoredStatus,
      };
    });
    const restored = saveProductItems(nextProducts);
    const tombstoneCleared = clearMediaDeletionPending(mediaId);
    const replacementTombstoneCleared = replacementCurrentUrl
      ? clearMediaReplacementPending(mediaId)
      : true;
    return restored && tombstoneCleared && replacementTombstoneCleared;
  });
}

export function replaceMediaUrlInProducts(
  currentUrl: string,
  replacementUrl: string,
) {
  const products = getProductItems();
  let changed = false;

  const next = products.map((product) => {
    if (!product.images.some((image) => image === currentUrl)) {
      return product;
    }

    changed = true;
    return {
      ...product,
      images: product.images.map((image) =>
        image === currentUrl ? replacementUrl : image,
      ),
    };
  });

  return changed ? saveProductItems(next) : true;
}

export function migrateMediaUrlToReferenceInProducts(
  currentUrl: string,
  mediaId: string,
) {
  return withProductWriteLock(() => {
    if (!markMediaReplacementPending(currentUrl, mediaId)) return false;

    const mediaReference = `media:${mediaId}`;
    const products = getProductItems();
    let changed = false;

    const next = products.map((product) => {
      if (!product.images.some((image) => image === currentUrl)) {
        return product;
      }

      changed = true;
      return {
        ...product,
        images: product.images.map((image) =>
          image === currentUrl ? mediaReference : image,
        ),
      };
    });

    return changed ? saveProductItems(next) : true;
  });
}
