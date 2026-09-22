import {
  createContentApi,
  createFaqApi,
  listFaqsApi,
  listProductsApi,
} from "@/services/cms.service";
import {
  getMediaIdFromReference,
  hydrateMediaCache,
} from "../media/data/mediaStore";
import {
  getPageSections,
  getSectionSchema,
  parseGallery,
  serializeGallery,
} from "../content/schema/pageContentSchema";
import { mockContents } from "../content/data/mockContents";
import type { CmsContent, PublishPage } from "../content/types/content.type";
import {
  FAQ_TYPES,
  resolveFaqType,
  type CmsFaq,
  type FaqType,
} from "../faqs/types/faq.types";

/**
 * Upgrade path for CMS data stranded in a browser.
 *
 * The released build kept Website Content and FAQs in this browser's
 * localStorage (`smartbin-cms-content` / `smartbin-cms-faqs`);
 * `content/data/contentStore.ts` and `faqs/data/faqStore.ts` now read the
 * backend instead. An admin who had saved content before that switch would
 * otherwise open the screen to an empty list, with their work still sitting in
 * localStorage but no longer reachable from anywhere in the app.
 *
 * Two deliberate choices about how that data comes across:
 *
 * - **Nothing is imported without the admin asking.** Detection is a local
 *   read; the write only happens when they press the button in
 *   `LegacyCmsDataBanner`. Silently POSTing a browser's leftovers into the
 *   shared database on page load is the kind of side effect nobody can undo
 *   afterwards, and only the admin knows whether the blob in *this* browser is
 *   the version worth keeping.
 * - **Nothing here ever deletes the legacy blob.** The migration marker
 *   records that the import happened; the original records stay in
 *   localStorage, and `downloadLegacyBackup` hands them over as a file. If an
 *   import turns out to have gone wrong, the source is still there.
 *
 * Every step is idempotent: re-running imports only what the backend is still
 * missing (matched on page + section for content, on the question text for
 * FAQs), so a half-finished import — a dropped connection partway through,
 * say — is resumed rather than duplicated by pressing the button again.
 */

const LEGACY_KEYS = {
  content: "smartbin-cms-content",
  faqs: "smartbin-cms-faqs",
} as const;

export type LegacyStoreKind = keyof typeof LEGACY_KEYS;

/** Records the outcome so the banner stays gone once it has been dealt with. */
interface MigrationMarker {
  state: "imported" | "dismissed";
  at: string;
  imported?: number;
}

function markerKey(kind: LegacyStoreKind): string {
  return `${LEGACY_KEYS[kind]}-migration`;
}

function readMarker(kind: LegacyStoreKind): MigrationMarker | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(markerKey(kind));
    if (!raw) return null;

    const parsed: unknown = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === "object" &&
      ((parsed as MigrationMarker).state === "imported" ||
        (parsed as MigrationMarker).state === "dismissed")
    ) {
      return parsed as MigrationMarker;
    }
  } catch {
    /* Unreadable marker: treat it as absent and offer the import again. */
  }

  return null;
}

function writeMarker(kind: LegacyStoreKind, marker: MigrationMarker): void {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(markerKey(kind), JSON.stringify(marker));
  } catch {
    /*
     * A full or blocked storage quota must not fail the migration: the records
     * are already on the backend, and the only cost of a missing marker is
     * that the banner reappears — at which point the dedupe below finds
     * nothing left to import and it disappears on its own.
     */
  }
}

/** Whether this browser's legacy data has already been imported or dismissed. */
export function isMigrationHandled(kind: LegacyStoreKind): boolean {
  return readMarker(kind) !== null;
}

/**
 * The raw legacy array, from either shape the released build wrote: the
 * `{ version, items }` record it settled on, or the bare array the build
 * before it stored under the same key.
 */
function readLegacyItems<T>(kind: LegacyStoreKind): T[] {
  if (typeof window === "undefined") return [];

  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(LEGACY_KEYS[kind]);
  } catch {
    return [];
  }
  if (!raw) return [];

  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed as T[];
    if (
      parsed &&
      typeof parsed === "object" &&
      Array.isArray((parsed as { items?: unknown }).items)
    ) {
      return (parsed as { items: T[] }).items;
    }
  } catch {
    /* Malformed blob: nothing safe to import, but it is still left in place. */
  }

  return [];
}

/** Whether this browser holds a legacy blob at all, regardless of contents. */
export function hasLegacyData(kind: LegacyStoreKind): boolean {
  return readLegacyItems<unknown>(kind).length > 0;
}

