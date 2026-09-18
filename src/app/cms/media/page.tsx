"use client";

import Image from "next/image";
import Link from "next/link";
import {
  type ChangeEvent,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { Globe, Images, LoaderCircle, Search, Upload, X } from "lucide-react";

import DeleteConfirmDialog from "@/features/cms/shared/DeleteConfirmDialog";
import MediaCard from "@/features/cms/media/components/MediaCard";
import type {
  MediaItem,
  MediaUsage,
} from "@/features/cms/media/types/media.types";
import {
  checkMediaPresence,
  deleteMediaApi,
  listMediaItemsApi,
  uploadMediaApi,
  uploadMediaFromUrlApi,
} from "@/services/media.service";
import {
  getProductApi,
  listProductsApi,
  patchProductImagesApi,
} from "@/services/cms.service";
import type { CmsProduct } from "@/features/cms/products/types/product.types";
import type { CmsContent } from "@/features/cms/content/types/content.type";
import {
  getContentMediaUsage,
  restoreContentSnapshots,
  updateContentMediaReferences,
} from "@/features/cms/content/data/contentStore";

type UsageFilter = "all" | "used";

// Must match the backend's MinIO upload limit (see MAX_FILE_SIZE_BYTES in
// smartbin-be's media.controller.ts).
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
const MAX_FILE_MB = (MAX_FILE_SIZE_BYTES / (1024 * 1024)).toFixed(0);

// Bounds on a single multi-file selection so it can't fire an unbounded
// number of concurrent upload requests at the browser/API/MinIO: only this
// many uploads run at once, and a selection larger than the batch cap is
// rejected outright rather than silently queued or truncated.
const MAX_UPLOAD_BATCH = 20;
const UPLOAD_CONCURRENCY = 3;

/** Run `worker` over `items` with at most `limit` in flight at once. */
async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>,
): Promise<PromiseSettledResult<R>[]> {
  const results: PromiseSettledResult<R>[] = Array.from({
    length: items.length,
  });
  let nextIndex = 0;

  const runners = Array.from(
    { length: Math.min(limit, items.length) },
    async () => {
      while (nextIndex < items.length) {
        const current = nextIndex++;
        try {
          results[current] = {
            status: "fulfilled",
            value: await worker(items[current]),
          };
        } catch (reason) {
          results[current] = { status: "rejected", reason };
        }
      }
    },
  );

  await Promise.all(runners);
  return results;
}

/** A product whose `images` this operation actually patched, and what they were right before that patch. */
interface AppliedProductImageChange {
  id: string;
  before: string[];
}

/**
 * Thrown by `applyProductImageUpdate` when at least one product patch
 * rejected. Carries the changes that *did* succeed before the failure, so
 * callers can still roll those back instead of leaving them untracked (and
 * therefore unreverted) just because the overall call threw.
 */
class ProductImageUpdateError extends Error {
  constructor(public readonly appliedChanges: AppliedProductImageChange[]) {
    super("We could not update every product that uses this image.");
    this.name = "ProductImageUpdateError";
  }
}

