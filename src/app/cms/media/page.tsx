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
import {
  getMediaItems,
  getSerializedMediaSize,
  updateMediaItems,
} from "@/features/cms/media/data/mediaStore";
import type { MediaItem } from "@/features/cms/media/types/media.types";
import {
  clearMediaDeletionPending,
  clearMediaReplacementPending,
  getProductItems,
  migrateMediaUrlToReferenceInProducts,
  removeMediaReferenceFromProducts,
  restoreProductSnapshot,
} from "@/features/cms/products/data/productStore";
import {
  clearContentDeletionPending,
  clearContentReplacementPending,
  getContentItems,
  migrateMediaUrlToReferenceInContent,
  removeMediaReferenceFromContent,
  restoreContentSnapshot,
  syncContentMediaUsage,
} from "@/features/cms/content/data/contentStore";

const MAX_FILE_SIZE = 1_500_000;
const MAX_LIBRARY_QUOTA = 5_000_000;
const MAX_LIBRARY_SIZE = MAX_LIBRARY_QUOTA * 0.8;
const MAX_FILE_MB = (MAX_FILE_SIZE / (1024 * 1024)).toFixed(1);
const MAX_LIBRARY_MB = (MAX_LIBRARY_SIZE / (1024 * 1024)).toFixed(1);
const REMOTE_IMAGE_TIMEOUT_MS = 10_000;

