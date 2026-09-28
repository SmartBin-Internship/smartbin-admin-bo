"use client";

import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ImagePlus, Loader2, RotateCcw, Trash2, Upload } from "lucide-react";

import type { CmsContent, ContentStatus } from "./types/content.type";
import {
  type CardItem,
  derivePageContentSummary,
  derivePageContentTitle,
  getPageSections,
  getSectionSchema,
  hydrateLegacySummaryFields,
  parseCards,
  serializeCards,
} from "./schema/pageContentSchema";
import { preserveUnknownFields } from "./schema/contactLegacyFields";
import {
  createContentMediaReference,
  getContentItems,
  savePageSections,
  syncContentMediaUsage,
} from "./data/contentStore";
import {
  getMediaIdFromReference,
  hydrateMediaCache,
  resolveMediaReference,
  updateMediaItems,
} from "../media/data/mediaStore";
import { toMediaItem, uploadMediaApi } from "@/services/media.service";
import type { MediaItem } from "../media/types/media.types";
import MediaPicker from "../media/components/MediaPicker";
import AboutPagePreview from "./preview/AboutPagePreview";
import CardsField from "./components/CardsField";
import DeleteConfirmDialog from "../shared/DeleteConfirmDialog";
import { ABOUT_SECTION_FIELD_DEFAULTS } from "./preview/aboutPreviewData";

type SectionValues = Record<string, Record<string, string>>;

const ABOUT_SECTIONS = getPageSections("about");

const ABOUT_SECTION_KEYS = new Set(
  ABOUT_SECTIONS.map((section) => section.key),
);

/**
 * Whether `item` is one of the About sections this editor manages. Rows for
 * retired sections (`problems`, `focus`, … from the old schema) can still be
 * in the database; they are not on the public page, so they must neither
 * decide the page's publish status nor be flipped by it.
 */
function isCurrentAboutSection(item: CmsContent): boolean {
  return (
    item.page === "about" &&
    item.type === "page" &&
    !!item.sectionKey &&
    ABOUT_SECTION_KEYS.has(item.sectionKey)
  );
}

const FIELD_DEFAULTS = ABOUT_SECTION_FIELD_DEFAULTS as Record<
  string,
  Record<string, string>
>;

/** Shared control styling — matches the Home / Contact / generic content form. */
const FIELD_CLASS =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/15";

// Must match the backend's MinIO upload limit (see MAX_FILE_SIZE_BYTES in
// smartbin-be's minio.service.ts) — same as the Media Library page.
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
const MAX_FILE_MB = (MAX_FILE_SIZE_BYTES / (1024 * 1024)).toFixed(0);

/** The live-site fallback text for a field, shown as ghost placeholder. */
function defaultFor(sectionKey: string, fieldKey: string): string {
  return FIELD_DEFAULTS[sectionKey]?.[fieldKey] ?? "";
}

/**
 * Form state holds only the editor's explicit overrides; every blank field
 * falls back to the current live-site text. A section saved before this schema
 * existed (the seeded "About hero" record carries its copy on `heading`/`body`
 * only) is mapped back into its fields by `hydrateLegacySummaryFields`, so the
 * editor opens on that copy instead of blank inputs — see `ContactPageForm`.
 */
function buildInitialValues(saved: CmsContent[]): SectionValues {
  const values: SectionValues = {};

  for (const section of ABOUT_SECTIONS) {
    const stored = saved.find(
      (item) =>
        item.page === "about" &&
        item.type === "page" &&
        item.sectionKey === section.key,
    );
    const storedFields = stored?.fields ?? {};
    const legacyFields = stored
      ? hydrateLegacySummaryFields(
          "about",
          section.key,
          stored,
          FIELD_DEFAULTS[section.key],
        )
      : {};

    const sectionValues: Record<string, string> = {};
    for (const field of section.fields) {
      sectionValues[field.key] =
        storedFields[field.key] || legacyFields[field.key] || "";
    }
    values[section.key] = sectionValues;
  }

  return values;
}

/** The version each About section stands at in `items`, keyed by section. */
function buildSectionVersions(items: CmsContent[]): Record<string, number> {
  const versions: Record<string, number> = {};

  for (const item of items) {
    if (item.page === "about" && item.type === "page" && item.sectionKey) {
      versions[item.sectionKey] = item.version;
    }
  }

  return versions;
}

