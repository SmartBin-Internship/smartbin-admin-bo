"use client"; // This is a client component as it uses useState and useEffect hooks

import Image from "next/image";
import { useRouter } from "next/navigation";
import type {
  CmsContent,
  ContentStatus,
  ContentType,
  PublishPage,
} from "./types/content.type";
import { useEffect, useRef, useState } from "react";
import ContentPreview from "./ContentPreview";
import {
  createContentMediaReference,
  getContentItems,
  isContentMediaUrlOperationPending,
  restoreContentItemIfUnchanged,
  syncContentMediaUsage,
  upsertContent,
} from "./data/contentStore";
import {
  isMediaUrlOperationPending,
  MEDIA_REFERENCE_REMOVED_EVENT,
} from "../products/data/productStore";
import DeleteConfirmDialog from "../shared/DeleteConfirmDialog";
import MediaPicker from "../media/components/MediaPicker";
import { resolveMediaReference } from "../media/data/mediaStore";
import type { MediaItem } from "../media/types/media.types";

interface ContentFormProps {
  mode: "create" | "edit";
  contentId?: string;
}

const emptyContent: CmsContent = {
  id: "",
  type: "page",
  title: "",
  page: "home",
  section: "",
  heading: "",
  body: "",
  status: "draft",
  updatedAt: "",
  imageUrl: "",
  buttonLabel: "",
  buttonUrl: "",
};