/** The legacy blob verbatim, as pretty-printed JSON, for the backup download. */
export function serializeLegacyBackup(kind: LegacyStoreKind): string {
  return JSON.stringify(
    {
      key: LEGACY_KEYS[kind],
      exportedAt: new Date().toISOString(),
      items: readLegacyItems<unknown>(kind),
    },
    null,
    2,
  );
}

/* -------------------------------------------------------------------------
 * Content
 * ---------------------------------------------------------------------- */

/** The page + section a content record belongs to, as a dedupe key. */
function sectionIdentity(page: string, sectionKey: string): string {
  return `${page}::${sectionKey}`;
}

/**
 * The machine section key for a legacy record. Older records stored only the
 * human `section` label ("Hero / Banner"), so fall back to matching that
 * against the page schema — the backend keys its rows by the machine key, and
 * a record that reaches it with an empty `section` is unreachable from the
 * editor afterwards.
 */
function resolveSectionKey(item: CmsContent): string | null {
  if (item.sectionKey) return item.sectionKey;

  const label = (item.section ?? "").trim().toLowerCase();
  if (!label) return null;

  const match = getPageSections(item.page).find(
    (section) => section.label.toLowerCase() === label,
  );
  return match?.key ?? null;
}

const PUBLISH_PAGES: PublishPage[] = ["home", "about", "contact", "products"];

function isImportableContent(item: CmsContent): boolean {
  return (
    Boolean(item) &&
    typeof item.title === "string" &&
    PUBLISH_PAGES.includes(item.page) &&
    resolveSectionKey(item) !== null
  );
}

/** The parts of a content record an admin actually authors. */
function contentFingerprint(item: Partial<CmsContent>): string {
  return JSON.stringify({
    title: item.title ?? "",
    heading: item.heading ?? "",
    body: item.body ?? "",
    image: item.image || item.imageUrl || "",
    fields: item.fields ?? {},
  });
}

/**
 * Whether a legacy record still holds exactly the defaults the released build
 * seeded localStorage with. Those carry no admin authoring — the released
 * build wrote the whole seeded array back on every save, so untouched sections
 * are in the blob too — and pushing them into the shared database would put
 * placeholder copy on the public site under the guise of preserving work.
 */
function isUntouchedDefault(item: CmsContent): boolean {
  const sectionKey = resolveSectionKey(item);
  const seeded = mockContents.find(
    (mock) => mock.page === item.page && resolveSectionKey(mock) === sectionKey,
  );
  return seeded
    ? contentFingerprint(seeded) === contentFingerprint(item)
    : false;
}

/* -------------------------------------------------------------------------
 * FAQs
 * ---------------------------------------------------------------------- */

/**
 * A legacy FAQ as the released build actually wrote it: that build classified
 * FAQs with `category` (General / SmartBin Usage / Collection / Billing /
 * Troubleshooting), which `type` has since replaced. A blob sitting in a
 * browser still carries the old field — nothing rewrites localStorage — so the
 * import has to read both shapes rather than assume the current one.
 */
type LegacyFaqRecord = CmsFaq & { category?: string };

/**
 * Classification to import this legacy FAQ under, preferring a `type` the
 * current build wrote and falling back to the retired `category` via the shared
 * `LEGACY_FAQ_CATEGORY_TO_TYPE` table. Anything unrecognised lands as `general`
 * rather than blocking the import: the question and answer are the part worth
 * rescuing, and the admin can retype it from the screen afterwards.
 */
function legacyFaqType(item: LegacyFaqRecord): FaqType {
  if ((FAQ_TYPES as readonly string[]).includes(item.type)) return item.type;
  return resolveFaqType(item.category);
}

/** FAQs are matched on their question text — legacy ids mean nothing to the backend. */
function faqIdentity(question: string): string {
  return question.trim().replace(/\s+/g, " ").toLowerCase();
}

function isImportableFaq(item: LegacyFaqRecord): boolean {
  return Boolean(
    item &&
    typeof item.question === "string" &&
    item.question.trim() &&
    typeof item.answer === "string" &&
    item.answer.trim(),
  );
}

/* -------------------------------------------------------------------------
 * Detection
 * ---------------------------------------------------------------------- */

export interface PendingLegacyData<T> {
  /** Records with no backend counterpart yet — what an import would create. */
  items: T[];
  /**
   * Records this migration cannot import (an unrecognised page, or a section
   * label matching nothing in the current schema). They stay in localStorage
   * and the backup download still carries them, which is why the banner names
   * the count instead of quietly discarding them.
   */
  blocked: number;
}