export default function MediaPage() {
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRef = useRef<MediaItem[]>([]);
  const productsRef = useRef<CmsProduct[]>([]);
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);
  const [search, setSearch] = useState("");
  const [usageFilter, setUsageFilter] = useState<UsageFilter>("all");
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<{
    completed: number;
    total: number;
  } | null>(null);
  const [productsUnavailable, setProductsUnavailable] = useState(false);
  const [replaceTarget, setReplaceTarget] = useState<MediaItem | null>(null);
  const [preview, setPreview] = useState<MediaItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MediaItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  /**
   * Synchronous in-flight flag for the delete dialog, mirroring
   * `ProductManagement`. `setIsDeleting(true)` only schedules a render, so
   * two confirm clicks landing in the same React batch both get past a
   * state-only check and run this whole flow twice: each snapshots the
   * content, each strips the same references, and one can then fail its
   * versioned content patch and restore its snapshot — putting the
   * references back — while the other goes on to delete the MinIO object,
   * leaving content pointing at an image that is gone. A ref is written
   * before the first `await`, which is the only thing the second click can
   * see in time.
   */
  const isDeletingRef = useRef(false);
  const [isUrlDialogOpen, setIsUrlDialogOpen] = useState(false);
  const [remoteUrl, setRemoteUrl] = useState("");
  const [remoteName, setRemoteName] = useState("");
  const [remoteError, setRemoteError] = useState<string | null>(null);
  const [isAddingRemote, setIsAddingRemote] = useState(false);
  const remoteRequestIdRef = useRef(0);
  const urlDialogRef = useRef<HTMLDivElement>(null);
  const urlCloseButtonRef = useRef<HTMLButtonElement>(null);
  const urlPreviouslyFocusedRef = useRef<HTMLElement | null>(null);
  const previewDialogRef = useRef<HTMLDivElement>(null);
  const previewCloseButtonRef = useRef<HTMLButtonElement>(null);
  const previewPreviouslyFocusedRef = useRef<HTMLElement | null>(null);
  const urlDialogTitleId = useId();
  const previewDialogTitleId = useId();

  const closeRemoteDialog = () => {
    remoteRequestIdRef.current += 1;
    setIsAddingRemote(false);
    setIsUrlDialogOpen(false);
    setRemoteError(null);
  };

  const refreshMedia = async () => {
    const [latestMedia, productsOutcome] = await Promise.all([
      listMediaItemsApi(),
      // A product-list fetch failure shouldn't block the media grid from
      // loading, but it also must not be treated as "no products reference
      // this image" — that would let delete/replace silently drop live
      // product image references. Keep the last known-good product list for
      // usage display and flag the outage so destructive actions are
      // disabled until a fetch actually succeeds.
      listProductsApi().then(
        (products) => ({ ok: true as const, products }),
        (err: unknown) => ({ ok: false as const, err }),
      ),
    ]);

    const products = productsOutcome.ok
      ? productsOutcome.products
      : productsRef.current;
    setProductsUnavailable(!productsOutcome.ok);

    const usageByUrl = new Map<string, MediaUsage[]>();
    for (const product of products) {
      for (const url of product.images) {
        const usages = usageByUrl.get(url) ?? [];
        usages.push({
          id: `product:${product.id}`,
          label: product.name,
          module: "product",
        });
        usageByUrl.set(url, usages);
      }
    }

    // CMS Content (Home/About/Contact page sections) is a separate source of
    // "used by" — a page section's image or gallery field can reference this
    // media item without it ever appearing on a product.
    const contentUsageByMediaId = await getContentMediaUsage();

    const withUsage = latestMedia.map((item) => ({
      ...item,
      usedBy: [
        ...(usageByUrl.get(item.url) ?? []),
        ...(contentUsageByMediaId.get(item.id) ?? []),
      ],
    }));

    productsRef.current = products;
    mediaRef.current = withUsage;
    setMedia(withUsage);
    return withUsage;
  };

  /**
   * Fetch the live product list and find every product that references `url`
   * right now. Deliberately re-fetches rather than reading `productsRef`,
   * which only reflects the last successful `refreshMedia` — another admin
   * may have created or edited a product to use this image after this page
   * loaded, and such a product must still be in the candidate id list or its
   * reference would be missed. The actual "before" images used for the patch
   * and any later rollback are re-read fresh again, immediately before that
   * patch, in `applyProductImageUpdate`.
   */
  const findProductIdsForUrl = async (url: string): Promise<string[]> => {
    const products = await listProductsApi();
    return products
      .filter((product) => product.images.includes(url))
      .map((product) => product.id);
  };

  /**
   * Patch each candidate product so the reference either points at `nextUrl`
   * (replace) or is dropped entirely (`nextUrl` null, delete). Must run —
   * and succeed — before the underlying media object is removed, otherwise
   * published products are left pointing at a missing image.
   *
   * Re-reads each product immediately before patching it (rather than using
   * the possibly-stale `productsRef.current` snapshot) and sends an
   * images-only patch, so a concurrent edit another admin made to this
   * product's other fields — or even its images, elsewhere — isn't
   * overwritten by stale data. If the live images no longer contain `url`,
   * the product is left untouched (someone else already changed that
   * reference) and it's omitted from the returned change list.
   *
   * Uses `allSettled` rather than `all`: if one product's patch rejects, the
   * others that already succeeded must still be visible to the caller so
   * they can be rolled back — an `all` rejection would hide them. When any
   * patch rejects, throws a `ProductImageUpdateError` carrying the changes
   * that *did* succeed (rather than resolving with them), so a caller that
   * only unwraps the resolved value on success still gets those changes back
   * via the error and can roll them back.
   */
  const applyProductImageUpdate = async (
    productIds: string[],
    url: string,
    nextUrl: string | null,
  ): Promise<AppliedProductImageChange[]> => {
    if (productIds.length === 0) return [];

    const results = await Promise.allSettled(
      productIds.map(async (id): Promise<AppliedProductImageChange | null> => {
        const fresh = await getProductApi(id);
        if (!fresh.images.includes(url)) return null;

        const nextImages = nextUrl
          ? fresh.images.map((image) => (image === url ? nextUrl : image))
          : fresh.images.filter((image) => image !== url);
        await patchProductImagesApi(id, nextImages, fresh.version);
        return { id, before: fresh.images };
      }),
    );

    const appliedChanges = results
      .filter(
        (
          result,
        ): result is PromiseFulfilledResult<AppliedProductImageChange | null> =>
          result.status === "fulfilled",
      )
      .map((result) => result.value)
      .filter((change): change is AppliedProductImageChange => change !== null);

    if (results.some((result) => result.status === "rejected")) {
      throw new ProductImageUpdateError(appliedChanges);
    }

    return appliedChanges;
  };

  /**
   * Best-effort: undo `applyProductImageUpdate`'s change to each product it
   * actually patched. Rather than blindly overwriting each product's images
   * with its pre-operation state — which could clobber an edit another admin
   * made to that same product afterward — this re-reads each product's
   * *current* images and only reverses this operation's own change:
   *  - if nothing has touched the product since our patch, its pre-patch
   *    images are restored in full;
   *  - if a concurrent edit changed the product's images since, only this
   *    operation's own url/nextUrl substitution (or removal) is inverted
   *    within the *current* images, leaving the concurrent edit intact;
   *  - if this operation's own change is no longer present (already undone
   *    or superseded by someone else), the product is left untouched.
   */
  const revertProductImageUpdate = (
    changes: AppliedProductImageChange[],
    url: string,
    nextUrl: string | null,
  ) =>
    Promise.allSettled(
      changes.map(async ({ id, before }) => {
        const current = await getProductApi(id);

        const expectedAfterPatch = nextUrl
          ? before.map((image) => (image === url ? nextUrl : image))
          : before.filter((image) => image !== url);

        const unchangedSincePatch =
          current.images.length === expectedAfterPatch.length &&
          current.images.every((image, i) => image === expectedAfterPatch[i]);

        if (unchangedSincePatch) {
          await patchProductImagesApi(id, before, current.version);
          return;
        }

        if (nextUrl && current.images.includes(nextUrl)) {
          await patchProductImagesApi(
            id,
            current.images.map((image) => (image === nextUrl ? url : image)),
            current.version,
          );
          return;
        }

        if (!nextUrl && !current.images.includes(url)) {
          await patchProductImagesApi(
            id,
            [...current.images, url],
            current.version,
          );
        }
      }),
    );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      refreshMedia()
        .catch((err: unknown) => {
          setError(
            err instanceof Error
              ? err.message
              : "Could not load the media library.",
          );
        })
        .finally(() => setIsHydrated(true));
    }, 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!isUrlDialogOpen) return;

    urlPreviouslyFocusedRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    urlCloseButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeRemoteDialog();
        return;
      }

      if (event.key !== "Tab") return;

      const focusableElements =
        urlDialogRef.current?.querySelectorAll<HTMLElement>(
          'button:not(:disabled):not([hidden]):not([aria-hidden="true"]), input:not(:disabled):not([hidden]):not([aria-hidden="true"]), [href]:not([hidden]):not([aria-hidden="true"]), select:not(:disabled):not([hidden]):not([aria-hidden="true"]), textarea:not(:disabled):not([hidden]):not([aria-hidden="true"]), [tabindex]:not([tabindex="-1"]):not([hidden]):not([aria-hidden="true"])',
        );
      if (!focusableElements?.length) return;

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];
      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault();
        lastElement.focus();
      } else if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      urlPreviouslyFocusedRef.current?.focus();
      urlPreviouslyFocusedRef.current = null;
    };
  }, [isUrlDialogOpen]);

  useEffect(() => {
    if (!preview) return;

    previewPreviouslyFocusedRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    previewCloseButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setPreview(null);
        return;
      }

      if (event.key !== "Tab") return;

      const focusableElements =
        previewDialogRef.current?.querySelectorAll<HTMLElement>(
          'button:not(:disabled):not([hidden]):not([aria-hidden="true"]), input:not(:disabled):not([hidden]):not([aria-hidden="true"]), [href]:not([hidden]):not([aria-hidden="true"]), select:not(:disabled):not([hidden]):not([aria-hidden="true"]), textarea:not(:disabled):not([hidden]):not([aria-hidden="true"]), [tabindex]:not([tabindex="-1"]):not([hidden]):not([aria-hidden="true"])',
        );
      if (!focusableElements?.length) return;

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];
      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault();
        lastElement.focus();
      } else if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previewPreviouslyFocusedRef.current?.focus();
      previewPreviouslyFocusedRef.current = null;
    };
  }, [preview]);

  const filteredMedia = useMemo(() => {
    const query = search.trim().toLowerCase();
    return media.filter((item) => {
      if (usageFilter === "used" && item.usedBy.length === 0) return false;
      if (!query) return true;
      return (
        item.name.toLowerCase().includes(query) ||
        item.usedBy.some((usage) => usage.label.toLowerCase().includes(query))
      );
    });
  }, [media, search, usageFilter]);

  const usedCount = media.filter((item) => item.usedBy.length > 0).length;

  const addFiles = async (files: File[]) => {
    if (files.length === 0) return;
    if (uploadProgress) {
      setError("Please wait for the current upload batch to finish.");
      return;
    }
    if (files.length > MAX_UPLOAD_BATCH) {
      setError(`Select up to ${MAX_UPLOAD_BATCH} images at a time.`);
      return;
    }
    if (files.some((file) => !file.type.startsWith("image/"))) {
      setError("Only image files can be added to the Media Library.");
      return;
    }
    if (files.some((file) => file.size > MAX_FILE_SIZE_BYTES)) {
      setError(`Each image must be ${MAX_FILE_MB} MB or smaller.`);
      return;
    }

    let completed = 0;
    setUploadProgress({ completed: 0, total: files.length });

    // Bounded-concurrency queue: at most UPLOAD_CONCURRENCY uploads are ever
    // in flight, and per-file failures are collected (via allSettled-style
    // results) rather than aborting the whole batch, so one bad file doesn't
    // discard the files that already finished uploading.
    const results = await runWithConcurrency(
      files,
      UPLOAD_CONCURRENCY,
      async (file) => {
        const result = await uploadMediaApi(file);
        completed += 1;
        setUploadProgress({ completed, total: files.length });
        return result;
      },
    );
    setUploadProgress(null);

    const failures = results.filter(
      (result): result is PromiseRejectedResult => result.status === "rejected",
    );

    try {
      await refreshMedia();
    } catch {
      setError(
        failures.length > 0
          ? "Some images may have uploaded, but the library could not be refreshed."
          : "Images uploaded, but the library could not be refreshed.",
      );
      return;
    }

    if (failures.length === 0) {
      setError(null);
      return;
    }

    const firstFailureMessage =
      failures[0].reason instanceof Error ? failures[0].reason.message : null;

    setError(
      failures.length === files.length
        ? (firstFailureMessage ??
            "We could not upload those images. Please try again.")
        : `Uploaded ${files.length - failures.length} of ${files.length} images. ${failures.length} failed${firstFailureMessage ? `: ${firstFailureMessage}` : "."}`,
    );
  };

  const handleUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    void addFiles(files);
  };

  const handleAddRemoteImage = async () => {
    const requestId = ++remoteRequestIdRef.current;
    const trimmedUrl = remoteUrl.trim();
    let parsedUrl: URL;

    try {
      parsedUrl = new URL(trimmedUrl);
    } catch {
      setRemoteError(
        "Enter a valid image URL starting with http:// or https://.",
      );
      return;
    }

    // This is a UX nicety only, not the SSRF boundary: it's trivially
    // bypassed by calling the API directly and can't see through DNS. The
    // real guard is server-side, in smartbin-be's
    // MinioService.validateRemoteImageUrl, which re-checks every address
    // *after* DNS resolution (rejecting loopback/private/link-local ranges,
    // e.g. cloud metadata endpoints) and re-validates each redirect hop.
    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
      setRemoteError("Only http:// and https:// image URLs are supported.");
      return;
    }
    setRemoteError(null);
    setIsAddingRemote(true);

    try {
      await uploadMediaFromUrlApi(parsedUrl.toString(), remoteName.trim());
    } catch (err) {
      if (remoteRequestIdRef.current !== requestId) return;
      setIsAddingRemote(false);
      setRemoteError(
        err instanceof Error
          ? err.message
          : "We could not save that image to the Media Library. Please try again.",
      );
      return;
    }
    if (remoteRequestIdRef.current !== requestId) return;
    setIsAddingRemote(false);

    try {
      await refreshMedia();
    } catch {
      setRemoteError(
        "The image was saved, but the library could not be refreshed.",
      );
      return;
    }

    setRemoteUrl("");
    setRemoteName("");
    closeRemoteDialog();
  };

  const handleReplace = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !replaceTarget) return;
    if (productsUnavailable) {
      setError(
        "Product data could not be loaded, so we can't confirm which products use this image. Please try again once the media library finishes loading products.",
      );
      setReplaceTarget(null);
      return;
    }
    if (!file.type.startsWith("image/")) {
      setError("Only image files can be used to replace media.");
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setError(`Each image must be ${MAX_FILE_MB} MB or smaller.`);
      return;
    }

    const target = replaceTarget;
    // Populated once applyProductImageUpdate resolves — or, on a
    // ProductImageUpdateError, from the changes it made before failing — so a
    // failure partway through the flow knows exactly which products it
    // actually touched (and their pre-patch images) and can revert precisely
    // rather than guessing.
    let appliedProductChanges: AppliedProductImageChange[] = [];
    // Tracked outside the try body so a failure partway through the flow can
    // still reach it: the new object is already sitting in MinIO by the time
    // any later step (product/content reference updates) can fail, and that
    // upload must not be left behind as an unreferenced object.
    let uploadedKey: string | null = null;
    let uploadedUrl: string | null = null;
    // Once product and content references point at the replacement and the
    // original object has been removed, the swap is committed: rolling back
    // afterwards would point those live references at a deleted asset. Only
    // a trailing failure (the post-replacement list refresh) can still occur
    // past this point, so it must be reported without compensating back.
    let replacementCommitted = false;
    // Set when the old object's own deletion (after references already point
    // at the replacement) rejects. That failure must not roll anything back —
    // the swap is already committed — but it also must not be swallowed, or
    // the old object is silently orphaned in storage with nothing pointing
    // back at it. Surfacing it here means the (now-unused) old media item
    // stays visible in the library, where the existing Delete action is a
    // ready-made retry.
    let staleObjectDeleteFailed = false;
    try {
      const productIds = await findProductIdsForUrl(target.url);
      const uploaded = await uploadMediaApi(file);
      uploadedKey = uploaded.key;
      uploadedUrl = uploaded.url;
      appliedProductChanges = await applyProductImageUpdate(
        productIds,
        target.url,
        uploaded.url,
      );

      const contentUpdate = await updateContentMediaReferences(
        target.id,
        uploaded.key,
      );
      if (!contentUpdate.ok) {
        throw new Error(
          "We could not update the content that uses this image. The affected products were restored — please try again.",
        );
      }
      if (target.storageKey) {
        try {
          await deleteMediaApi(target.storageKey);
        } catch {
          staleObjectDeleteFailed = true;
        }
      }
      replacementCommitted = true;
      await refreshMedia();
      setError(
        staleObjectDeleteFailed
          ? "The image was replaced, but the old file could not be removed from storage. It's now unused in the library — delete it from there to finish cleaning it up."
          : null,
      );
    } catch (err) {
      if (err instanceof ProductImageUpdateError) {
        appliedProductChanges = err.appliedChanges;
      }

      if (replacementCommitted) {
        await refreshMedia().catch(() => {});
        const message =
          err instanceof Error
            ? err.message
            : "The replacement was saved, but the library could not be refreshed.";
        setError(
          staleObjectDeleteFailed
            ? `${message} The old file also could not be removed from storage — it's now unused in the library and can be deleted from there.`
            : message,
        );
        return;
      }

      await revertProductImageUpdate(
        appliedProductChanges,
        target.url,
        uploadedUrl,
      );

      let cleanupFailed = false;
      if (uploadedKey) {
        try {
          await deleteMediaApi(uploadedKey);
        } catch {
          cleanupFailed = true;
        }
      }

      await refreshMedia().catch(() => {});
      const message =
        err instanceof Error
          ? err.message
          : "We could not replace that image. Please try again.";
      setError(
        cleanupFailed
          ? `${message} We also could not remove the uploaded replacement file — it may be left unused in storage.`
          : message,
      );
    } finally {
      setReplaceTarget(null);
    }
  };

  const copyUrl = async (item: MediaItem) => {
    try {
      await navigator.clipboard.writeText(item.url);
      setStatus("Media URL copied to your clipboard.");
      window.setTimeout(() => setStatus(null), 1800);
    } catch {
      setError("Your browser did not allow copying this media URL.");
    }
  };

  const confirmDelete = async () => {
    // The ref, not `isDeleting`, is what actually closes the double-click
    // window (see its declaration) — the state only drives the dialog's
    // disabled/"Deleting…" rendering.
    if (!deleteTarget || isDeletingRef.current) return;
    if (productsUnavailable) {
      setError(
        "Product data could not be loaded, so we can't confirm which products use this image. Please try again once the media library finishes loading products.",
      );
      setDeleteTarget(null);
      return;
    }

    const key = deleteTarget.storageKey ?? deleteTarget.id;
    // Once this flips true the underlying media object is gone for good —
    // any later failure (e.g. the post-delete refresh) must not restore the
    // product/content snapshots, since that would point live references back
    // at a URL that no longer resolves to anything.
    let deleted = false;
    // Set the moment the DELETE goes out. A failure before that point means
    // the object is untouched and the snapshots can go back unconditionally;
    // a failure after it says nothing about whether MinIO still holds the
    // object, so that case has to ask before compensating.
    let deleteAttempted = false;
    // Populated once applyProductImageUpdate resolves — or, on a
    // ProductImageUpdateError, from the changes it made before failing — so a
    // failure partway through the flow can still revert exactly what was
    // touched rather than nothing.
    let appliedProductChanges: AppliedProductImageChange[] = [];
    let contentSnapshots: CmsContent[] = [];
    isDeletingRef.current = true;
    setIsDeleting(true);
    try {
      const productIds = await findProductIdsForUrl(deleteTarget.url);

      appliedProductChanges = await applyProductImageUpdate(
        productIds,
        deleteTarget.url,
        null,
      );

      // The rollback set comes back from the strip itself rather than from a
      // snapshot taken beforehand: the two would be separate reads of the
      // content list, so a reference another admin added in between would be
      // stripped here but missing from the snapshot — and a failed delete
      // below would leave that one stripped for good, with the image it
      // pointed at still in the library.
      const contentUpdate = await updateContentMediaReferences(
        deleteTarget.id,
        null,
      );
      contentSnapshots = contentUpdate.stripped;
      if (!contentUpdate.ok) {
        throw new Error(
          "We could not update the content that uses this image. The affected products were restored — please try again.",
        );
      }
      deleteAttempted = true;
      await deleteMediaApi(key);
      deleted = true;
      await refreshMedia();
      setError(null);
    } catch (err) {
      if (err instanceof ProductImageUpdateError) {
        appliedProductChanges = err.appliedChanges;
      }

      // A DELETE MinIO carried out but whose response was lost fails here
      // exactly like one it rejected, and rolling back on that path is what
      // creates the dangling reference this whole flow exists to avoid: the
      // products and content would be pointed back at a URL that 404s. So
      // anything past the point of no answer is checked against the bucket,
      // and only an object still listed there earns the compensation.
      const presence = deleted
        ? "deleted"
        : !deleteAttempted
          ? "present"
          : await checkMediaPresence(key);

      if (presence === "present") {
        await revertProductImageUpdate(
          appliedProductChanges,
          deleteTarget.url,
          null,
        );
        await restoreContentSnapshots(
          contentSnapshots,
          deleteTarget.id,
          "media",
        );
        await refreshMedia().catch(() => {});
        setError(
          err instanceof Error
            ? err.message
            : "We could not delete that image. Please try again.",
        );
      } else if (presence === "deleted") {
        // Gone either way, so the stripped references are already right —
        // only the list on screen needs catching up. When `deleted` is set,
        // that refresh is the step that just failed, so don't re-run it.
        if (!deleted) await refreshMedia().catch(() => {});
        setError(
          deleted
            ? "The image was deleted, but the library could not be refreshed. Please refresh the page."
            : "The image was deleted, but the server never confirmed it. The products and content that used it no longer reference it.",
        );
      } else {
        // Neither the delete nor the check got an answer. Leaving the
        // references stripped is the recoverable half of the choice: an
        // admin can re-add an image, but cannot un-break one that points at
        // an object MinIO may have already dropped.
        await refreshMedia().catch(() => {});
        setError(
          "We could not confirm whether that image was deleted, so the products and content that used it were left without it. Reload the page to see the current state before trying again.",
        );
      }
    } finally {
      isDeletingRef.current = false;
      setIsDeleting(false);
      setDeleteTarget(null);
    }
  };

  if (!isHydrated) {
    return (
      <div className="min-h-[calc(100vh-2rem)] rounded-[2rem] border border-slate-200 bg-white/80 p-6 dark:border-slate-800 dark:bg-slate-950/80" />
    );
  }

  return (
    <main className="relative min-h-[calc(100vh-2rem)] overflow-hidden rounded-[2rem] border border-slate-200 bg-white/80 p-5 shadow-[0_20px_80px_-40px_rgba(15,23,42,0.35)] backdrop-blur-sm dark:border-slate-800 dark:bg-slate-950/80 md:p-6">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(6,182,212,0.12),transparent_32%),radial-gradient(circle_at_bottom_left,rgba(59,130,246,0.08),transparent_28%)] dark:bg-[radial-gradient(circle_at_top_right,rgba(8,47,73,0.7),transparent_34%),radial-gradient(circle_at_bottom_left,rgba(15,23,42,0.8),transparent_30%)]" />
      <div className="relative space-y-6">
        <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <Link
              href="/cms"
              className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-600 hover:text-cyan-700 dark:text-cyan-400"
            >
              CMS / Library
            </Link>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Media Library
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-400">
              Upload and manage media used across SmartBin content.
            </p>
          </div>
          <div>
            <input
              ref={uploadInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={handleUpload}
            />
            <input
              ref={replaceInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleReplace}
            />
            <button
              type="button"
              onClick={() => uploadInputRef.current?.click()}
              disabled={uploadProgress !== null}
              className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-cyan-600/20 transition hover:bg-cyan-700 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-cyan-300 disabled:hover:bg-cyan-300 dark:focus:ring-offset-slate-950 dark:disabled:bg-cyan-900/50 dark:disabled:hover:bg-cyan-900/50"
            >
              {uploadProgress ? (
                <LoaderCircle className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              {uploadProgress
                ? `Uploading ${uploadProgress.completed} of ${uploadProgress.total}...`
                : "Upload Media"}
            </button>
            <button
              type="button"
              onClick={() => setIsUrlDialogOpen(true)}
              className="ml-2 inline-flex items-center gap-2 rounded-lg border border-cyan-200 bg-white px-4 py-2.5 text-sm font-semibold text-cyan-700 shadow-sm transition hover:bg-cyan-50 dark:border-cyan-800 dark:bg-slate-900 dark:text-cyan-300 dark:hover:bg-cyan-950/40"
            >
              <Globe className="h-4 w-4" /> Add from URL
            </button>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-500">
              Up to {MAX_UPLOAD_BATCH} images per selection.
            </p>
          </div>
        </header>

        <section className="grid gap-4 sm:grid-cols-2">
          {(
            [
              { key: "all", label: "Total images", value: media.length },
              { key: "used", label: "Used images", value: usedCount },
            ] as const
          ).map((stat) => {
            const isActive = usageFilter === stat.key;
            return (
              <button
                key={stat.key}
                type="button"
                aria-pressed={isActive}
                onClick={() =>
                  setUsageFilter(isActive ? "all" : (stat.key as UsageFilter))
                }
                className={`rounded-2xl border bg-white/85 p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 focus-visible:ring-offset-2 dark:bg-slate-900/75 dark:focus-visible:ring-offset-slate-950 ${
                  isActive
                    ? "border-transparent ring-2 ring-cyan-500"
                    : "border-slate-200 dark:border-slate-800"
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-medium text-slate-500 dark:text-slate-400">
                  <Images className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />{" "}
                  {stat.label}
                </div>
                <p className="mt-3 text-2xl font-bold text-slate-900 dark:text-white">
                  {stat.value}
                </p>
                {stat.key === "used" && (
                  <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                    {isActive
                      ? "Tap to clear filter"
                      : "Tap to show only used images"}
                  </p>
                )}
              </button>
            );
          })}
        </section>

        <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white/85 p-4 dark:border-slate-800 dark:bg-slate-900/75 sm:flex-row">
          <label className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search file names or usage"
              className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </label>
        </section>

        {productsUnavailable && (
          <div
            role="alert"
            className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200"
          >
            Product data could not be loaded, so we can&apos;t confirm which
            products use each image. Deleting or replacing media is disabled
            until this loads successfully — try refreshing the page.
          </div>
        )}

        <div aria-live="assertive" role="alert" className="min-h-0">
          {error && (
            <div className="flex items-start justify-between gap-3 rounded-xl border border-cyan-200 bg-cyan-50 px-4 py-3 text-sm text-cyan-800 dark:border-cyan-900/50 dark:bg-cyan-950/30 dark:text-cyan-200">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => setError(null)}
                aria-label="Dismiss message"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        <div aria-live="polite" role="status" className="min-h-0">
          {status && (
            <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200">
              {status}
            </p>
          )}
        </div>

        {media.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 px-6 py-14 text-center dark:border-slate-700 dark:bg-slate-900/50">
            <Images className="mx-auto h-8 w-8 text-slate-400" />
            <h2 className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
              No media uploaded
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Upload images to reuse them across your SmartBin website.
            </p>
            <button
              type="button"
              onClick={() => uploadInputRef.current?.click()}
              disabled={uploadProgress !== null}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-cyan-700 disabled:cursor-not-allowed disabled:bg-cyan-300 disabled:hover:bg-cyan-300 dark:disabled:bg-cyan-900/50 dark:disabled:hover:bg-cyan-900/50"
            >
              <Upload className="h-4 w-4" /> Upload Media
            </button>
          </div>
        ) : filteredMedia.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 px-6 py-14 text-center dark:border-slate-700 dark:bg-slate-900/50">
            <Search className="mx-auto h-8 w-8 text-slate-400" />
            <h2 className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
              No matching media
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Try a different search term or clear the current filters.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setUsageFilter("all");
              }}
              className="mt-5 inline-flex items-center gap-2 rounded-lg border border-cyan-300 bg-white px-4 py-2.5 text-sm font-semibold text-cyan-700 hover:bg-cyan-50 dark:border-cyan-800 dark:bg-slate-900 dark:text-cyan-300"
            >
              <X className="h-4 w-4" /> Clear filters
            </button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filteredMedia.map((item) => (
              <MediaCard
                key={item.id}
                media={item}
                onPreview={setPreview}
                onCopyUrl={copyUrl}
                onReplace={(target) => {
                  setReplaceTarget(target);
                  replaceInputRef.current?.click();
                }}
                onDelete={setDeleteTarget}
                disableDestructiveActions={productsUnavailable}
              />
            ))}
          </div>
        )}
        <p className="text-xs text-slate-500 dark:text-slate-500">
          Showing {filteredMedia.length} of {media.length} images
        </p>
      </div>

      {preview &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
            <div
              ref={previewDialogRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby={previewDialogTitleId}
              className="w-full max-w-5xl rounded-2xl bg-white p-4 dark:bg-slate-900"
            >
              <div className="mb-3 flex items-center justify-between">
                <h2
                  id={previewDialogTitleId}
                  className="truncate text-sm font-semibold text-slate-900 dark:text-white"
                >
                  {preview.name}
                </h2>
                <button
                  type="button"
                  ref={previewCloseButtonRef}
                  onClick={() => setPreview(null)}
                  aria-label="Close preview"
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="relative aspect-video overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-950">
                <Image
                  src={preview.url}
                  alt={preview.name}
                  fill
                  unoptimized
                  className="object-contain"
                />
              </div>
            </div>
          </div>,
          document.body,
        )}

      <DeleteConfirmDialog
        open={deleteTarget !== null}
        title={`Delete ${deleteTarget?.name ?? "this image"}?`}
        description={
          deleteTarget && deleteTarget.usedBy.length > 0
            ? `This image is currently used by ${deleteTarget.usedBy.length} content item${deleteTarget.usedBy.length === 1 ? "" : "s"}. Deleting it will remove those references from the affected products and may change their publish status.`
            : "This image is not currently used and will be removed from the Media Library."
        }
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        isConfirming={isDeleting}
      />
      {isUrlDialogOpen &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
            <div
              ref={urlDialogRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby={urlDialogTitleId}
              className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-950"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2
                    id={urlDialogTitleId}
                    className="text-lg font-semibold text-slate-900 dark:text-white"
                  >
                    Add image from the internet
                  </h2>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    Store an HTTP or HTTPS image URL in the shared Media
                    Library.
                  </p>
                </div>
                <button
                  type="button"
                  ref={urlCloseButtonRef}
                  onClick={closeRemoteDialog}
                  aria-label="Close URL upload dialog"
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-900"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div
                id={`${urlDialogTitleId}-error`}
                aria-live="polite"
                role={remoteError ? "alert" : "status"}
                className="mt-5 min-h-6"
              >
                {remoteError && (
                  <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-200">
                    {remoteError}
                  </p>
                )}
              </div>
              <label className="mt-5 block text-sm font-medium text-slate-800 dark:text-slate-200">
                Image URL
                <input
                  value={remoteUrl}
                  onChange={(event) => {
                    setRemoteUrl(event.target.value);
                    if (remoteError) setRemoteError(null);
                  }}
                  placeholder="https://example.com/smartbin-banner.jpg"
                  type="url"
                  aria-invalid={remoteError ? "true" : "false"}
                  aria-describedby={
                    remoteError ? `${urlDialogTitleId}-error` : undefined
                  }
                  autoFocus
                  className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </label>
              <label className="mt-4 block text-sm font-medium text-slate-800 dark:text-slate-200">
                File name (optional)
                <input
                  value={remoteName}
                  onChange={(event) => setRemoteName(event.target.value)}
                  placeholder="smartbin-banner.jpg"
                  type="text"
                  className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </label>
              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={closeRemoteDialog}
                  className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-900"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleAddRemoteImage()}
                  disabled={isAddingRemote || !remoteUrl.trim()}
                  className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-cyan-700 disabled:cursor-not-allowed disabled:bg-cyan-300"
                >
                  {isAddingRemote && (
                    <LoaderCircle className="h-4 w-4 animate-spin" />
                  )}
                  {isAddingRemote ? "Checking image..." : "Add Image"}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </main>
  );
}