/**
 * Whole-page editor for the public About page. Loads every section from
 * `/cms/contents` and saves back in one transactional batch, exactly like the
 * Home and Contact editors — see `ContactPageForm` for the reasoning behind
 * `baseVersions`, `loadFailed`, `conflicted` and dirty-section tracking.
 */
export default function AboutPageForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [saved, setSaved] = useState<CmsContent[]>([]);
  const [baseVersions, setBaseVersions] = useState<Record<string, number>>({});
  const [values, setValues] = useState<SectionValues>(() =>
    buildInitialValues([]),
  );
  const [isHydrated, setIsHydrated] = useState(false);
  const [activeSection, setActiveSection] = useState<string>(() => {
    // A `?section=` this schema doesn't define (e.g. a card for one of the
    // retired About sections) falls back to the first section.
    const requested = searchParams.get("section");
    const match = ABOUT_SECTIONS.find((section) => section.key === requested);
    return match?.key ?? ABOUT_SECTIONS[0]?.key ?? "hero";
  });
  const [imagePickerFor, setImagePickerFor] = useState<{
    sectionKey: string;
    fieldKey: string;
  } | null>(null);
  /** `section:field` of the image field whose device upload is in flight. */
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  /** Per image field (`section:field`), why its last device upload failed. */
  const [uploadErrors, setUploadErrors] = useState<Record<string, string>>({});
  /** The "Save draft on a live page" confirmation is open. */
  const [confirmDraft, setConfirmDraft] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [conflicted, setConflicted] = useState(false);
  /** Section keys with unsaved edits — only these are sent as full records on save. */
  const [dirtySections, setDirtySections] = useState<Set<string>>(new Set());
  const isSavingRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const hydrate = window.setTimeout(() => {
      Promise.all([
        getContentItems(),
        // Mirror the backend media list into the cache `resolveMediaReference`
        // reads, so saved `media:<id>` images show in the preview.
        hydrateMediaCache().catch(() => null),
      ])
        .then(([items]) => {
          if (cancelled) return;
          setSaved(items);
          setBaseVersions(buildSectionVersions(items));
          setValues(buildInitialValues(items));
          setLoadFailed(false);
        })
        .catch(() => {
          if (!cancelled) {
            setLoadFailed(true);
            setError("Could not load the About page content. Please refresh.");
          }
        })
        .finally(() => {
          if (!cancelled) setIsHydrated(true);
        });
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(hydrate);
    };
  }, []);

  const setField = (sectionKey: string, fieldKey: string, value: string) => {
    setDirtySections((current) =>
      current.has(sectionKey) ? current : new Set(current).add(sectionKey),
    );
    setValues((current) => ({
      ...current,
      [sectionKey]: { ...current[sectionKey], [fieldKey]: value },
    }));
  };

  /** Whether a section still has a required field with neither value nor default. */
  const sectionMissingRequired = (sectionKey: string) => {
    const section = ABOUT_SECTIONS.find((item) => item.key === sectionKey);
    const sectionValues = values[sectionKey] ?? {};

    return (section?.fields ?? []).some(
      (field) =>
        field.required &&
        !(sectionValues[field.key] ?? "").trim() &&
        !defaultFor(sectionKey, field.key).trim(),
    );
  };

  const missingRequired = ABOUT_SECTIONS.some((section) =>
    sectionMissingRequired(section.key),
  );

  /**
   * The About page shares one publish status across its sections. Read it off
   * the first current section in page order — never a retired row, which
   * could show the page as published (and offer "unpublish") while every
   * section visitors can see is still a draft.
   */
  const currentStatus: ContentStatus =
    ABOUT_SECTIONS.map((section) =>
      saved.find(
        (item) =>
          isCurrentAboutSection(item) && item.sectionKey === section.key,
      ),
    ).find(Boolean)?.status ?? "draft";
  const isPublished = currentStatus === "published";
  const saveBlocked =
    isSaving || loadFailed || conflicted || uploadingField !== null;

  const handleMediaSelect = (media: MediaItem) => {
    if (imagePickerFor) {
      setField(
        imagePickerFor.sectionKey,
        imagePickerFor.fieldKey,
        createContentMediaReference(media.id),
      );
    }
    setImagePickerFor(null);
  };

  /**
   * Upload an image straight from the admin's device into an image field.
   *
   * It goes through the same `POST /media` as the Media Library page, so the
   * file lands in MinIO and shows up in the Media Library like any other
   * upload; the field then references it as `media:<key>`, exactly as if it
   * had been picked there. The uploaded item is added to the local media cache
   * immediately so the thumbnail and preview resolve without waiting for a
   * full re-list.
   */
  const handleDeviceUpload = async (
    sectionKey: string,
    fieldKey: string,
    file: File,
  ) => {
    const uploadKey = `${sectionKey}:${fieldKey}`;
    const failWith = (message: string) =>
      setUploadErrors((current) => ({ ...current, [uploadKey]: message }));

    if (!file.type.startsWith("image/")) {
      failWith("Only image files can be uploaded.");
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      failWith(`The image must be ${MAX_FILE_MB} MB or smaller.`);
      return;
    }

    setUploadingField(uploadKey);
    setUploadErrors((current) => {
      const next = { ...current };
      delete next[uploadKey];
      return next;
    });

    try {
      const uploaded = await uploadMediaApi(file);
      const item = toMediaItem({
        ...uploaded,
        lastModified: new Date().toISOString(),
      });
      await updateMediaItems((cached) => [
        item,
        ...cached.filter((cachedItem) => cachedItem.id !== item.id),
      ]).catch(() => false);
      setField(sectionKey, fieldKey, createContentMediaReference(item.id));
    } catch (uploadError) {
      failWith(
        uploadError instanceof Error && uploadError.message
          ? uploadError.message
          : "Could not upload the image. Please try again.",
      );
    } finally {
      setUploadingField(null);
    }
  };

  /** Live cards for a field: the editor's override, or the site default while unedited. */
  const cardsFor = (sectionKey: string, fieldKey: string): CardItem[] => {
    const raw = values[sectionKey]?.[fieldKey] ?? "";
    return parseCards(raw.trim() ? raw : defaultFor(sectionKey, fieldKey));
  };

  const updateCards = (
    sectionKey: string,
    fieldKey: string,
    updater: (cards: CardItem[]) => CardItem[],
  ) => {
    setField(
      sectionKey,
      fieldKey,
      serializeCards(updater(cardsFor(sectionKey, fieldKey))),
    );
  };

  /**
   * Drop an `image` reference that no longer resolves to a media item (another
   * admin deleted it while this editor was open), so a save doesn't write a
   * dangling reference back — same as `HomePageForm`.
   */
  function sanitizeMediaFields(
    sectionKey: string,
    fields: Record<string, string>,
  ): Record<string, string> {
    const section = ABOUT_SECTIONS.find((item) => item.key === sectionKey);
    const sanitized = { ...fields };

    for (const field of section?.fields ?? []) {
      if (field.type !== "image") continue;
      const ref = (sanitized[field.key] ?? "").trim();
      if (ref && getMediaIdFromReference(ref) && !resolveMediaReference(ref)) {
        sanitized[field.key] = "";
      }
    }

    return sanitized;
  }

  const handleSave = async (status: ContentStatus) => {
    if (isSavingRef.current) return;

    if (loadFailed) {
      setError(
        "The About page content could not be loaded, so it cannot be saved yet. Refresh the page and try again.",
      );
      return;
    }

    if (conflicted) {
      setError(
        "Someone else changed this page while you were editing it. Reload the page to see their version, then reapply your changes — saving now would overwrite what they saved.",
      );
      return;
    }

    if (missingRequired) {
      setError("Fill in every required field (marked *) before saving.");
      return;
    }

    isSavingRef.current = true;
    setIsSaving(true);
    setError(null);

    try {
      // Re-sync the media list so `sanitizeMediaFields` checks against what
      // exists now, not what existed when the page loaded.
      await hydrateMediaCache().catch(() => null);

      const dirtySectionKeys = ABOUT_SECTIONS.map(
        (section) => section.key,
      ).filter((key) => dirtySections.has(key));

      // Every record this save reasons about carries the version its section
      // was loaded at — see `ContactPageForm`'s `baseVersions`.
      const baseline = saved.map((item) =>
        item.page === "about" &&
        item.type === "page" &&
        item.sectionKey &&
        baseVersions[item.sectionKey] !== undefined
          ? { ...item, version: baseVersions[item.sectionKey] }
          : item,
      );

      const items: CmsContent[] = dirtySectionKeys.map((sectionKey) => {
        const existing = baseline.find(
          (item) =>
            item.page === "about" &&
            item.type === "page" &&
            item.sectionKey === sectionKey,
        );
        // Store only the editor's overrides, plus any keys a retired schema
        // left on the record (e.g. the hero's old button labels).
        const fields = {
          ...preserveUnknownFields(
            existing?.fields,
            (getSectionSchema("about", sectionKey)?.fields ?? []).map(
              (field) => field.key,
            ),
          ),
          ...Object.fromEntries(
            Object.entries(
              sanitizeMediaFields(sectionKey, values[sectionKey] ?? {}),
            ).filter(([, value]) => value.trim()),
          ),
        };
        const merged = { ...FIELD_DEFAULTS[sectionKey], ...fields };
        const summary = derivePageContentSummary("about", sectionKey, merged);

        return {
          id: existing?.id ?? "",
          type: "page",
          page: "about",
          sectionKey,
          section:
            getSectionSchema("about", sectionKey)?.label ??
            ABOUT_SECTIONS.find((section) => section.key === sectionKey)!.label,
          title: derivePageContentTitle("about", sectionKey),
          heading: summary.heading,
          body: summary.body,
          image: summary.image,
          imageUrl: summary.image,
          fields,
          status,
          updatedAt: new Date().toISOString(),
          // Placeholder: `savePageSections` sends the baseline record's version.
          version: existing?.version ?? 0,
        };
      });

      // Sections nobody edited this visit still follow the publish/unpublish
      // action, but only their status. Retired rows are left exactly as they
      // are — the public page never shows them.
      const untouchedNeedingStatus = baseline.filter(
        (item) =>
          isCurrentAboutSection(item) &&
          !dirtySectionKeys.includes(item.sectionKey!) &&
          item.status !== status,
      );

      const result = await savePageSections(
        items,
        baseline,
        untouchedNeedingStatus,
        status,
      );
      setSaved(result.contents);

      if (!result.ok) {
        if (result.conflict) setConflicted(true);

        setError(
          result.conflict
            ? "One or more sections were changed by someone else since this page was loaded. Reload the page to see the latest version, then reapply your changes."
            : (result.error ??
                "Could not save the About page. Please try again."),
        );
        return;
      }

      // Best-effort refresh of the browser-local media usage cache; the save
      // itself already landed.
      await Promise.all(
        result.written.map((item) =>
          syncContentMediaUsage(item.id, item.title, item.image).catch(
            () => false,
          ),
        ),
      );

      setBaseVersions(buildSectionVersions(result.contents));
      setDirtySections(new Set());
      router.push("/cms/content");
    } finally {
      isSavingRef.current = false;
      setIsSaving(false);
    }
  };

  if (!isHydrated) {
    return (
      <div className="grid gap-6 xl:grid-cols-2">
        <div className="h-[36rem] rounded-[1.75rem] border border-slate-200 bg-slate-100/80 dark:border-slate-800 dark:bg-slate-900/70" />
        <div className="h-[36rem] rounded-[1.75rem] border border-slate-200 bg-slate-100/80 dark:border-slate-800 dark:bg-slate-900/70" />
      </div>
    );
  }

  const activeSchema =
    ABOUT_SECTIONS.find((section) => section.key === activeSection) ??
    ABOUT_SECTIONS[0];
  const activeValues = values[activeSchema.key] ?? {};
  const defaultCount = activeSchema.fields.filter(
    (field) =>
      !(activeValues[field.key] ?? "").trim() &&
      defaultFor(activeSchema.key, field.key),
  ).length;

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <div className="space-y-5 rounded-[1.75rem] border border-slate-200 bg-white/90 p-6 shadow-sm transition-colors dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-black/20">
        <div className="-mx-6 -mt-6 rounded-t-[1.75rem] border-b border-slate-100 bg-linear-to-r from-cyan-50 via-white to-white px-6 py-4 dark:border-slate-800 dark:from-cyan-950/20 dark:via-slate-900/40 dark:to-slate-900/40">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Edit About page
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Pick a section, then update its words and images — the panel on the
            right previews the whole About page as you type.
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-300">
            {error}
          </div>
        )}

        <div>
          <span className="mb-2 block text-sm font-medium text-slate-900 dark:text-slate-100">
            Page
          </span>
          <p className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
            About
          </p>
        </div>

        <div>
          <label
            htmlFor="about-section"
            className="mb-2 block text-sm font-medium text-slate-900 dark:text-slate-100"
          >
            Section
          </label>
          <select
            id="about-section"
            value={activeSchema.key}
            onChange={(event) => setActiveSection(event.target.value)}
            className={FIELD_CLASS}
          >
            {ABOUT_SECTIONS.map((section) => (
              <option key={section.key} value={section.key}>
                {section.label}
                {sectionMissingRequired(section.key) ? " — needs text" : ""}
              </option>
            ))}
          </select>
          {activeSchema.description && (
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {activeSchema.description}
            </p>
          )}
          {defaultCount > 0 && (
            <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">
              {defaultCount} {defaultCount === 1 ? "field is" : "fields are"}{" "}
              still using the site default.
            </p>
          )}
        </div>

        <div className="space-y-5">
          {activeSchema.fields.map((field) => {
            const fieldId = `about-${activeSchema.key}-${field.key}`;
            const fieldValue = activeValues[field.key] ?? "";
            const fallback = defaultFor(activeSchema.key, field.key);
            const usingDefault = !fieldValue.trim() && Boolean(fallback);
            const overridden =
              Boolean(fieldValue.trim()) &&
              Boolean(fallback) &&
              fieldValue.trim() !== fallback;

            if (field.type === "image") {
              return (
                <ImageField
                  key={field.key}
                  label={field.label}
                  help={field.help}
                  inputId={fieldId}
                  reference={fieldValue}
                  isUploading={
                    uploadingField === `${activeSchema.key}:${field.key}`
                  }
                  uploadDisabled={uploadingField !== null || isSaving}
                  uploadError={uploadErrors[`${activeSchema.key}:${field.key}`]}
                  onPick={() =>
                    setImagePickerFor({
                      sectionKey: activeSchema.key,
                      fieldKey: field.key,
                    })
                  }
                  onUpload={(file) =>
                    void handleDeviceUpload(activeSchema.key, field.key, file)
                  }
                  onClear={() => setField(activeSchema.key, field.key, "")}
                />
              );
            }

            if (field.type === "cards") {
              return (
                <CardsField
                  key={field.key}
                  label={field.label}
                  help={field.help}
                  cards={cardsFor(activeSchema.key, field.key)}
                  isDefault={!fieldValue.trim()}
                  onChange={(updater) =>
                    updateCards(activeSchema.key, field.key, updater)
                  }
                  onResetToDefault={() =>
                    setField(activeSchema.key, field.key, "")
                  }
                />
              );
            }

            return (
              <div key={field.key}>
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <label
                    htmlFor={fieldId}
                    className="block text-sm font-medium text-slate-900 dark:text-slate-100"
                  >
                    {field.label}
                    {field.required && (
                      <span className="ml-1 text-rose-500">*</span>
                    )}
                  </label>
                  {usingDefault && (
                    <span className="inline-flex items-center rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                      Default
                    </span>
                  )}
                  {overridden && (
                    <button
                      type="button"
                      onClick={() => setField(activeSchema.key, field.key, "")}
                      className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 transition hover:text-cyan-700 dark:text-slate-400 dark:hover:text-cyan-300"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Use default
                    </button>
                  )}
                </div>
                {field.type === "textarea" ? (
                  <textarea
                    id={fieldId}
                    rows={4}
                    value={fieldValue}
                    placeholder={fallback || field.placeholder}
                    onChange={(event) =>
                      setField(activeSchema.key, field.key, event.target.value)
                    }
                    className={FIELD_CLASS}
                  />
                ) : (
                  <input
                    id={fieldId}
                    value={fieldValue}
                    placeholder={fallback || field.placeholder}
                    onChange={(event) =>
                      setField(activeSchema.key, field.key, event.target.value)
                    }
                    className={FIELD_CLASS}
                  />
                )}
                {field.help ? (
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {field.help}
                  </p>
                ) : usingDefault ? (
                  <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                    Showing the current site text. Type here to replace it.
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {loadFailed
              ? "Saving is unavailable until the page content loads. Refresh to try again."
              : conflicted
                ? "Saving is blocked because someone else changed this page. Reload to continue."
                : missingRequired
                  ? "Some required fields are still empty."
                  : dirtySections.size > 0
                    ? isPublished
                      ? "Unsaved changes — publish them to update the live page."
                      : "Unsaved changes"
                    : `All sections up to date — currently ${currentStatus}.`}
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => router.push("/cms/content")}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            {isPublished && (
              <button
                type="button"
                onClick={() => handleSave("unpublished")}
                disabled={saveBlocked}
                className="rounded-lg border border-rose-200 bg-white px-4 py-2.5 text-sm font-medium text-rose-700 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-rose-900/50 dark:bg-slate-900 dark:text-rose-300 dark:hover:bg-rose-950/30"
              >
                {isSaving ? "Saving…" : "Unpublish"}
              </button>
            )}
            {/*
             * Every section carries a single status, so saving a published
             * page as a draft takes it off the site rather than keeping a
             * private copy of the edits — confirm that first.
             */}
            <button
              type="button"
              onClick={() =>
                isPublished ? setConfirmDraft(true) : void handleSave("draft")
              }
              disabled={saveBlocked}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {isSaving ? "Saving…" : "Save draft"}
            </button>
            <button
              type="button"
              onClick={() => handleSave("published")}
              disabled={saveBlocked}
              className="rounded-lg bg-cyan-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-700 disabled:cursor-not-allowed disabled:bg-cyan-300 dark:disabled:bg-cyan-900/50"
            >
              {isSaving ? "Saving…" : "Save and publish"}
            </button>
          </div>
        </div>
      </div>

      <AboutPagePreview sections={values} />

      <MediaPicker
        open={imagePickerFor !== null}
        selectedId={
          imagePickerFor
            ? (getMediaIdFromReference(
                values[imagePickerFor.sectionKey]?.[imagePickerFor.fieldKey] ??
                  "",
              ) ?? undefined)
            : undefined
        }
        onClose={() => setImagePickerFor(null)}
        onSelect={handleMediaSelect}
      />

      <DeleteConfirmDialog
        open={confirmDraft}
        title="Save the About page as a draft?"
        description="The About page is live. Saving it as a draft takes it off the public website until you publish it again."
        confirmLabel="Save as draft"
        isConfirming={isSaving}
        onCancel={() => setConfirmDraft(false)}
        onConfirm={() => {
          setConfirmDraft(false);
          void handleSave("draft");
        }}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ fields */

function ImageField({
  label,
  help,
  inputId,
  reference,
  isUploading,
  uploadDisabled,
  uploadError,
  onPick,
  onUpload,
  onClear,
}: {
  label: string;
  help?: string;
  inputId: string;
  reference: string;
  isUploading: boolean;
  uploadDisabled: boolean;
  uploadError?: string;
  onPick: () => void;
  onUpload: (file: File) => void;
  onClear: () => void;
}) {
  const ref = reference.trim();
  const url = ref ? (resolveMediaReference(ref) ?? ref) : "";
  const fileInputId = `${inputId}-upload`;

  return (
    <div>
      <span className="mb-2 flex flex-wrap items-center gap-2 text-sm font-medium text-slate-900 dark:text-slate-100">
        {label}
        {!ref && (
          <span className="inline-flex items-center rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
            Default
          </span>
        )}
      </span>

      <div className="flex items-center gap-3">
        <div className="relative aspect-video w-40 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-950">
          {isUploading ? (
            <span className="flex h-full flex-col items-center justify-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Uploading…
            </span>
          ) : url ? (
            <Image
              src={url}
              alt={label}
              fill
              unoptimized
              className="object-cover"
            />
          ) : (
            <span className="flex h-full items-center justify-center px-2 text-center text-[11px] text-slate-500 dark:text-slate-400">
              Site default image
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <label
            htmlFor={fileInputId}
            aria-disabled={uploadDisabled}
            className={`inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-2 text-xs font-semibold text-white transition focus-within:ring-2 focus-within:ring-cyan-500/40 hover:bg-cyan-700 ${
              uploadDisabled
                ? "pointer-events-none opacity-50"
                : "cursor-pointer"
            }`}
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Upload from device
            <input
              id={fileInputId}
              type="file"
              accept="image/*"
              disabled={uploadDisabled}
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                // Reset so picking the same file again still fires onChange.
                event.target.value = "";
                if (file) onUpload(file);
              }}
            />
          </label>
          <button
            type="button"
            onClick={onPick}
            disabled={isUploading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-cyan-700 transition hover:bg-cyan-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-cyan-300 dark:hover:bg-cyan-950/25"
          >
            <ImagePlus className="h-3.5 w-3.5" />
            Choose from library
          </button>
          {ref && (
            <button
              type="button"
              onClick={onClear}
              disabled={isUploading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Use default
            </button>
          )}
        </div>
      </div>

      {uploadError ? (
        <p
          role="alert"
          className="mt-1.5 text-xs text-rose-600 dark:text-rose-400"
        >
          {uploadError}
        </p>
      ) : (
        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
          {help ??
            `Upload from your device (up to ${MAX_FILE_MB} MB) or pick from the Media Library — uploads are added to the Media Library too. Leave empty to keep the site's current image.`}
        </p>
      )}
    </div>
  );
}