function nothingPending<T>(): PendingLegacyData<T> {
  return { items: [], blocked: 0 };
}

/** Legacy content this browser holds that the backend does not have. */
export function findPendingLegacyContent(
  backend: CmsContent[],
): PendingLegacyData<CmsContent> {
  if (isMigrationHandled("content")) return nothingPending();

  const legacy = readLegacyItems<CmsContent>("content").filter(
    (item) => item && typeof item === "object" && !isUntouchedDefault(item),
  );
  const known = new Set(
    backend.map((item) => sectionIdentity(item.page, item.sectionKey ?? "")),
  );

  const items: CmsContent[] = [];
  let blocked = 0;

  for (const item of legacy) {
    const sectionKey = isImportableContent(item)
      ? resolveSectionKey(item)
      : null;

    if (!sectionKey) {
      blocked += 1;
      continue;
    }

    const identity = sectionIdentity(item.page, sectionKey);
    // Also dedupe within the blob itself: the released build's array could
    // hold two records for one section after a page rename.
    if (known.has(identity)) continue;

    known.add(identity);
    items.push(item);
  }

  return { items, blocked };
}

/** Legacy FAQs this browser holds that the backend does not have. */
export function findPendingLegacyFaqs(
  backend: CmsFaq[],
): PendingLegacyData<LegacyFaqRecord> {
  if (isMigrationHandled("faqs")) return nothingPending();

  const legacy = readLegacyItems<LegacyFaqRecord>("faqs");
  const known = new Set(backend.map((faq) => faqIdentity(faq.question)));

  const items: LegacyFaqRecord[] = [];
  let blocked = 0;

  for (const item of legacy) {
    if (!isImportableFaq(item)) {
      blocked += 1;
      continue;
    }

    const identity = faqIdentity(item.question);
    if (known.has(identity)) continue;

    known.add(identity);
    items.push(item);
  }

  return { items, blocked };
}

/* -------------------------------------------------------------------------
 * Import
 * ---------------------------------------------------------------------- */

/**
 * Which references the backend currently recognises. A `null` set means the
 * lookup failed, and references of that kind are left exactly as they are
 * rather than stripped on the strength of a failed GET.
 */
interface ReferenceIndex {
  mediaIds: Set<string> | null;
  mediaUrls: Set<string> | null;
  recordIds: Set<string> | null;
}

async function buildReferenceIndex(): Promise<ReferenceIndex> {
  // `hydrateMediaCache` both fetches the library and mirrors it into the cache
  // `getMediaItems` reads, so a failure here genuinely means "we don't know"
  // rather than "the library is empty".
  const mediaItems = await hydrateMediaCache().catch(() => null);
  const [products, faqs] = await Promise.all([
    listProductsApi().catch(() => null),
    listFaqsApi().catch(() => null),
  ]);

  return {
    mediaIds: mediaItems ? new Set(mediaItems.map((item) => item.id)) : null,
    mediaUrls: mediaItems ? new Set(mediaItems.map((item) => item.url)) : null,
    recordIds:
      products && faqs
        ? new Set([
            ...products.map((product) => product.id),
            ...faqs.map((faq) => faq.id),
          ])
        : null,
  };
}

/** Whether a stored media reference still points at something in the library. */
function mediaReferenceResolves(
  reference: string,
  index: ReferenceIndex,
): boolean {
  if (!index.mediaIds || !index.mediaUrls) return true;

  const mediaId = getMediaIdFromReference(reference);
  return mediaId ? index.mediaIds.has(mediaId) : index.mediaUrls.has(reference);
}

/**
 * Drop every reference the backend would reject, keeping the authored text.
 *
 * Legacy media ids ("MEDIA-001") and product/FAQ ids belong to that browser's
 * own localStorage id space and match nothing in the database, so the backend
 * refuses the whole record (`CmsService.assertReferencesExist`). Failing the
 * import over a dead thumbnail would strand the paragraphs with it, so the
 * dead references are stripped and counted — the banner then tells the admin
 * how many sections need their images and picks set again.
 */
