"use client";

import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ImagePlus, RotateCcw, Trash2 } from "lucide-react";

import type { CmsContent, ContentStatus } from "./types/content.type";
import {
  type CardItem,
  derivePageContentSummary,
  derivePageContentTitle,
  getPageSections,
  getSectionSchema,
  hydrateLegacySummaryFields,
  parseCards,
  parseGallery,
  serializeCards,
  serializeGallery,
} from "./schema/pageContentSchema";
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
} from "../media/data/mediaStore";
import type { MediaItem } from "../media/types/media.types";
import MediaPicker from "../media/components/MediaPicker";
import ProductPicker from "../products/components/ProductPicker";
import type { CmsProduct } from "../products/types/product.types";
import FaqPicker from "../faqs/components/FaqPicker";
import type { CmsFaq } from "../faqs/types/faq.types";
import HomePagePreview from "./preview/HomePagePreview";
import ProductsField from "./components/ProductsField";
import FaqsField from "./components/FaqsField";
import CardsField from "./components/CardsField";
import { HOME_SECTION_FIELD_DEFAULTS } from "./preview/homePreviewData";

type SectionValues = Record<string, Record<string, string>>;

const HOME_SECTIONS = getPageSections("home");

const FIELD_DEFAULTS = HOME_SECTION_FIELD_DEFAULTS as Record<
  string,
  Record<string, string>
>;

/** Shared control styling — matches the Contact / generic content form. */
const FIELD_CLASS =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/15";

/** The live-site fallback text for a field, shown as ghost placeholder. */
function defaultFor(sectionKey: string, fieldKey: string): string {
  return FIELD_DEFAULTS[sectionKey]?.[fieldKey] ?? "";
}

/**
 * Form state holds only the editor's explicit overrides. Every blank field
 * falls back to the current live-site text, shown as ghost placeholder with a
 * "Default" tag so the editor always sees what visitors get today.
 *
 * A section imported from the released build's localStorage is the exception:
 * it carries its authored copy on the top-level `heading`/`body`/`image` slots
 * and has no `fields` at all. Left as-is it would open with blank inputs, and
 * the first edit to any one field would save the whole section back from
 * defaults plus that edit — silently replacing the admin's migrated copy.
 * `hydrateLegacySummaryFields` maps those slots back into the fields they are
 * derived from, so the form opens showing that copy and a save rewrites only
 * what was actually changed. It returns nothing for a section already holding
 * structured fields, or whose summary is merely the defaults echoed back.
 */
