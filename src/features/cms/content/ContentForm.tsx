"use client"; // This is a client component as it uses useState and useEffect hooks

import Image from "next/image";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, ImagePlus, Trash2 } from "lucide-react";
import type {
  CmsContent,
  ContentStatus,
  PublishPage,
} from "./types/content.type";
import { useEffect, useRef, useState } from "react";
import ContentPreview from "./ContentPreview";
import {
  derivePageContentSummary,
  derivePageContentTitle,
  getPageSections,
  getRequiredFieldKeys,
  getSectionSchema,
  hasPageSchema,
  hydrateLegacySummaryFields,
  PAGE_LABELS,
  type PageSectionSchema,
  parseGallery,
  serializeGallery,
} from "./schema/pageContentSchema";
import {
  createContentMediaReference,
  getContentItems,
  syncContentMediaUsage,
  upsertContent,
} from "./data/contentStore";
import DeleteConfirmDialog from "../shared/DeleteConfirmDialog";
import MediaPicker from "../media/components/MediaPicker";
import {
  getMediaIdFromReference,
  hydrateMediaCache,
  resolveMediaReference,
} from "../media/data/mediaStore";
import type { MediaItem } from "../media/types/media.types";
import ProductPicker from "../products/components/ProductPicker";
import type { CmsProduct } from "../products/types/product.types";
import ProductsField from "./components/ProductsField";

interface ContentFormProps {
  mode: "create" | "edit";
  contentId?: string;
}

/** Shared control styling for every text input, textarea and select. */
const FIELD_CLASS =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/15";

/**
 * Drop any `image`/`gallery` field reference that no longer resolves to a
 * media item — e.g. another admin deleted that image in a different session
 * while this editor stayed open on an unrelated field. Call this against a
 * freshly-hydrated media cache right before save, otherwise a stale
 * reference nobody touched this visit gets written straight back, undoing
 * the strip the media-delete flow already did on the backend.
 */
function sanitizeMediaFields(
  schema: PageSectionSchema,
  fields: Record<string, string>,
): Record<string, string> {
  const sanitized = { ...fields };

  for (const field of schema.fields) {
    if (field.type !== "image" && field.type !== "gallery") continue;
    const raw = sanitized[field.key];
    if (!raw) continue;

    const kept = parseGallery(raw).filter(
      (ref) => !getMediaIdFromReference(ref) || resolveMediaReference(ref),
    );
    sanitized[field.key] = serializeGallery(kept);
  }

  return sanitized;
}

/**
 * Put a pre-`fields` record's authored copy back into the fields the editor
 * renders, so opening and saving it does not collapse `heading`/`body`/`image`
 * into the blanks an empty `fields` would derive. Structured values already on
 * the record win — see `hydrateLegacySummaryFields`. Unlike the Home editor
 * there is no default layer here, so every non-empty legacy slot is recovered.
 */
function withLegacyFieldsRecovered(content: CmsContent): CmsContent {
  const recovered = hydrateLegacySummaryFields(
    content.page,
    content.sectionKey,
    content,
  );

  return Object.keys(recovered).length === 0
    ? content
    : { ...content, fields: { ...recovered, ...(content.fields ?? {}) } };
}