function sanitizeContent(
  item: CmsContent,
  index: ReferenceIndex,
): { content: CmsContent; strippedReferences: number } {
  let strippedReferences = 0;

  const image = item.image || item.imageUrl || "";
  const keepImage = !image || mediaReferenceResolves(image, index);
  if (image && !keepImage) strippedReferences += 1;

  const section = getSectionSchema(item.page, resolveSectionKey(item) ?? "");
  const fieldTypes = new Map(
    (section?.fields ?? []).map((field) => [field.key, field.type]),
  );

  const { recordIds } = index;

  const fields = Object.fromEntries(
    Object.entries(item.fields ?? {}).map(([key, value]) => {
      const type = fieldTypes.get(key);
      const references = parseGallery(value);

      const kept =
        type === "image" || type === "gallery"
          ? references.filter((reference) =>
              mediaReferenceResolves(reference, index),
            )
          : (type === "products" || type === "faqs") && recordIds
            ? references.filter((id) => recordIds.has(id))
            : null;

      if (!kept) return [key, value];

      strippedReferences += references.length - kept.length;
      return [key, serializeGallery(kept)];
    }),
  );

  return {
    content: {
      ...item,
      sectionKey: resolveSectionKey(item) ?? "",
      image: keepImage ? image : "",
      imageUrl: keepImage ? item.imageUrl || image : "",
      fields,
      /*
       * Imported as a draft, whatever the legacy record said. A "published"
       * flag in localStorage never put anything in front of a visitor — the
       * public site has always read the backend — so importing as published
       * would not restore a live page, it would create one the admin has not
       * looked at since the upgrade. They publish it from the editor once they
       * have checked it over.
       */
      status: "draft",
    },
    strippedReferences,
  };
}

export interface LegacyImportResult {
  imported: number;
  failed: number;
  /** Imported records that lost at least one dead media/product/FAQ reference. */
  sanitized: number;
  /** The backend's own messages for the records it refused, deduped. */
  errors: string[];
}

function recordError(errors: Set<string>, error: unknown): void {
  errors.add(
    error instanceof Error && error.message
      ? error.message
      : "The record could not be imported.",
  );
}

/**
 * Create each pending record on the backend, one at a time.
 *
 * Sequential rather than `Promise.all` on purpose: this runs against a
 * reference-locking backend, and a burst of creates that each touch the same
 * media key serialises there anyway. One at a time also keeps a partial
 * failure legible — everything before it landed, everything after is still in
 * localStorage, and pressing the button again resumes from exactly there.
 */
export async function importLegacyContent(
  backend: CmsContent[],
): Promise<LegacyImportResult> {
  const { items } = findPendingLegacyContent(backend);
  const index = await buildReferenceIndex();
  const errors = new Set<string>();
  let imported = 0;
  let sanitized = 0;

  for (const item of items) {
    const { content, strippedReferences } = sanitizeContent(item, index);

    try {
      await createContentApi(content);
      imported += 1;
      if (strippedReferences > 0) sanitized += 1;
    } catch (error) {
      recordError(errors, error);
    }
  }

  const failed = items.length - imported;
  if (failed === 0) {
    writeMarker("content", {
      state: "imported",
      at: new Date().toISOString(),
      imported,
    });
  }

  return { imported, failed, sanitized, errors: [...errors] };
}

/**
 * Import pending FAQs, appended after whatever the backend already holds.
 *
 * The legacy `order` values are a 1..n sequence over that browser's own list,
 * so reusing them would collide with the backend's existing rows. Keeping
 * their relative order and appending preserves the sequence the admin built
 * without disturbing FAQs already published from elsewhere; they can reorder
 * from the screen afterwards.
 */
export async function importLegacyFaqs(
  backend: CmsFaq[],
): Promise<LegacyImportResult> {
  const { items } = findPendingLegacyFaqs(backend);
  const errors = new Set<string>();
  let imported = 0;

  const startOrder = backend.reduce(
    (highest, faq) => Math.max(highest, faq.order || 0),
    0,
  );
  const ordered = [...items].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  for (const [offset, item] of ordered.entries()) {
    try {
      await createFaqApi({
        question: item.question.trim(),
        answer: item.answer.trim(),
        type: legacyFaqType(item),
        order: startOrder + offset + 1,
        // Draft for the same reason content is — see `sanitizeContent`.
        status: "draft",
      });
      imported += 1;
    } catch (error) {
      recordError(errors, error);
    }
  }

  const failed = ordered.length - imported;
  if (failed === 0) {
    writeMarker("faqs", {
      state: "imported",
      at: new Date().toISOString(),
      imported,
    });
  }

  return { imported, failed, sanitized: 0, errors: [...errors] };
}

/**
 * Stop offering the import in this browser without importing anything.
 *
 * The legacy blob is deliberately left where it is: "I don't need this here"
 * is a decision about the banner, not a request to destroy the only remaining
 * copy of that content.
 */
export function dismissMigration(kind: LegacyStoreKind): void {
  writeMarker(kind, { state: "dismissed", at: new Date().toISOString() });
}