export default function ContentForm({ mode, contentId }: ContentFormProps) {
  const router = useRouter();

  const [form, setForm] = useState<CmsContent>({ ...emptyContent });
  const [isHydrated, setIsHydrated] = useState(mode === "create");
  const [isMissingContent, setIsMissingContent] = useState(false);
  const [pendingStatus, setPendingStatus] = useState<ContentStatus | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [dateError, setDateError] = useState<string | null>(null);
  const [isMediaPickerOpen, setIsMediaPickerOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const isSavingRef = useRef(false);
  const generatedContentIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (mode === "create") return;

    const hydrate = window.setTimeout(() => {
      const storedContent = getContentItems().find(
        (item) => item.id === contentId,
      );

      if (storedContent) {
        setForm(storedContent);
        setIsMissingContent(false);
      } else {
        setForm({ ...emptyContent });
        setIsMissingContent(true);
        setError(
          "This content item could not be found. It may have been deleted in another tab.",
        );
      }

      setIsHydrated(true);
    }, 0);

    return () => window.clearTimeout(hydrate);
  }, [mode, contentId]);

  useEffect(() => {
    const clearRemovedMedia = (mediaId: string, mediaUrl?: string) => {
      const reference = createContentMediaReference(mediaId);
      const currentImage = form.image ?? form.imageUrl ?? "";
      if (currentImage !== reference && currentImage !== mediaUrl) return;

      setError(
        "The selected image was removed in another tab. Please select another image before saving.",
      );
      setForm((current) => ({ ...current, image: "", imageUrl: "" }));
    };

    const handleReferenceRemoved = (event: Event) => {
      const detail = (
        event as CustomEvent<{ mediaId?: string; mediaUrl?: string }>
      ).detail;
      if (detail?.mediaId) {
        clearRemovedMedia(detail.mediaId, detail.mediaUrl);
      }
    };

    const handleMediaStorageChange = (event: StorageEvent) => {
      if (event.key !== "smartbin-cms-media") return;

      const currentImage = form.image ?? form.imageUrl ?? "";
      if (
        currentImage.startsWith("media:") &&
        !resolveMediaReference(currentImage)
      ) {
        const mediaId = currentImage.slice("media:".length);
        clearRemovedMedia(mediaId);
      } else if (
        currentImage &&
        (isMediaUrlOperationPending(currentImage) ||
          isContentMediaUrlOperationPending(currentImage))
      ) {
        setError(
          "The selected image is being changed or removed in another tab. Please select another image before saving.",
        );
        setForm((current) => ({ ...current, image: "", imageUrl: "" }));
      }
    };

    const handleContentStorageChange = (event: StorageEvent) => {
      if (event.key !== "smartbin-cms-content") return;

      if (mode !== "edit" || !contentId) return;
      const latestContent = getContentItems().find(
        (content) => content.id === contentId,
      );
      if (!latestContent) {
        setIsMissingContent(true);
        return;
      }

      const latestImage = latestContent.image ?? latestContent.imageUrl ?? "";
      const currentImage = form.image ?? form.imageUrl ?? "";
      if (latestImage === currentImage) return;

      let previousImage = currentImage;
      try {
        const previousContents: unknown = event.oldValue
          ? JSON.parse(event.oldValue)
          : [];
        if (Array.isArray(previousContents)) {
          const previousContent = previousContents.find(
            (content) =>
              content &&
              typeof content === "object" &&
              (content as { id?: unknown }).id === contentId,
          ) as { image?: unknown; imageUrl?: unknown } | undefined;
          previousImage =
            typeof previousContent?.image === "string"
              ? previousContent.image
              : typeof previousContent?.imageUrl === "string"
                ? previousContent.imageUrl
                : "";
        }
      } catch {
        return;
      }
      if (currentImage !== previousImage) return;

      setForm((current) => ({
        ...current,
        image: latestImage,
        imageUrl: latestImage,
      }));
      setError(
        "The image for this content was changed in another tab. Please review the updated image before saving.",
      );
    };

    window.addEventListener(
      MEDIA_REFERENCE_REMOVED_EVENT,
      handleReferenceRemoved,
    );
    window.addEventListener("storage", handleMediaStorageChange);
    window.addEventListener("storage", handleContentStorageChange);

    return () => {
      window.removeEventListener(
        MEDIA_REFERENCE_REMOVED_EVENT,
        handleReferenceRemoved,
      );
      window.removeEventListener("storage", handleMediaStorageChange);
      window.removeEventListener("storage", handleContentStorageChange);
    };
  }, [contentId, form.image, form.imageUrl, mode]);

  const hasRequiredFields = (content: CmsContent) =>
    Boolean(
      content.title.trim() &&
      content.section.trim() &&
      content.heading.trim() &&
      content.body.trim(),
    );

  const hasInvalidDateRange = (content: CmsContent) =>
    content.type === "announcement" &&
    Boolean(content.startDate && content.endDate) &&
    content.endDate! < content.startDate!;

  const handleMediaSelect = (media: MediaItem) => {
    const reference = createContentMediaReference(media.id);
    setForm((current) => ({
      ...current,
      image: reference,
      imageUrl: reference,
    }));
    setIsMediaPickerOpen(false);
  };

  const imageReference = form.imageUrl ?? form.image ?? "";
  const imagePreviewUrl = imageReference
    ? (resolveMediaReference(imageReference) ?? imageReference)
    : "";

  if (!isHydrated) {
    return (
      <div className="grid gap-6 xl:grid-cols-2">
        <div className="h-[36rem] rounded-[1.75rem] border border-slate-200 bg-slate-100/80 dark:border-slate-800 dark:bg-slate-900/70" />
        <div className="h-[36rem] rounded-[1.75rem] border border-slate-200 bg-slate-100/80 dark:border-slate-800 dark:bg-slate-900/70" />
      </div>
    );
  }

  const handleSave = async (status: ContentStatus = form.status) => {
    if (isSavingRef.current) return;

    if (isMissingContent) {
      setError(
        "This content item could not be found. It may have been deleted in another tab.",
      );
      return;
    }

    if (!hasRequiredFields(form)) {
      setDateError(null);
      setError(
        "Title, section, heading, and content are required before saving.",
      );
      return;
    }

    if (hasInvalidDateRange(form)) {
      const message = "End date must be on or after the start date.";
      setDateError(message);
      setError(message);
      return;
    }

    isSavingRef.current = true;
    setIsSaving(true);

    try {
      const contentId =
        form.id || (generatedContentIdRef.current ??= `CONTENT-${Date.now()}`);
      const previousContent = getContentItems().find(
        (item) => item.id === contentId,
      );
      const savedContent = {
        ...form,
        id: contentId,
        image: form.image ?? form.imageUrl ?? "",
        imageUrl: form.image ?? form.imageUrl ?? "",
        status: mode === "create" && form.type === "page" ? "draft" : status,
        updatedAt: new Date().toISOString().slice(0, 10),
      };
      const image = savedContent.image ?? "";
      if (image.startsWith("media:") && !resolveMediaReference(image)) {
        setError(
          "The selected image is no longer available. Please select it again before saving.",
        );
        return;
      }

      setError(null);
      setDateError(null);
      const saved = await upsertContent(savedContent);

      if (!saved) {
        setError(
          "We could not save that change because browser storage is unavailable.",
        );
        return;
      }

      const mediaSynced = await syncContentMediaUsage(
        contentId,
        form.title,
        image,
      );

      if (!mediaSynced) {
        const rolledBack = await restoreContentItemIfUnchanged(
          contentId,
          savedContent,
          previousContent,
        );
        setError(
          rolledBack
            ? "Media usage sync failed, so the content change was rolled back. Please try saving again."
            : "Media usage sync failed and the content change could not be rolled back. Please keep this page open and try saving again.",
        );
        return;
      }

      router.push("/cms/content");
    } finally {
      isSavingRef.current = false;
      setIsSaving(false);
    }
  };

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <div className="space-y-5 rounded-[1.75rem] border border-slate-200 bg-white/90 p-6 shadow-sm transition-colors dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-black/20">
        <div>
          <label
            htmlFor="content-type"
            className="mb-2 block text-sm font-medium text-slate-900 dark:text-slate-100"
          >
            Content Type
          </label>
          <select
            id="content-type"
            value={form.type}
            onChange={(event) =>
              setForm({
                ...form,
                type: event.target.value as ContentType,
              })
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-slate-900 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <option value="page">Page Content</option>
            <option value="news">News</option>
            <option value="announcement">Announcement</option>
          </select>
        </div>
        <div>
          <label
            htmlFor="content-title"
            className="mb-2 block text-sm font-medium text-slate-900 dark:text-slate-100"
          >
            Title
          </label>

          <input
            id="content-title"
            value={form.title}
            onChange={(e) =>
              setForm({
                ...form,
                title: e.target.value,
              })
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/15"
          />
        </div>
        {isMissingContent && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-200">
            This content item could not be found. You can go back to the list or
            cancel this edit.
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-300">
            {error}
          </div>
        )}
        <div>
          <label
            htmlFor="content-heading"
            className="mb-2 block text-sm font-medium text-slate-900 dark:text-slate-100"
          >
            {form.type === "page" ? "Heading" : "Short Summary"}
          </label>
          <input
            id="content-heading"
            value={form.heading}
            onChange={(event) =>
              setForm({ ...form, heading: event.target.value })
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-slate-900 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/15"
          />
        </div>
        <div>
          <label
            htmlFor="content-page"
            className="mb-2 block text-sm font-medium text-slate-900 dark:text-slate-100"
          >
            Page
          </label>

          <select
            id="content-page"
            value={form.page}
            onChange={(event) =>
              setForm({
                ...form,
                page: event.target.value as PublishPage,
              })
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-slate-900 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/15"
          >
            <option value="home">Home</option>
            <option value="about">About</option>
            <option value="products">Products</option>
            <option value="livemap">Live Map</option>
            <option value="contact">Contact</option>
          </select>
        </div>

        {form.type !== "page" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="content-publish-date"
                className="text-sm font-medium text-slate-900 dark:text-slate-100"
              >
                Publish Date
              </label>
              <input
                id="content-publish-date"
                type="date"
                value={form.publishDate ?? ""}
                onChange={(event) =>
                  setForm({ ...form, publishDate: event.target.value })
                }
                className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-slate-900 outline-none focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            {form.type === "announcement" && (
              <>
                <div>
                  <label
                    htmlFor="content-start-date"
                    className="text-sm font-medium text-slate-900 dark:text-slate-100"
                  >
                    Start Date
                  </label>
                  <input
                    id="content-start-date"
                    type="date"
                    value={form.startDate ?? ""}
                    aria-describedby={
                      dateError ? "content-date-range-error" : undefined
                    }
                    aria-invalid={dateError ? true : undefined}
                    onChange={(event) => {
                      setForm({ ...form, startDate: event.target.value });
                      setDateError(null);
                    }}
                    className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-slate-900 outline-none focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label
                    htmlFor="content-end-date"
                    className="text-sm font-medium text-slate-900 dark:text-slate-100"
                  >
                    End Date
                  </label>
                  <input
                    id="content-end-date"
                    type="date"
                    value={form.endDate ?? ""}
                    aria-describedby={
                      dateError ? "content-date-range-error" : undefined
                    }
                    aria-invalid={dateError ? true : undefined}
                    onChange={(event) => {
                      setForm({ ...form, endDate: event.target.value });
                      setDateError(null);
                    }}
                    className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-slate-900 outline-none focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <p
                  id="content-date-range-error"
                  className="text-sm text-rose-600 dark:text-rose-400 sm:col-span-2"
                  hidden={!dateError}
                >
                  {dateError}
                </p>
              </>
            )}
          </div>
        )}
        <div>
          <label
            htmlFor="content-image"
            className="mb-2 block text-sm font-medium text-slate-900 dark:text-slate-100"
          >
            Image
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              id="content-image"
              type="button"
              onClick={() => setIsMediaPickerOpen(true)}
              className="flex-1 rounded-lg border border-dashed border-slate-300 px-4 py-3 text-left text-sm font-medium text-cyan-700 transition hover:border-cyan-400 hover:bg-cyan-50 dark:border-slate-700 dark:text-cyan-300 dark:hover:border-cyan-500 dark:hover:bg-cyan-950/25"
            >
              {imageReference ? "Change image" : "Select from Media"}
            </button>
            {imageReference && (
              <button
                type="button"
                onClick={() =>
                  setForm((current) => ({
                    ...current,
                    image: "",
                    imageUrl: "",
                  }))
                }
                className="rounded-lg border border-slate-300 px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Clear image
              </button>
            )}
          </div>
          {imagePreviewUrl && (
            <div className="relative mt-3 aspect-video overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-950">
              <Image
                src={imagePreviewUrl}
                alt="Selected content image"
                fill
                unoptimized
                className="object-cover"
              />
            </div>
          )}
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Choose an image from the shared Media Library.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="content-button-label"
              className="text-sm font-medium text-slate-900 dark:text-slate-100"
            >
              Button Label
            </label>
            <input
              id="content-button-label"
              value={form.buttonLabel}
              onChange={(event) =>
                setForm({ ...form, buttonLabel: event.target.value })
              }
              className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 font-normal text-slate-900 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/15"
            />
          </div>
          <div>
            <label
              htmlFor="content-button-url"
              className="text-sm font-medium text-slate-900 dark:text-slate-100"
            >
              Button URL
            </label>
            <input
              id="content-button-url"
              value={form.buttonUrl}
              onChange={(event) =>
                setForm({ ...form, buttonUrl: event.target.value })
              }
              className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 font-normal text-slate-900 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/15"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="content-section"
            className="mb-2 block text-sm font-medium text-slate-900 dark:text-slate-100"
          >
            Section
          </label>

          <input
            id="content-section"
            value={form.section}
            onChange={(e) =>
              setForm({
                ...form,
                section: e.target.value,
              })
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/15"
          />
        </div>

        <div>
          <label
            htmlFor="content-body"
            className="mb-2 block text-sm font-medium text-slate-900 dark:text-slate-100"
          >
            Content
          </label>

          <textarea
            id="content-body"
            rows={8}
            value={form.body}
            onChange={(e) =>
              setForm({
                ...form,
                body: e.target.value,
              })
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/15"
          />
        </div>

        <div className="flex flex-wrap justify-end gap-3 border-t border-slate-200 pt-5 dark:border-slate-800">
          <button
            type="button"
            onClick={() => router.push("/cms/content")}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => handleSave("draft")}
            disabled={isSaving || isMissingContent}
            className="rounded-lg bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-700 disabled:cursor-not-allowed disabled:bg-cyan-300 disabled:hover:bg-cyan-300 dark:disabled:bg-cyan-900/50 dark:disabled:hover:bg-cyan-900/50"
          >
            Save Draft
          </button>
          {mode === "create" && form.type !== "page" && (
            <button
              type="button"
              onClick={() => handleSave("published")}
              disabled={isSaving || isMissingContent}
              className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-700 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300"
            >
              Publish
            </button>
          )}
          {mode === "edit" && (
            <button
              type="button"
              onClick={() => {
                if (isMissingContent) {
                  setError(
                    "This content item could not be found. It may have been deleted in another tab.",
                  );
                  return;
                }

                if (!hasRequiredFields(form)) {
                  setDateError(null);
                  setError(
                    "Title, section, heading, and content are required before changing status.",
                  );
                  return;
                }
                if (hasInvalidDateRange(form)) {
                  const message =
                    "End date must be on or after the start date.";
                  setDateError(message);
                  setError(message);
                  return;
                }
                setError(null);
                setDateError(null);
                setPendingStatus(
                  form.status === "published" ? "unpublished" : "published",
                );
              }}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              disabled={isSaving || isMissingContent}
            >
              {form.status === "published" ? "Unpublish" : "Publish"}
            </button>
          )}
        </div>
      </div>
      <ContentPreview content={form} />
      <MediaPicker
        open={isMediaPickerOpen}
        onClose={() => setIsMediaPickerOpen(false)}
        onSelect={handleMediaSelect}
      />
      <DeleteConfirmDialog
        open={pendingStatus !== null}
        title={
          pendingStatus === "published"
            ? "Publish this content?"
            : "Unpublish this content?"
        }
        description={
          pendingStatus === "published"
            ? "This content will become visible on the SmartBin public website."
            : "This content will no longer be visible on the public website."
        }
        confirmLabel={pendingStatus === "published" ? "Publish" : "Unpublish"}
        onCancel={() => setPendingStatus(null)}
        onConfirm={() => {
          if (pendingStatus) handleSave(pendingStatus);
          setPendingStatus(null);
        }}
      />
    </div>
  );
}