function formatBytes(bytes: number) {
  if (bytes === 0) return "Included assets";
  if (bytes < 1024 * 1024) return `${Math.ceil(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function loadImageUrl(url: string): Promise<boolean> {
  return new Promise((resolve) => {
    const image = new window.Image();
    let settled = false;

    const settle = (isImage: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      image.onload = null;
      image.onerror = null;
      image.src = "";
      resolve(isImage);
    };

    image.onload = () => settle(image.naturalWidth > 0);
    image.onerror = () => settle(false);
    const timeoutId = window.setTimeout(
      () => settle(false),
      REMOTE_IMAGE_TIMEOUT_MS,
    );
    image.src = url;
  });
}

function safelyDecodeUriComponent(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export default function MediaPage() {
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRef = useRef<MediaItem[]>([]);
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [replaceTarget, setReplaceTarget] = useState<MediaItem | null>(null);
  const [preview, setPreview] = useState<MediaItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MediaItem | null>(null);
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

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const storedMedia = getMediaItems();
      mediaRef.current = storedMedia;
      setMedia(storedMedia);
      setIsHydrated(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key !== "smartbin-cms-media") return;
      const latestMedia = getMediaItems();
      mediaRef.current = latestMedia;
      setMedia(latestMedia);
    };

    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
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
      if (!query) return true;
      return (
        item.name.toLowerCase().includes(query) ||
        item.usedBy.some((usage) => usage.label.toLowerCase().includes(query))
      );
    });
  }, [media, search]);

  const totalStorage = getSerializedMediaSize(media);
  const usedCount = media.filter((item) => item.usedBy.length > 0).length;

  const persist = (update: (current: MediaItem[]) => MediaItem[]) => {
    return updateMediaItems(update)
      .then((saved) => {
        if (!saved) {
          setError(
            "We could not save that change because browser storage is unavailable.",
          );
          return false;
        }
        const latestMedia = getMediaItems();
        mediaRef.current = latestMedia;
        setMedia(latestMedia);
        setError(null);
        return true;
      })
      .catch(() => {
        setError(
          "We could not save that change because browser storage is unavailable.",
        );
        return false;
      });
  };

  const addFiles = async (files: File[]) => {
    if (files.length === 0) return;
    if (files.some((file) => !file.type.startsWith("image/"))) {
      setError("Only image files can be added to the Media Library.");
      return;
    }
    if (files.some((file) => file.size > MAX_FILE_SIZE)) {
      setError(`Each image must be ${MAX_FILE_MB} MB or smaller.`);
      return;
    }
    try {
      const uploaded = await Promise.all(
        files.map(async (file): Promise<MediaItem> => ({
          id: `MEDIA-${Date.now()}-${crypto.randomUUID()}`,
          name: file.name,
          url: await readFile(file),
          mimeType: file.type,
          size: file.size,
          uploadedAt: new Date().toISOString().slice(0, 10),
          usedBy: [],
        })),
      );
      let exceedsLibraryLimit = false;
      await persist((latestMedia) => {
        const nextMedia = [...uploaded, ...latestMedia];
        if (getSerializedMediaSize(nextMedia) > MAX_LIBRARY_SIZE) {
          exceedsLibraryLimit = true;
          return latestMedia;
        }
        return nextMedia;
      });
      if (exceedsLibraryLimit) {
        setError(
          `The Media Library is limited to ${MAX_LIBRARY_MB} MB in browser storage.`,
        );
      }
    } catch {
      setError(
        "We could not read or save those images. Please try smaller files.",
      );
    }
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

    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
      setRemoteError("Only http:// and https:// image URLs are supported.");
      return;
    }
    setRemoteError(null);
    setIsAddingRemote(true);
    const isImage = await loadImageUrl(parsedUrl.toString());
    if (remoteRequestIdRef.current !== requestId) return;
    setIsAddingRemote(false);

    if (!isImage) {
      setRemoteError("That URL could not be loaded as an image.");
      return;
    }

    const pathName = safelyDecodeUriComponent(
      parsedUrl.pathname.split("/").pop() ?? "",
    );
    const name = remoteName.trim() || pathName || parsedUrl.hostname;
    const extension = pathName.includes(".")
      ? pathName.split(".").pop()?.toLowerCase()
      : undefined;
    const remoteImage: MediaItem = {
      id: `MEDIA-${Date.now()}-${crypto.randomUUID()}`,
      name,
      url: parsedUrl.toString(),
      mimeType: extension ? `image/${extension}` : "image/remote",
      size: 0,
      uploadedAt: new Date().toISOString().slice(0, 10),
      usedBy: [],
    };

    let isDuplicate = false;
    const saved = await persist((latestMedia) => {
      if (latestMedia.some((item) => item.url === remoteImage.url)) {
        isDuplicate = true;
        return latestMedia;
      }
      return [remoteImage, ...latestMedia];
    });
    if (isDuplicate) {
      setRemoteError("This image is already in the Media Library.");
    } else if (saved) {
      setRemoteUrl("");
      setRemoteName("");
      closeRemoteDialog();
    } else {
      setRemoteError(
        "We could not save that image to the Media Library. Please try again.",
      );
    }
  };

  const handleReplace = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !replaceTarget) return;
    if (!file.type.startsWith("image/")) {
      setError("Only image files can be used to replace media.");
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setError(`Each image must be ${MAX_FILE_MB} MB or smaller.`);
      return;
    }

    try {
      const replacementUrl = await readFile(file);
      const currentTarget = mediaRef.current.find(
        (item) => item.id === replaceTarget.id,
      );
      if (!currentTarget) {
        setError("That image is no longer available to replace.");
        return;
      }
      const productSnapshot = getProductItems();
      const contentSnapshot = getContentItems();
      const productsMigrated = migrateMediaUrlToReferenceInProducts(
        currentTarget.url,
        currentTarget.id,
      );
      const contentsMigrated = await migrateMediaUrlToReferenceInContent(
        currentTarget.url,
        currentTarget.id,
      );
      const migratedContentItems = getContentItems().filter(
        (content) =>
          (content.image ?? content.imageUrl ?? "") ===
          `media:${currentTarget.id}`,
      );
      const contentUsageSynced = await Promise.all(
        migratedContentItems.map((content) =>
          syncContentMediaUsage(
            content.id,
            content.title,
            `media:${currentTarget.id}`,
          ),
        ),
      );
      const migrated = await productsMigrated;
      if (
        !migrated ||
        !contentsMigrated ||
        contentUsageSynced.some((synced) => !synced)
      ) {
        const restored = await restoreProductSnapshot(
          productSnapshot,
          currentTarget.id,
          currentTarget.url,
        );
        const contentRestored = await restoreContentSnapshot(
          contentSnapshot,
          currentTarget.id,
          currentTarget.url,
        );
        setError(
          restored && contentRestored
            ? "We could not update the affected records, so the media was not replaced and the affected records were restored."
            : "We could not update the affected records, so the media was not replaced, and we could not restore all affected records.",
        );
        return;
      }

      let replacementRejected = false;
      const mediaSaved = await persist((latestMedia) => {
        const latestTarget = latestMedia.find(
          (item) => item.id === currentTarget.id,
        );
        const nextMedia = latestMedia.map((item) =>
          item.id === currentTarget.id
            ? {
                ...item,
                name: file.name,
                url: replacementUrl,
                mimeType: file.type,
                size: file.size,
              }
            : item,
        );

        if (
          !latestTarget ||
          latestTarget.url !== currentTarget.url ||
          getSerializedMediaSize(nextMedia) > MAX_LIBRARY_SIZE
        ) {
          replacementRejected = true;
          return latestMedia;
        }

        return nextMedia;
      });
      if (!mediaSaved || replacementRejected) {
        const restored = await restoreProductSnapshot(
          productSnapshot,
          currentTarget.id,
          currentTarget.url,
        );
        const contentRestored = await restoreContentSnapshot(
          contentSnapshot,
          currentTarget.id,
          currentTarget.url,
        );
        setError(
          replacementRejected && mediaSaved
            ? restored && contentRestored
              ? "Replacing that image would exceed the Media Library limit, so the affected records were restored."
              : "The replacement exceeded the Media Library limit, and we could not restore all affected records."
            : restored && contentRestored
              ? "The media replacement was not saved, so the affected records were restored."
              : "The media replacement was not saved, and we could not restore all affected records.",
        );
      } else {
        clearMediaReplacementPending(currentTarget.id);
        clearContentReplacementPending(currentTarget.id);
      }
    } catch {
      setError("We could not replace that image. Please try again.");
    } finally {
      setReplaceTarget(null);
    }
  };

  const rename = (item: MediaItem) => {
    const nextName = window.prompt("Rename media", item.name)?.trim();
    if (!nextName || nextName === item.name) return;
    persist((latestMedia) =>
      latestMedia.map((current) =>
        current.id === item.id ? { ...current, name: nextName } : current,
      ),
    );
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
    if (!deleteTarget) return;

    const productSnapshot = getProductItems();
    const contentSnapshot = getContentItems();
    const removedFromProducts = await removeMediaReferenceFromProducts(
      deleteTarget.id,
      deleteTarget.url,
    );
    const removedFromContent = await removeMediaReferenceFromContent(
      deleteTarget.id,
      deleteTarget.url,
    );
    if (!removedFromProducts || !removedFromContent) {
      const restored = await restoreProductSnapshot(
        productSnapshot,
        deleteTarget.id,
        undefined,
        deleteTarget.url,
      );
      const contentRestored = await restoreContentSnapshot(
        contentSnapshot,
        deleteTarget.id,
        undefined,
        deleteTarget.url,
      );
      setError(
        restored && contentRestored
          ? "We could not update the affected records. The media item was not deleted, so the affected records were restored."
          : "We could not update the affected records. The media item was not deleted, and we could not restore all affected records.",
      );
      return;
    }

    const mediaSaved = await persist((latestMedia) =>
      latestMedia.filter((item) => item.id !== deleteTarget.id),
    );
    if (!mediaSaved) {
      const restored = await restoreProductSnapshot(
        productSnapshot,
        deleteTarget.id,
        undefined,
        deleteTarget.url,
      );
      const contentRestored = await restoreContentSnapshot(
        contentSnapshot,
        deleteTarget.id,
        undefined,
        deleteTarget.url,
      );
      setError(
        restored && contentRestored
          ? "The media item was not deleted, so the affected records were restored."
          : "The media item was not deleted, and we could not restore all affected records.",
      );
      return;
    }

    clearMediaDeletionPending(deleteTarget.id);
    clearContentDeletionPending(deleteTarget.id);
    setDeleteTarget(null);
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
              className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-cyan-600/20 transition hover:bg-cyan-700 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-offset-2 dark:focus:ring-offset-slate-950"
            >
              <Upload className="h-4 w-4" /> Upload Media
            </button>
            <button
              type="button"
              onClick={() => setIsUrlDialogOpen(true)}
              className="ml-2 inline-flex items-center gap-2 rounded-lg border border-cyan-200 bg-white px-4 py-2.5 text-sm font-semibold text-cyan-700 shadow-sm transition hover:bg-cyan-50 dark:border-cyan-800 dark:bg-slate-900 dark:text-cyan-300 dark:hover:bg-cyan-950/40"
            >
              <Globe className="h-4 w-4" /> Add from URL
            </button>
          </div>
        </header>

        <section className="grid gap-4 sm:grid-cols-3">
          {[
            { label: "Total images", value: media.length },
            { label: "Used images", value: usedCount },
            { label: "Browser storage", value: formatBytes(totalStorage) },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-slate-200 bg-white/85 p-5 dark:border-slate-800 dark:bg-slate-900/75"
            >
              <div className="flex items-center gap-2 text-sm font-medium text-slate-500 dark:text-slate-400">
                <Images className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />{" "}
                {stat.label}
              </div>
              <p className="mt-3 text-2xl font-bold text-slate-900 dark:text-white">
                {stat.value}
              </p>
            </div>
          ))}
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
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-cyan-700"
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
              Try a different search term or clear the current search.
            </p>
            <button
              type="button"
              onClick={() => setSearch("")}
              className="mt-5 inline-flex items-center gap-2 rounded-lg border border-cyan-300 bg-white px-4 py-2.5 text-sm font-semibold text-cyan-700 hover:bg-cyan-50 dark:border-cyan-800 dark:bg-slate-900 dark:text-cyan-300"
            >
              <X className="h-4 w-4" /> Clear search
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
                onRename={rename}
                onReplace={(target) => {
                  setReplaceTarget(target);
                  replaceInputRef.current?.click();
                }}
                onDelete={setDeleteTarget}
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
