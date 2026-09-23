"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";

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
import {
  planLegacyContactMigration,
  preserveUnknownFields,
} from "./schema/contactLegacyFields";
import { getContentItems, savePageSections } from "./data/contentStore";
import ContactPagePreview from "./preview/ContactPagePreview";
import CardsField from "./components/CardsField";
import { CONTACT_SECTION_FIELD_DEFAULTS } from "./preview/contactPreviewData";

type SectionValues = Record<string, Record<string, string>>;

const CONTACT_SECTIONS = getPageSections("contact");

const FIELD_DEFAULTS = CONTACT_SECTION_FIELD_DEFAULTS as Record<
  string,
  Record<string, string>
>;

/** Shared control styling — matches the Home / generic content form. */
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
 * A section saved before this schema existed is the exception: it carries its
 * authored copy on the top-level `heading`/`body` slots and has no `fields` at
 * all — the seeded "Contact details" record is exactly that. Left as-is it
 * would open with blank inputs, and the first edit would save the section back
 * from defaults plus that edit, silently replacing the copy that is live today.
 * `hydrateLegacySummaryFields` maps those slots back into the fields they are
 * derived from (heading → `title`, body → `body`), so the form opens showing
 * that copy and a save rewrites only what was actually changed.
 *
 * A record written under the *retired Contact schema* is the other exception:
 * it keeps the contact information itself on `details` as
 * `address`/`phone`/`email`/`hours`, none of which the current `details`
 * section defines. `planLegacyContactMigration` lifts those values onto the
 * `info` fields that render them today, so the editor opens on the admin's own
 * contact details instead of the site defaults.
 */
function buildInitialValues(
  saved: CmsContent[],
  recovered: Record<string, string> = {},
): SectionValues {
  const values: SectionValues = {};

  for (const section of CONTACT_SECTIONS) {
    const stored = saved.find(
      (item) =>
        item.page === "contact" &&
        item.type === "page" &&
        item.sectionKey === section.key,
    );
    const storedFields = stored?.fields ?? {};
    const legacyFields = stored
      ? hydrateLegacySummaryFields(
          "contact",
          section.key,
          stored,
          FIELD_DEFAULTS[section.key],
        )
      : {};

    const recoveredFields = section.key === "info" ? recovered : {};

    const sectionValues: Record<string, string> = {};
    for (const field of section.fields) {
      sectionValues[field.key] =
        storedFields[field.key] ||
        legacyFields[field.key] ||
        recoveredFields[field.key] ||
        "";
    }
    values[section.key] = sectionValues;
  }

  return values;
}

/** The version each Contact section stands at in `items`, keyed by section. */
function buildSectionVersions(items: CmsContent[]): Record<string, number> {
  const versions: Record<string, number> = {};

  for (const item of items) {
    if (item.page === "contact" && item.type === "page" && item.sectionKey) {
      versions[item.sectionKey] = item.version;
    }
  }

  return versions;
}

/**
 * Whole-page editor for the public Contact page, wired to the backend through
 * `contentStore` (`/cms/contents`) exactly as the Home editor is: every section
 * loads from the API on mount and saves back in one transactional batch, so a
 * change reaches every admin and the public site rather than one browser.
 */