const emptyContent: CmsContent = {
  id: "",
  type: "page",
  title: "",
  // Page starts unset so the create form opens blank until the editor picks one.
  page: "" as PublishPage,
  section: "",
  sectionKey: "",
  fields: {},
  heading: "",
  body: "",
  status: "draft",
  updatedAt: "",
  imageUrl: "",
  // A create carries no version; an edit replaces this with the loaded one.
  version: 0,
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
  const [isMediaPickerOpen, setIsMediaPickerOpen] = useState(false);
  // Which field key the media picker is currently choosing an image for, and
  // whether it replaces that field or appends to a gallery list.
  const [mediaPickerField, setMediaPickerField] = useState("image");
  const [mediaPickerMode, setMediaPickerMode] = useState<"replace" | "append">(
    "replace",
  );
  const [isProductPickerOpen, setIsProductPickerOpen] = useState(false);
  const [productPickerField, setProductPickerField] = useState("products");
  const [isSaving, setIsSaving] = useState(false);
  const isSavingRef = useRef(false);
  // Every content record currently on the backend. A page holds at most one
  // record per section, so this is what tells the section picker which
  // sections are already taken — see `availableSections`.
  const [existingContent, setExistingContent] = useState<CmsContent[]>([]);

  useEffect(() => {
    let cancelled = false;
    const hydrate = window.setTimeout(() => {
      Promise.all([
        getContentItems(),
        // Content loaded from the backend may reference `media:<id>` in its
        // image/fields — mirror the backend media list into the local cache
        // `resolveMediaReference` reads from, so those references resolve
        // (for both the preview and the save guard below) even in a fresh
        // browser session that never opened the Media Picker.
        hydrateMediaCache().catch(() => null),
      ])
        .then(([items]) => {
          if (cancelled) return;
          setExistingContent(items);
          if (mode === "create") return;

          const storedContent = items.find((item) => item.id === contentId);

          if (storedContent) {
            setForm(withLegacyFieldsRecovered(storedContent));
            setIsMissingContent(false);
          } else {
            setForm({ ...emptyContent });
            setIsMissingContent(true);
            setError("This content item could not be found.");
          }
        })
        .catch(() => {
          if (cancelled) return;
          // A create can still go ahead without the list: the section picker
          // just offers every section, and the pre-save check in `handleSave`
          // reads the list again before writing a duplicate.
          if (mode === "create") return;
          setForm({ ...emptyContent });
          setIsMissingContent(true);
          setError("Could not load this content item. Please try again.");
        })
        .finally(() => {
          if (!cancelled) setIsHydrated(true);
        });
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(hydrate);
    };
  }, [mode, contentId]);

  // Content whose page has no defined schema (e.g. a legacy/retired page
  // type the backend still stores content for) uses the plain legacy
  // title/heading/body editor below instead of the structured per-section
  // field editor, so it can be edited safely without deriving fields from a
  // schema that doesn't exist for it.
  const isPageContent = hasPageSchema(form.page);
  const pageSections = form.page ? getPageSections(form.page) : [];
  const sectionSchema = getSectionSchema(form.page, form.sectionKey);
  const dynamicFields = form.fields ?? {};

  /**
   * Section keys on the selected page that already have a record. A page holds
   * one record per section — the public site renders a section from a single
   * record, and the backend enforces that with a unique (page, section)
   * constraint, rejecting a second record with a 409. Filtering those sections
   * out here keeps the admin from walking into that rejection; it is not what
   * guarantees uniqueness.
   */
  const takenSectionKeys = new Set(
    existingContent
      .filter((item) => item.page === form.page && item.id !== form.id)
      .map((item) => item.sectionKey ?? "")
      .filter(Boolean),
  );

  /**
   * What the section picker offers: the page's sections minus the ones
   * already taken. The record's own current section stays in the list, so an
   * edit doesn't lose its selection (and a page whose sections are all taken
   * is still editable).
   */
  const availableSections = pageSections.filter(
    (section) =>
      !takenSectionKeys.has(section.key) || section.key === form.sectionKey,
  );
  const allSectionsTaken =
    mode === "create" &&
    pageSections.length > 0 &&
    availableSections.length === 0;

  /** Whether `page` still has a section with no record — create form only. */
  const pageHasFreeSection = (page: PublishPage) =>
    getPageSections(page).some(
      (section) =>
        !existingContent.some(
          (item) => item.page === page && item.sectionKey === section.key,
        ),
    );

  const setDynamicField = (key: string, value: string) => {
    setForm((current) => {
      const nextFields = { ...(current.fields ?? {}), [key]: value };
      const next: CmsContent = { ...current, fields: nextFields };
      // Keep the shared image slot in sync with the first image of an "image"
      // field (now a multi-image list) so the card thumbnail / usage-sync
      // infrastructure keeps working.
      if (key === "image") {
        const first = parseGallery(value)[0] ?? "";
        next.image = first;
        next.imageUrl = first;
      }
      return next;
    });
  };

  const selectPage = (page: PublishPage | "") => {
    setForm((current) => ({
      ...current,
      page: page as PublishPage,
      sectionKey: "",
      section: "",
      fields: {},
      image: "",
      imageUrl: "",
    }));
  };

  const selectSection = (sectionKey: string) => {
    setForm((current) => ({
      ...current,
      sectionKey,
      section:
        getSectionSchema(current.page, sectionKey)?.label ?? current.section,
      fields: {},
      image: "",
      imageUrl: "",
    }));
  };

  const hasRequiredFields = (content: CmsContent) => {
    if (hasPageSchema(content.page)) {
      if (!content.page || !content.sectionKey) return false;
      // A stored section key this page's schema doesn't define (a section
      // retired from `PAGE_CONTENT_SCHEMA`, or a row created by another
      // client) renders no fields at all, so the structured save would derive
      // a blank heading/body from an empty field map and overwrite what the
      // record actually holds. Require a section the schema knows — the admin
      // picks one first, which is also what gives the fields something to
      // render.
      if (!getSectionSchema(content.page, content.sectionKey)) return false;
      const required = getRequiredFieldKeys(content.page, content.sectionKey);
      return required.every((key) => (content.fields?.[key] ?? "").trim());
    }

    return Boolean(
      content.title.trim() &&
      content.section.trim() &&
      content.heading.trim() &&
      content.body.trim(),
    );
  };

  // `sectionSchema` (not just a non-empty `sectionKey`) — see
  // `hasRequiredFields` for why an unrecognized section must not be saveable.
  const canSave = isPageContent
    ? Boolean(form.page && form.sectionKey && sectionSchema)
    : true;

  /** A loaded record whose section this page's schema no longer defines. */
  const hasUnknownSection = Boolean(
    isPageContent && form.sectionKey && !sectionSchema,
  );

  const handleMediaSelect = (media: MediaItem) => {
    const reference = createContentMediaReference(media.id);
    const fieldKey = mediaPickerField || "image";
    const isPrimaryImage =
      fieldKey === "image" && mediaPickerMode === "replace";
    setForm((current) => {
      const nextFieldValue =
        mediaPickerMode === "append"
          ? serializeGallery([
              ...parseGallery(current.fields?.[fieldKey]),
              reference,
            ])
          : reference;
      return {
        ...current,
        // Keep the shared image slot (card thumbnail) in sync with the first image.
        image: isPrimaryImage ? reference : current.image,
        imageUrl: isPrimaryImage ? reference : current.imageUrl,
        fields: { ...(current.fields ?? {}), [fieldKey]: nextFieldValue },
      };
    });
    setIsMediaPickerOpen(false);
  };

  const handleMediaSelectMany = (items: MediaItem[]) => {
    if (items.length === 0) {
      setIsMediaPickerOpen(false);
      return;
    }
    const fieldKey = mediaPickerField || "image";
    const added = items.map((item) => createContentMediaReference(item.id));
    setForm((current) => {
      const nextValue = serializeGallery([
        ...parseGallery(current.fields?.[fieldKey]),
        ...added,
      ]);
      const syncsPrimary = fieldKey === "image";
      const first = parseGallery(nextValue)[0] ?? "";
      return {
        ...current,
        image: syncsPrimary ? first : current.image,
        imageUrl: syncsPrimary ? first : current.imageUrl,
        fields: { ...(current.fields ?? {}), [fieldKey]: nextValue },
      };
    });
    setIsMediaPickerOpen(false);
  };

  const openMediaPicker = (
    fieldKey: string,
    mode: "replace" | "append" = "replace",
  ) => {
    setMediaPickerField(fieldKey);
    setMediaPickerMode(mode);
    setIsMediaPickerOpen(true);
  };

  const openProductPicker = (fieldKey: string) => {
    setProductPickerField(fieldKey);
    setIsProductPickerOpen(true);
  };

  const handleProductsSelectMany = (products: CmsProduct[]) => {
    setDynamicField(
      productPickerField,
      serializeGallery(products.map((product) => product.id)),
    );
    setIsProductPickerOpen(false);
  };

  // `??` only falls through on null/undefined, so legacy content with
  // `image: ""` and a still-valid `imageUrl` (or vice versa) would keep the
  // empty string instead of falling back — use `||` so an empty string
  // on either slot defers to the other.
  const imageReference = form.image || form.imageUrl || "";
  const imagePreviewUrl = imageReference
    ? (resolveMediaReference(imageReference) ?? imageReference)
    : "";

  /*
   * LIVE PREVIEW CONTENT
   *
   * For page content, `heading`/`body`/`image` are legacy fields normally
   * only derived from `fields` at save time — recompute them here so the
   * preview reflects every keystroke, not just what was last saved.
   */
  const previewContent: CmsContent = isPageContent
    ? {
        ...form,
        ...derivePageContentSummary(
          form.page,
          form.sectionKey,
          form.fields ?? {},
          form.image || form.imageUrl || "",
        ),
      }
    : form;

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
      setError(
        hasUnknownSection
          ? `This record's section ("${form.sectionKey}") is no longer one this page defines. Choose a section above before saving, so its stored heading and body aren't replaced with empty values.`
          : isPageContent
            ? "Choose a page and section, then fill in the required fields before saving."
            : "Title, section, heading, and content are required before saving.",
      );
      return;
    }

    isSavingRef.current = true;
    setIsSaving(true);

    try {
      // Re-sync with the backend media list right before persisting — the
      // cache populated on mount (or last touched by MediaPicker) can be
      // stale by the time the admin saves, e.g. another admin deleted an
      // image while this tab stayed open. Sanitizing/resolving against that
      // stale cache below would let a dangling reference through.
      await hydrateMediaCache().catch(() => null);

      // One record per (page, section) — see `takenSectionKeys`. The list
      // loaded on mount can be minutes stale by the time this saves, so
      // re-read it here rather than trusting the section picker's filter
      // alone: this catches the common case (another admin added the section
      // while this form sat open) with a message naming the section, before
      // the save is attempted.
      //
      // This check cannot make the create safe on its own — it runs before the
      // request it guards, so two admins can both pass it and both POST. The
      // backend's unique (page, section) constraint is what actually decides
      // that race; the loser gets a 409 whose message is surfaced by the catch
      // below. This stays purely for the friendlier, more common path.
      if (isPageContent && form.sectionKey) {
        const latest = await getContentItems().catch(() => null);
        if (latest) {
          setExistingContent(latest);
          const clash = latest.find(
            (item) =>
              item.page === form.page &&
              item.sectionKey === form.sectionKey &&
              item.id !== form.id,
          );
          if (clash) {
            setError(
              `The ${PAGE_LABELS[form.page]} page already has a "${sectionSchema?.label ?? form.sectionKey}" section. Edit that card from the content list instead of adding a second one.`,
            );
            return;
          }
        }
      }

      // Drop any image/gallery field reference that no longer resolves to a
      // media item, not just the one summarized image field — otherwise
      // saving an edit to an unrelated field (e.g. the title) writes every
      // other, untouched gallery entry straight back, including one another
      // admin already deleted.
      const sanitizedFields =
        isPageContent && sectionSchema
          ? sanitizeMediaFields(sectionSchema, form.fields ?? {})
          : form.fields;

      // For schema-managed page content, collapse the dynamic fields into
      // the legacy title/section/heading/body/image slots the list +
      // preview rely on. Page content with no schema (see `isPageContent`)
      // is edited directly via those legacy slots instead, so there's
      // nothing to derive — leave it untouched.
      const pageDerived = isPageContent
        ? (() => {
            const summary = derivePageContentSummary(
              form.page,
              form.sectionKey,
              sanitizedFields ?? {},
              form.image || form.imageUrl || "",
            );
            return {
              title: derivePageContentTitle(form.page, form.sectionKey),
              section:
                getSectionSchema(form.page, form.sectionKey)?.label ??
                form.section,
              heading: summary.heading,
              body: summary.body,
              image: summary.image,
              imageUrl: summary.image,
            };
          })()
        : null;

      const savedContent: CmsContent = {
        ...form,
        ...(pageDerived ?? {}),
        id: form.id,
        fields: sanitizedFields,
        // `??` would keep an empty `form.image`/`form.imageUrl` instead of
        // falling back to the other slot — use `||` so legacy content with
        // one populated and the other empty doesn't lose its image on save.
        image: pageDerived?.image || form.image || form.imageUrl || "",
        imageUrl: pageDerived?.imageUrl || form.image || form.imageUrl || "",
        status: mode === "create" ? "draft" : status,
        updatedAt: new Date().toISOString(),
      };
      const image = savedContent.image ?? "";
      // Legacy (non-schema) page content keeps its image on this top-level
      // slot directly rather than in a schema field `sanitizeMediaFields`
      // would cover, so it still needs its own dangling-reference guard.
      if (!isPageContent && image.startsWith("media:")) {
        if (!resolveMediaReference(image)) {
          setError(
            "The selected image is no longer available. Please select it again before saving.",
          );
          return;
        }
      }

      setError(null);
      // `form.version` is the version this editor loaded — the backend
      // rejects the save if another admin has changed the record since.
      const saved = await upsertContent(savedContent, form.version);

      // Best-effort: this only updates the browser-local media usage cache,
      // not the saved content itself, so a failure here shouldn't undo an
      // already-successful backend save.
      void syncContentMediaUsage(saved.id, form.title, image);

      router.push("/cms/content");
    } catch (error) {
      // `upsertContent` rethrows every failure (not just `CmsConflictError`)
      // so the backend's specific message — e.g. a stale media/product/FAQ
      // reference rejected by the save-time validation in smartbin-be's
      // CmsService — reaches the admin instead of a generic fallback.
      setError(
        error instanceof Error
          ? error.message
          : "We could not save that change. Please try again.",
      );
    } finally {
      isSavingRef.current = false;
      setIsSaving(false);
    }
  };

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <div className="space-y-5 rounded-[1.75rem] border border-slate-200 bg-white/90 p-6 shadow-sm transition-colors dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-black/20">
        <div className="-mx-6 -mt-6 rounded-t-[1.75rem] border-b border-slate-100 bg-linear-to-r from-cyan-50 via-white to-white px-6 py-4 dark:border-slate-800 dark:from-cyan-950/20 dark:via-slate-900/40 dark:to-slate-900/40">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {mode === "create" ? "New content" : "Edit content"}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Fill in the fields below — the panel on the right previews how it
            appears on the public site.
          </p>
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

        {isPageContent && (
          <>
            {/* The page a section belongs to is fixed once it's created, so the
                edit form just shows it as a read-only label. */}
            {mode === "edit" ? (
              <div>
                <span className="mb-2 block text-sm font-medium text-slate-900 dark:text-slate-100">
                  Page
                </span>
                <p className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                  {PAGE_LABELS[form.page as PublishPage] ?? form.page ?? "—"}
                </p>
              </div>
            ) : (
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
                    selectPage(event.target.value as PublishPage | "")
                  }
                  className={FIELD_CLASS}
                >
                  <option value="">— Select a page —</option>
                  {(Object.keys(PAGE_LABELS) as PublishPage[]).map(
                    (pageKey) => {
                      // A page whose every section already has a record has
                      // nothing left to add — say so on the option itself
                      // rather than letting it lead to an empty section list.
                      const isFull =
                        mode === "create" && !pageHasFreeSection(pageKey);
                      return (
                        <option key={pageKey} value={pageKey} disabled={isFull}>
                          {PAGE_LABELS[pageKey]}
                          {isFull ? " — all sections used" : ""}
                        </option>
                      );
                    },
                  )}
                </select>
              </div>
            )}

            {form.page && (
              <div>
                <label
                  htmlFor="content-section-key"
                  className="mb-2 block text-sm font-medium text-slate-900 dark:text-slate-100"
                >
                  Section
                </label>
                <select
                  id="content-section-key"
                  value={form.sectionKey ?? ""}
                  onChange={(event) => selectSection(event.target.value)}
                  className={FIELD_CLASS}
                >
                  <option value="">— Select a section —</option>
                  {availableSections.map((section) => (
                    <option key={section.key} value={section.key}>
                      {section.label}
                    </option>
                  ))}
                </select>
                {allSectionsTaken && (
                  <p className="mt-1 text-xs font-medium text-amber-600 dark:text-amber-400">
                    Every section on this page already has content. Edit the
                    existing card from the content list instead of adding a
                    second one.
                  </p>
                )}
                {sectionSchema?.description && (
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {sectionSchema.description}
                  </p>
                )}
                {hasUnknownSection && (
                  <p className="mt-1 text-xs font-medium text-amber-600 dark:text-amber-400">
                    This record&apos;s section (&ldquo;{form.sectionKey}&rdquo;)
                    is no longer one this page defines, so there are no fields
                    to edit. Pick a section above before saving — saving as-is
                    would replace its stored heading and body with empty values.
                  </p>
                )}
              </div>
            )}

            {sectionSchema ? (
              <div className="space-y-5">
                {sectionSchema.fields.map((field) => {
                  if (field.type === "gallery" || field.type === "image") {
                    const galleryRefs = parseGallery(dynamicFields[field.key]);
                    const setRefs = (refs: string[]) =>
                      setDynamicField(field.key, serializeGallery(refs));
                    const move = (index: number, delta: number) => {
                      const target = index + delta;
                      if (target < 0 || target >= galleryRefs.length) return;
                      const next = [...galleryRefs];
                      [next[index], next[target]] = [next[target], next[index]];
                      setRefs(next);
                    };
                    const isPrimary = field.key === "image";

                    return (
                      <div key={field.key}>
                        <span className="mb-2 flex flex-wrap items-center gap-2 text-sm font-medium text-slate-900 dark:text-slate-100">
                          {field.label}
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                            {galleryRefs.length}{" "}
                            {galleryRefs.length === 1 ? "image" : "images"}
                          </span>
                          {isPrimary && galleryRefs.length > 1 && (
                            <span className="text-[11px] font-normal text-slate-400 dark:text-slate-500">
                              first image is the card thumbnail
                            </span>
                          )}
                        </span>

                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                          {galleryRefs.map((ref, index) => {
                            const url = resolveMediaReference(ref) ?? ref;
                            return (
                              <div
                                key={`${ref}-${index}`}
                                className="group relative aspect-video overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-950"
                              >
                                {url && (
                                  <Image
                                    src={url}
                                    alt={`${field.label} ${index + 1}`}
                                    fill
                                    unoptimized
                                    className="object-cover"
                                  />
                                )}
                                <span className="absolute left-1.5 top-1.5 rounded-md bg-slate-950/70 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                  {index + 1}
                                </span>
                                <div className="absolute inset-0 flex items-center justify-center gap-1 bg-slate-950/0 opacity-0 transition group-hover:bg-slate-950/45 group-hover:opacity-100">
                                  <button
                                    type="button"
                                    aria-label={`Move image ${index + 1} earlier`}
                                    disabled={index === 0}
                                    onClick={() => move(index, -1)}
                                    className="rounded-md bg-white/90 p-1 text-slate-900 disabled:opacity-40"
                                  >
                                    <ArrowUp className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={`Move image ${index + 1} later`}
                                    disabled={index === galleryRefs.length - 1}
                                    onClick={() => move(index, 1)}
                                    className="rounded-md bg-white/90 p-1 text-slate-900 disabled:opacity-40"
                                  >
                                    <ArrowDown className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={`Remove image ${index + 1}`}
                                    onClick={() =>
                                      setRefs(
                                        galleryRefs.filter(
                                          (_, i) => i !== index,
                                        ),
                                      )
                                    }
                                    className="rounded-md bg-rose-600/90 p-1 text-white"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}

                          <button
                            type="button"
                            onClick={() => openMediaPicker(field.key, "append")}
                            className="flex aspect-video flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-slate-300 text-xs font-medium text-cyan-700 transition hover:border-cyan-400 hover:bg-cyan-50 dark:border-slate-700 dark:text-cyan-300 dark:hover:border-cyan-500 dark:hover:bg-cyan-950/25"
                          >
                            <ImagePlus className="h-4 w-4" />
                            Add images
                          </button>
                        </div>

                        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                          {field.help ??
                            "Add one or more images from the shared Media Library."}
                        </p>
                      </div>
                    );
                  }

                  if (field.type === "products") {
                    return (
                      <ProductsField
                        key={field.key}
                        label={field.label}
                        help={field.help}
                        refs={parseGallery(dynamicFields[field.key])}
                        onOpenPicker={() => openProductPicker(field.key)}
                        onChange={(updater) =>
                          setDynamicField(
                            field.key,
                            serializeGallery(
                              updater(parseGallery(dynamicFields[field.key])),
                            ),
                          )
                        }
                      />
                    );
                  }

                  const fieldValue = dynamicFields[field.key] ?? "";

                  return (
                    <div key={field.key}>
                      <label
                        htmlFor={`content-field-${field.key}`}
                        className="mb-2 block text-sm font-medium text-slate-900 dark:text-slate-100"
                      >
                        {field.label}
                        {field.required && (
                          <span className="ml-1 text-rose-500">*</span>
                        )}
                      </label>
                      {field.type === "textarea" ? (
                        <textarea
                          id={`content-field-${field.key}`}
                          rows={5}
                          value={fieldValue}
                          placeholder={field.placeholder}
                          onChange={(event) =>
                            setDynamicField(field.key, event.target.value)
                          }
                          className={FIELD_CLASS}
                        />
                      ) : (
                        <input
                          id={`content-field-${field.key}`}
                          value={fieldValue}
                          placeholder={field.placeholder}
                          onChange={(event) =>
                            setDynamicField(field.key, event.target.value)
                          }
                          className={FIELD_CLASS}
                        />
                      )}
                      {field.help && (
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {field.help}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {form.page
                  ? "Choose a section to start editing its content."
                  : "Choose a page to see the fields available for it."}
              </p>
            )}
          </>
        )}

        {!isPageContent && (
          <>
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
                className={FIELD_CLASS}
              />
            </div>
            <div>
              <label
                htmlFor="content-heading"
                className="mb-2 block text-sm font-medium text-slate-900 dark:text-slate-100"
              >
                Short Summary
              </label>
              <input
                id="content-heading"
                value={form.heading}
                onChange={(event) =>
                  setForm({ ...form, heading: event.target.value })
                }
                className={FIELD_CLASS}
              />
            </div>
            <div>
              <span className="mb-2 block text-sm font-medium text-slate-900 dark:text-slate-100">
                Page
              </span>
              {mode === "edit" ? (
                // The page a content item belongs to is fixed once it's created,
                // so the edit form just shows it as a read-only label.
                <p className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                  {PAGE_LABELS[form.page as PublishPage] ?? form.page ?? "—"}
                </p>
              ) : (
                <select
                  id="content-page"
                  value={form.page}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      page: event.target.value as PublishPage,
                    })
                  }
                  className={FIELD_CLASS}
                >
                  <option value="">— Select a page —</option>
                  {(Object.keys(PAGE_LABELS) as PublishPage[]).map(
                    (pageKey) => {
                      // A page whose every section already has a record has
                      // nothing left to add — say so on the option itself
                      // rather than letting it lead to an empty section list.
                      const isFull =
                        mode === "create" && !pageHasFreeSection(pageKey);
                      return (
                        <option key={pageKey} value={pageKey} disabled={isFull}>
                          {PAGE_LABELS[pageKey]}
                          {isFull ? " — all sections used" : ""}
                        </option>
                      );
                    },
                  )}
                </select>
              )}
            </div>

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
                  onClick={() => openMediaPicker("image")}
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
            <div>
              {/* `section` is derived from the backend's (page, sectionKey)
                  identity — editing it here wouldn't actually change
                  anything, since save sends `sectionKey`, not this label.
                  Show it read-only instead of a misleading editable input. */}
              <span className="mb-2 block text-sm font-medium text-slate-900 dark:text-slate-100">
                Section
              </span>
              <p className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                {form.section || "—"}
              </p>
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
                className={FIELD_CLASS}
              />
            </div>
          </>
        )}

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
            disabled={isSaving || isMissingContent || !canSave}
            className="rounded-lg bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-700 disabled:cursor-not-allowed disabled:bg-cyan-300 disabled:hover:bg-cyan-300 dark:disabled:bg-cyan-900/50 dark:disabled:hover:bg-cyan-900/50"
          >
            Save Draft
          </button>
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
                  setError(
                    "Title, section, heading, and content are required before changing status.",
                  );
                  return;
                }
                setError(null);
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
      <ContentPreview content={previewContent} />
      <MediaPicker
        open={isMediaPickerOpen}
        multiple={mediaPickerMode === "append"}
        onClose={() => setIsMediaPickerOpen(false)}
        onSelect={handleMediaSelect}
        onSelectMany={handleMediaSelectMany}
      />
      <ProductPicker
        open={isProductPickerOpen}
        selectedIds={parseGallery(dynamicFields[productPickerField])}
        onClose={() => setIsProductPickerOpen(false)}
        onSelectMany={handleProductsSelectMany}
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