function buildInitialValues(saved: CmsContent[]): SectionValues {
  const values: SectionValues = {};

  for (const section of HOME_SECTIONS) {
    const stored = saved.find(
      (item) =>
        item.page === "home" &&
        item.type === "page" &&
        item.sectionKey === section.key,
    );
    const storedFields = stored?.fields ?? {};
    const legacyFields = stored
      ? hydrateLegacySummaryFields(
          "home",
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

export default function HomePageForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [saved, setSaved] = useState<CmsContent[]>([]);
  const [values, setValues] = useState<SectionValues>(() =>
    buildInitialValues([]),
  );
  const [isHydrated, setIsHydrated] = useState(false);
  const [activeSection, setActiveSection] = useState<string>(() => {
    const requested = searchParams.get("section");
    const match = HOME_SECTIONS.find((section) => section.key === requested);
    return match?.key ?? HOME_SECTIONS[0]?.key ?? "hero";
  });
  const [imagePickerFor, setImagePickerFor] = useState<{
    sectionKey: string;
    fieldKey: string;
    mode: "replace" | "append";
  } | null>(null);
  const [productPickerFor, setProductPickerFor] = useState<{
    sectionKey: string;
    fieldKey: string;
  } | null>(null);
  const [faqPickerFor, setFaqPickerFor] = useState<{
    sectionKey: string;
    fieldKey: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  /**
   * The initial load failed, so this editor does not know which sections
   * already exist, nor the version each was last saved at. Saving anyway
   * would recreate existing sections as duplicates — fail closed and make
   * the admin reload instead.
   */
  const [loadFailed, setLoadFailed] = useState(false);
  /**
   * A save was rejected because another admin had changed one of these
   * sections since this page loaded. `savePageSections` resyncs `saved` to
   * the backend's newer records — including their newer versions — while
   * `values` still holds this editor's fields from before that change.
   * Saving again would send those stale fields under the freshly adopted
   * versions, and the backend would accept it, silently overwriting exactly
   * the edit the conflict protected. So fail closed: saving stays blocked
   * until the page is reloaded, which is the only thing that rebuilds
   * `values` from the current records. The editor's text stays on screen
   * meanwhile, so it can be copied out before reloading.
   */
  const [conflicted, setConflicted] = useState(false);
  /** Section keys with unsaved edits — only these are sent as full records on save. */
  const [dirtySections, setDirtySections] = useState<Set<string>>(new Set());
  const isSavingRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const hydrate = window.setTimeout(() => {
      Promise.all([
        getContentItems(),
        // Saved sections may reference `media:<id>` in their fields — mirror
        // the backend media list into the local cache `resolveMediaReference`
        // reads from, so the preview resolves those references (instead of
        // falling back to the raw `media:<id>` string) even in a fresh
        // browser session that never opened the Media Picker.
        hydrateMediaCache().catch(() => null),
      ])
        .then(([items]) => {
          if (cancelled) return;
          setSaved(items);
          setValues(buildInitialValues(items));
          setLoadFailed(false);
        })
        .catch(() => {
          if (!cancelled) {
            setLoadFailed(true);
            setError("Could not load the Home page content. Please refresh.");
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

  /** Per-section progress: overrides made and whether a required field is blank. */
  const sectionStatus = (sectionKey: string) => {
    const section = HOME_SECTIONS.find((item) => item.key === sectionKey);
    const sectionValues = values[sectionKey] ?? {};
    let edited = 0;
    let missingRequired = false;

    for (const field of section?.fields ?? []) {
      const hasValue = (sectionValues[field.key] ?? "").trim();
      if (hasValue) edited += 1;
      if (
        field.required &&
        !hasValue &&
        !defaultFor(sectionKey, field.key).trim()
      ) {
        missingRequired = true;
      }
    }

    return { edited, total: section?.fields.length ?? 0, missingRequired };
  };

  const missingRequired = HOME_SECTIONS.some(
    (section) => sectionStatus(section.key).missingRequired,
  );

  /**
   * The Home page shares one publish status across every section. `handleSave`
   * keeps sections it isn't otherwise touching in sync with a status-only
   * update, so this can read it off whichever section happens to be first.
   */
  const currentStatus: ContentStatus =
    saved.find((item) => item.page === "home" && item.type === "page")
      ?.status ?? "draft";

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

  const handleMediaSelectMany = (items: MediaItem[]) => {
    if (imagePickerFor && items.length > 0) {
      const { sectionKey, fieldKey } = imagePickerFor;
      const current = parseGallery(values[sectionKey]?.[fieldKey]);
      const added = items.map((item) => createContentMediaReference(item.id));
      setField(sectionKey, fieldKey, serializeGallery([...current, ...added]));
    }
    setImagePickerFor(null);
  };

  const handleProductsSelect = (products: CmsProduct[]) => {
    if (productPickerFor) {
      setField(
        productPickerFor.sectionKey,
        productPickerFor.fieldKey,
        serializeGallery(products.map((product) => product.id)),
      );
    }
    setProductPickerFor(null);
  };

  const handleFaqsSelect = (faqs: CmsFaq[]) => {
    if (faqPickerFor) {
      setField(
        faqPickerFor.sectionKey,
        faqPickerFor.fieldKey,
        serializeGallery(faqs.map((faq) => faq.id)),
      );
    }
    setFaqPickerFor(null);
  };

  const updateGallery = (
    sectionKey: string,
    fieldKey: string,
    updater: (refs: string[]) => string[],
  ) => {
    const current = parseGallery(values[sectionKey]?.[fieldKey]);
    setField(sectionKey, fieldKey, serializeGallery(updater(current)));
  };

  /**
   * Drop any `image`/`gallery` field reference that no longer resolves to a
   * media item — e.g. another admin deleted that image in a different session
   * while this editor stayed open. Call this against a freshly-hydrated media
   * cache right before save, otherwise a stale reference an admin never
   * touched this visit gets written straight back, undoing the strip the
   * media-delete flow already did on the backend.
   */
  function sanitizeMediaFields(
    sectionKey: string,
    fields: Record<string, string>,
  ): Record<string, string> {
    const section = HOME_SECTIONS.find((item) => item.key === sectionKey);
    const sanitized = { ...fields };

    for (const field of section?.fields ?? []) {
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

  const handleSave = async (status: ContentStatus) => {
    if (isSavingRef.current) return;

    if (loadFailed) {
      setError(
        "The Home page content could not be loaded, so it cannot be saved yet. Refresh the page and try again.",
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
      // Re-sync with the backend media list right before persisting — the
      // cache populated on mount can be stale by the time the admin saves
      // (another admin deleted an image while this tab stayed open), and
      // sanitizing image/gallery fields against that stale cache would let a
      // dangling reference get written straight back below.
      await hydrateMediaCache().catch(() => null);

      // Only sections the editor actually touched this visit are sent as
      // full create/update records. Sending every section unconditionally
      // would overwrite a section nobody just edited with this editor's
      // stale initial snapshot — e.g. two admins loading the page, one
      // saving a Hero edit and the other then saving an FAQ edit would let
      // the second save silently wipe out the first's change.
      const dirtySectionKeys = HOME_SECTIONS.map(
        (section) => section.key,
      ).filter((key) => dirtySections.has(key));

      const items: CmsContent[] = dirtySectionKeys.map((sectionKey) => {
        // Store only the editor's explicit overrides, dropping any
        // image/gallery reference that no longer resolves.
        const fields = Object.fromEntries(
          Object.entries(
            sanitizeMediaFields(sectionKey, values[sectionKey] ?? {}),
          ).filter(([, value]) => value.trim()),
        );
        const existing = saved.find(
          (item) =>
            item.page === "home" &&
            item.type === "page" &&
            item.sectionKey === sectionKey,
        );
        // Card thumbnail / list snippet should reflect what visitors see, so
        // derive the summary from defaults + overrides.
        const merged = { ...FIELD_DEFAULTS[sectionKey], ...fields };
        const summary = derivePageContentSummary("home", sectionKey, merged);

        return {
          id: existing?.id ?? "",
          type: "page",
          page: "home",
          sectionKey,
          section:
            getSectionSchema("home", sectionKey)?.label ??
            HOME_SECTIONS.find((section) => section.key === sectionKey)!.label,
          title: derivePageContentTitle("home", sectionKey),
          heading: summary.heading,
          body: summary.body,
          image: summary.image,
          imageUrl: summary.image,
          fields,
          status,
          updatedAt: new Date().toISOString(),
          // Placeholder: `savePageSections` sends the version from the
          // section's last-loaded record, since form state never carries one.
          version: existing?.version ?? 0,
        };
      });

      // Sections nobody edited this visit still need to follow the
      // publish/unpublish action, but only their status — never a full
      // overwrite of their content.
      const untouchedNeedingStatus = saved.filter(
        (item) =>
          item.page === "home" &&
          item.type === "page" &&
          !!item.sectionKey &&
          !dirtySectionKeys.includes(item.sectionKey) &&
          item.status !== status,
      );

      // One all-or-nothing save: every section's edit and status flip is
      // applied in a single backend transaction, so the Home page can never
      // be left with some sections published and others not.
      const result = await savePageSections(
        items,
        saved,
        untouchedNeedingStatus,
        status,
      );
      setSaved(result.contents);

      if (!result.ok) {
        // A conflict is not a retryable failure here: `result.contents` has
        // just brought this editor up to the newer versions, so a second
        // click would pass the backend's version check with field values
        // that predate the other admin's edit and wipe it out. Lock saving
        // until a reload rebuilds the form from those newer records.
        if (result.conflict) setConflicted(true);

        // Surface the backend's own reason rather than a generic retry
        // prompt — mirrors `ContentForm`. It matters most for the reference
        // checks (`assertReferencesExist`), which name the exact image,
        // product or FAQ that has gone: "Referenced media 'x' no longer
        // exists. Refresh and pick another image." tells the admin what to
        // do, where "please try again" would just loop them through the same
        // failure.
        setError(
          result.conflict
            ? "One or more sections were changed by someone else since this page was loaded. Reload the page to see the latest version, then reapply your changes."
            : (result.error ??
                "Could not save the Home page. Please try again."),
        );
        return;
      }

      // Best-effort, as in `ContentForm`: this only refreshes the
      // browser-local media usage cache, not the saved sections. The backend
      // save above already succeeded, so a storage failure here must not
      // strand the editor on a page that has in fact been saved.
      await Promise.all(
        result.written.map((item) =>
          syncContentMediaUsage(item.id, item.title, item.image).catch(
            () => false,
          ),
        ),
      );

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
    HOME_SECTIONS.find((section) => section.key === activeSection) ??
    HOME_SECTIONS[0];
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
            Edit Home page
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Pick a section, then update its words and images — the panel on the
            right previews the whole Home page as you type.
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
            Home
          </p>
        </div>

        <div>
          <label
            htmlFor="home-section"
            className="mb-2 block text-sm font-medium text-slate-900 dark:text-slate-100"
          >
            Section
          </label>
          <select
            id="home-section"
            value={activeSchema.key}
            onChange={(event) => setActiveSection(event.target.value)}
            className={FIELD_CLASS}
          >
            {HOME_SECTIONS.map((section) => {
              const { missingRequired: missing } = sectionStatus(section.key);
              return (
                <option key={section.key} value={section.key}>
                  {section.label}
                  {missing ? " — needs text" : ""}
                </option>
              );
            })}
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
            const fieldId = `home-${activeSchema.key}-${field.key}`;
            const fieldValue = activeValues[field.key] ?? "";
            const fallback = defaultFor(activeSchema.key, field.key);
            const usingDefault = !fieldValue.trim() && Boolean(fallback);
            const overridden =
              Boolean(fieldValue.trim()) &&
              Boolean(fallback) &&
              fieldValue.trim() !== fallback;

            if (field.type === "gallery" || field.type === "image") {
              return (
                <GalleryField
                  key={field.key}
                  label={field.label}
                  help={
                    field.help ??
                    (field.type === "image"
                      ? "Add one or more images from the shared Media Library."
                      : undefined)
                  }
                  refs={parseGallery(fieldValue)}
                  onAdd={() =>
                    setImagePickerFor({
                      sectionKey: activeSchema.key,
                      fieldKey: field.key,
                      mode: "append",
                    })
                  }
                  onChange={(updater) =>
                    updateGallery(activeSchema.key, field.key, updater)
                  }
                />
              );
            }

            if (field.type === "products") {
              return (
                <ProductsField
                  key={field.key}
                  label={field.label}
                  help={field.help}
                  refs={parseGallery(fieldValue)}
                  onOpenPicker={() =>
                    setProductPickerFor({
                      sectionKey: activeSchema.key,
                      fieldKey: field.key,
                    })
                  }
                  onChange={(updater) =>
                    updateGallery(activeSchema.key, field.key, updater)
                  }
                />
              );
            }

            if (field.type === "faqs") {
              return (
                <FaqsField
                  key={field.key}
                  label={field.label}
                  help={field.help}
                  refs={parseGallery(fieldValue)}
                  onOpenPicker={() =>
                    setFaqPickerFor({
                      sectionKey: activeSchema.key,
                      fieldKey: field.key,
                    })
                  }
                  onChange={(updater) =>
                    updateGallery(activeSchema.key, field.key, updater)
                  }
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
                    rows={5}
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
                    ? "Unsaved changes"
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
            <button
              type="button"
              onClick={() => handleSave("draft")}
              disabled={isSaving || loadFailed || conflicted}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {isSaving ? "Saving…" : "Save draft"}
            </button>
            <button
              type="button"
              onClick={() =>
                handleSave(
                  currentStatus === "published" ? "unpublished" : "published",
                )
              }
              disabled={isSaving || loadFailed || conflicted}
              className="rounded-lg bg-cyan-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-700 disabled:cursor-not-allowed disabled:bg-cyan-300 dark:disabled:bg-cyan-900/50"
            >
              {isSaving
                ? "Saving…"
                : currentStatus === "published"
                  ? "Save and unpublish"
                  : "Save and publish"}
            </button>
          </div>
        </div>
      </div>

      <HomePagePreview sections={values} />

      <MediaPicker
        open={imagePickerFor !== null}
        multiple={imagePickerFor?.mode === "append"}
        selectedId={
          imagePickerFor?.mode === "replace"
            ? (getMediaIdFromReference(
                values[imagePickerFor.sectionKey]?.[imagePickerFor.fieldKey] ??
                  "",
              ) ?? undefined)
            : undefined
        }
        onClose={() => setImagePickerFor(null)}
        onSelect={handleMediaSelect}
        onSelectMany={handleMediaSelectMany}
      />

      <ProductPicker
        open={productPickerFor !== null}
        selectedIds={parseGallery(
          productPickerFor
            ? values[productPickerFor.sectionKey]?.[productPickerFor.fieldKey]
            : undefined,
        )}
        onClose={() => setProductPickerFor(null)}
        onSelectMany={handleProductsSelect}
      />

      <FaqPicker
        open={faqPickerFor !== null}
        selectedIds={parseGallery(
          faqPickerFor
            ? values[faqPickerFor.sectionKey]?.[faqPickerFor.fieldKey]
            : undefined,
        )}
        onClose={() => setFaqPickerFor(null)}
        onSelectMany={handleFaqsSelect}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ fields */

function GalleryField({
  label,
  help,
  refs,
  onAdd,
  onChange,
}: {
  label: string;
  help?: string;
  refs: string[];
  onAdd: () => void;
  onChange: (updater: (refs: string[]) => string[]) => void;
}) {
  const move = (index: number, delta: number) =>
    onChange((list) => {
      const target = index + delta;
      if (target < 0 || target >= list.length) return list;
      const next = [...list];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  return (
    <div>
      <span className="mb-2 flex flex-wrap items-center gap-2 text-sm font-medium text-slate-900 dark:text-slate-100">
        {label}
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
          {refs.length} {refs.length === 1 ? "image" : "images"}
        </span>
      </span>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {refs.map((ref, index) => {
          const url = resolveMediaReference(ref) ?? ref;
          return (
            <div
              key={`${ref}-${index}`}
              className="group relative aspect-video overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-950"
            >
              {url && (
                <Image
                  src={url}
                  alt={`Slide ${index + 1}`}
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
                  aria-label={`Move slide ${index + 1} earlier`}
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                  className="rounded-md bg-white/90 p-1 text-slate-900 disabled:opacity-40"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={`Move slide ${index + 1} later`}
                  disabled={index === refs.length - 1}
                  onClick={() => move(index, 1)}
                  className="rounded-md bg-white/90 p-1 text-slate-900 disabled:opacity-40"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={`Remove slide ${index + 1}`}
                  onClick={() =>
                    onChange((list) => list.filter((_, i) => i !== index))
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
          onClick={onAdd}
          className="flex aspect-video flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-slate-300 text-xs font-medium text-cyan-700 transition hover:border-cyan-400 hover:bg-cyan-50 dark:border-slate-700 dark:text-cyan-300 dark:hover:border-cyan-500 dark:hover:bg-cyan-950/25"
        >
          <ImagePlus className="h-4 w-4" />
          Add images
        </button>
      </div>

      {help && (
        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
          {help}
        </p>
      )}
    </div>
  );
}