export default function ContactPageForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [saved, setSaved] = useState<CmsContent[]>([]);
  /**
   * The version each section stood at when `values` was last built from the
   * backend — on load, and after a save that landed. A save submits *these*
   * versions, never the ones on `saved`.
   *
   * `savePageSections` re-reads the backend on failure too, so `saved` comes
   * back holding whatever is current — including an edit another admin landed
   * while this request was failing. Submitting those adopted versions on the
   * next click would pass the backend's concurrency check with fields that
   * predate their edit and overwrite it; submitting the loaded versions makes
   * the backend reject the retry as the conflict it is. A section with no
   * entry here is one this editor never loaded — a row its own save created
   * but could not see the response for — so the resynced version is used and
   * the only content at stake is this editor's own.
   */
  const [baseVersions, setBaseVersions] = useState<Record<string, number>>({});
  const [values, setValues] = useState<SectionValues>(() =>
    buildInitialValues([]),
  );
  const [isHydrated, setIsHydrated] = useState(false);
  const [activeSection, setActiveSection] = useState<string>(() => {
    // A `?section=` this page's schema doesn't define (e.g. a card for a
    // retired section) falls back to the first section rather than rendering
    // an editor with no fields.
    const requested = searchParams.get("section");
    const match = CONTACT_SECTIONS.find((section) => section.key === requested);
    return match?.key ?? CONTACT_SECTIONS[0]?.key ?? "hero";
  });
  const [error, setError] = useState<string | null>(null);
  /**
   * What `planLegacyContactMigration` recovered from a record written under the
   * retired Contact schema. Shown as a banner because the admin has to know
   * that the contact details now sitting in the Info Cards section were moved
   * there rather than typed — and, for a value with nowhere to go, that it is
   * still on the record but no longer on the page.
   */
  const [migrationNotice, setMigrationNotice] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  /**
   * The initial load failed, so this editor does not know which sections
   * already exist, nor the version each was last saved at. Saving anyway would
   * recreate existing sections as duplicates — fail closed and make the admin
   * reload instead.
   */
  const [loadFailed, setLoadFailed] = useState(false);
  /**
   * A save was rejected because another admin had changed one of these
   * sections since this page loaded. `values` still holds this editor's fields
   * from before that change, and only a reload rebuilds them from the current
   * records — so every retry can do is fail the same way (`baseVersions` keeps
   * submitting the loaded versions, which the backend has already rejected).
   * Rather than let the admin click into that repeatedly, fail closed: saving
   * stays blocked until the page is reloaded. The editor's text stays on
   * screen meanwhile, so it can be copied out before reloading.
   */
  const [conflicted, setConflicted] = useState(false);
  /** Section keys with unsaved edits — only these are sent as full records on save. */
  const [dirtySections, setDirtySections] = useState<Set<string>>(new Set());
  const isSavingRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const hydrate = window.setTimeout(() => {
      getContentItems()
        .then((items) => {
          if (cancelled) return;
          const migration = planLegacyContactMigration(items);
          setSaved(items);
          setBaseVersions(buildSectionVersions(items));
          setValues(buildInitialValues(items, migration.infoValues));
          setLoadFailed(false);

          if (migration.moved.length || migration.stranded.length) {
            // The recovered values only live in form state until something
            // writes them, so `info` starts dirty: whichever save the admin
            // makes next persists them onto the section that renders them,
            // rather than leaving them one `details` save away from being
            // rebuilt out of existence.
            if (migration.moved.length) {
              setDirtySections((current) => new Set(current).add("info"));
            }
            setMigrationNotice(
              [
                migration.moved.length
                  ? `Moved ${migration.moved.join(", ")} from the old “Contact Details” section into Contact Info Cards — check the values, then save to keep them.`
                  : "",
                migration.stranded.length
                  ? `${migration.stranded.join(", ")} came from the old “Contact Details” section and the Contact page no longer shows it, so there is nothing to edit here. It is kept on the record, not deleted.`
                  : "",
              ]
                .filter(Boolean)
                .join(" "),
            );
          }
        })
        .catch(() => {
          if (!cancelled) {
            setLoadFailed(true);
            setError(
              "Could not load the Contact page content. Please refresh.",
            );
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
    const section = CONTACT_SECTIONS.find((item) => item.key === sectionKey);
    const sectionValues = values[sectionKey] ?? {};

    return (section?.fields ?? []).some(
      (field) =>
        field.required &&
        !(sectionValues[field.key] ?? "").trim() &&
        !defaultFor(sectionKey, field.key).trim(),
    );
  };

  const missingRequired = CONTACT_SECTIONS.some((section) =>
    sectionMissingRequired(section.key),
  );

  /**
   * The Contact page shares one publish status across every section.
   * `handleSave` keeps sections it isn't otherwise touching in sync with a
   * status-only update, so this can read it off whichever section is first.
   */
  const currentStatus: ContentStatus =
    saved.find((item) => item.page === "contact" && item.type === "page")
      ?.status ?? "draft";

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
        "The Contact page content could not be loaded, so it cannot be saved yet. Refresh the page and try again.",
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
      // Only sections the editor actually touched this visit are sent as full
      // create/update records. Sending every section unconditionally would
      // overwrite a section nobody just edited with this editor's stale
      // initial snapshot — e.g. two admins loading the page, one saving a hero
      // edit and the other then saving an info-card edit would let the second
      // save wipe out the first's change.
      const dirtySectionKeys = CONTACT_SECTIONS.map(
        (section) => section.key,
      ).filter((key) => dirtySections.has(key));

      // Every record this save reasons about carries the version its section
      // was loaded at, not the one `saved` currently holds — see `baseVersions`.
      const baseline = saved.map((item) =>
        item.page === "contact" &&
        item.type === "page" &&
        item.sectionKey &&
        baseVersions[item.sectionKey] !== undefined
          ? { ...item, version: baseVersions[item.sectionKey] }
          : item,
      );

      const items: CmsContent[] = dirtySectionKeys.map((sectionKey) => {
        const existing = baseline.find(
          (item) =>
            item.page === "contact" &&
            item.type === "page" &&
            item.sectionKey === sectionKey,
        );
        // Store only the editor's explicit overrides — plus whatever a retired
        // schema left on the record. Rebuilding `fields` from the rendered
        // inputs alone would delete every key this editor has no input for,
        // so a legacy Contact record would lose its `email` the moment someone
        // saved an unrelated heading.
        const fields = {
          ...preserveUnknownFields(
            existing?.fields,
            (getSectionSchema("contact", sectionKey)?.fields ?? []).map(
              (field) => field.key,
            ),
          ),
          ...Object.fromEntries(
            Object.entries(values[sectionKey] ?? {}).filter(([, value]) =>
              value.trim(),
            ),
          ),
        };
        // The list card snippet — and, for `details`, the heading and intro the
        // public page reads — should reflect what visitors see, so derive the
        // summary from defaults + overrides.
        const merged = { ...FIELD_DEFAULTS[sectionKey], ...fields };
        const summary = derivePageContentSummary("contact", sectionKey, merged);

        return {
          id: existing?.id ?? "",
          type: "page",
          page: "contact",
          sectionKey,
          section:
            getSectionSchema("contact", sectionKey)?.label ??
            CONTACT_SECTIONS.find((section) => section.key === sectionKey)!
              .label,
          title: derivePageContentTitle("contact", sectionKey),
          heading: summary.heading,
          body: summary.body,
          image: summary.image,
          imageUrl: summary.image,
          fields,
          status,
          updatedAt: new Date().toISOString(),
          // Placeholder: `savePageSections` sends the version off the matching
          // `baseline` record, since form state never carries one.
          version: existing?.version ?? 0,
        };
      });

      // Sections nobody edited this visit still need to follow the
      // publish/unpublish action, but only their status — never a full
      // overwrite of their content.
      const untouchedNeedingStatus = baseline.filter(
        (item) =>
          item.page === "contact" &&
          item.type === "page" &&
          !!item.sectionKey &&
          !dirtySectionKeys.includes(item.sectionKey) &&
          item.status !== status,
      );

      // One all-or-nothing save: every section's edit and status flip is
      // applied in a single backend transaction, so the Contact page can never
      // be left with some sections published and others not.
      const result = await savePageSections(
        items,
        baseline,
        untouchedNeedingStatus,
        status,
      );
      setSaved(result.contents);

      if (!result.ok) {
        // `baseVersions` is deliberately left alone: `result.contents` may
        // carry versions newer than the ones this editor loaded, and a retry
        // must keep submitting the loaded ones so the backend rejects it
        // rather than accepting stale fields over another admin's edit.
        //
        // A conflict on top of that is not retryable at all — the other
        // admin's edit is already on the record, so every retry would fail the
        // same way. Lock saving until a reload rebuilds the form from those
        // newer records.
        if (result.conflict) setConflicted(true);

        setError(
          result.conflict
            ? "One or more sections were changed by someone else since this page was loaded. Reload the page to see the latest version, then reapply your changes."
            : (result.error ??
                "Could not save the Contact page. Please try again."),
        );
        return;
      }

      // The save landed, so `values` and the backend now agree: the versions
      // it just moved to are the ones a further save must build on.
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
    CONTACT_SECTIONS.find((section) => section.key === activeSection) ??
    CONTACT_SECTIONS[0];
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
            Edit Contact page
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Pick a section, then update its words — the panel on the right
            previews the whole Contact page as you type.
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-300">
            {error}
          </div>
        )}

        {migrationNotice && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-200">
            {migrationNotice}
          </div>
        )}

        <div>
          <span className="mb-2 block text-sm font-medium text-slate-900 dark:text-slate-100">
            Page
          </span>
          <p className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
            Contact
          </p>
        </div>

        <div>
          <label
            htmlFor="contact-section"
            className="mb-2 block text-sm font-medium text-slate-900 dark:text-slate-100"
          >
            Section
          </label>
          <select
            id="contact-section"
            value={activeSchema.key}
            onChange={(event) => setActiveSection(event.target.value)}
            className={FIELD_CLASS}
          >
            {CONTACT_SECTIONS.map((section) => (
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
            const fieldId = `contact-${activeSchema.key}-${field.key}`;
            const fieldValue = activeValues[field.key] ?? "";
            const fallback = defaultFor(activeSchema.key, field.key);
            const usingDefault = !fieldValue.trim() && Boolean(fallback);
            const overridden =
              Boolean(fieldValue.trim()) &&
              Boolean(fallback) &&
              fieldValue.trim() !== fallback;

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

      <ContactPagePreview sections={values} />
    </div>
  );
}
