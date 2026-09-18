import type { CmsContent, ContentStatus } from "../types/content.type";
import {
  getSectionSchema,
  parseGallery,
  serializeGallery,
} from "../schema/pageContentSchema";
import {
  batchSaveContentApi,
  CmsConflictError,
  createContentApi,
  deleteContentApi,
  getContentApi,
  listContentApi,
  patchContentImageApi,
  updateContentApi,
  type CmsContentBatchItem,
} from "@/services/cms.service";
import {
  createMediaReference,
  getMediaIdFromReference,
  getMediaItems,
  hydrateMediaCache,
  removeContentMediaUsage,
  syncContentMediaUsage,
} from "../../media/data/mediaStore";
import type { MediaUsage } from "../../media/types/media.types";

/**
 * CMS Content is now backend-backed (`smartbin-be` `/cms/contents`, via
 * `src/services/cms.service.ts`) instead of the localStorage mock this file
 * used to hold. This module keeps the same function names the editor screens
 * already import, reimplemented on top of the API, so a save reaches every
 * admin and the public site instead of only the browser that made it.
 *
 * The write-lock/version-check/tombstone machinery the old localStorage
 * implementation needed to guard against two tabs racing the same blob is
 * gone — the backend is the single source of truth and enforces consistency
 * per record, so there is nothing left for the client to coordinate.
 */

export { syncContentMediaUsage, removeContentMediaUsage };

export function createContentMediaReference(mediaId: string) {
  return createMediaReference(mediaId);
}

export function getContentMediaIdFromReference(reference?: string) {
  if (!reference) return null;

  const mediaId = getMediaIdFromReference(reference);
  if (mediaId) return mediaId;

  const directUrlMatch = getMediaItems().find((item) => item.url === reference);
  return directUrlMatch?.id ?? null;
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Whether `id` is a real backend id, as opposed to an unsaved client draft. */
function isPersistedId(id: string): boolean {
  return UUID_PATTERN.test(id);
}

export function getContentItems(): Promise<CmsContent[]> {
  return listContentApi();
}

/**
 * Create or update one content record, depending on whether it already has a
 * backend-assigned id. Returns the persisted record (with its real id).
 *
 * `version` is the version the editor loaded before the admin started making
 * changes. The backend applies the write only while the stored record is
 * still at that version, otherwise it rejects it with `CmsConflictError`
 * rather than overwriting whatever another admin saved in the meantime.
 *
 * Every failure — `CmsConflictError` and anything else — is rethrown rather
 * than swallowed, so the caller's `error.message` carries the backend's
 * specific reason through to the editor. That matters now that the backend
 * validates media/product/FAQ references at save time (see smartbin-be's
 * `CmsService.assertReferencesExist`): a stale pick (e.g. a gallery image or
 * featured product deleted by another admin moments earlier) fails with a
 * targeted message ("Referenced media 'x' no longer exists. Refresh and pick
 * another image."), and discarding that down to a generic "could not save"
 * would hide exactly the information the admin needs to recover. Mirrors how
 * `ProductForm.tsx` already surfaces `createProductApi`/`updateProductApi`
 * failures via `error.message`.
 */
export async function upsertContent(
  content: CmsContent,
  version: number = content.version,
): Promise<CmsContent> {
  return isPersistedId(content.id)
    ? await updateContentApi(content.id, content, version)
    : await createContentApi(content);
}

export interface SavePageSectionsResult {
  /**
   * The page's sections as they now stand on the backend — safe for the
   * caller to replace its local state with, on success and failure alike.
   */
  contents: CmsContent[];
  /** The records this save actually wrote, for follow-up work like media-usage sync. */
  written: CmsContent[];
  /**
   * Whether the save landed. On false nothing this save wrote survives — the
   * backend rolled the whole request back, creates included.
   */
  ok: boolean;
  /**
   * Whether the failure was a `CmsConflictError` — another admin changed one
   * of these sections since this page was loaded. Lets the caller show a
   * reload/merge-conflict message instead of the generic save-failed one.
   */
  conflict: boolean;
  error?: string;
}

/** The fields of an edited section that a batch item submits. */
function toBatchFields(item: CmsContent): Partial<CmsContentBatchItem> {
  return {
    type: item.type,
    title: item.title.trim(),
    page: item.page,
    section: item.sectionKey ?? "",
    heading: item.heading,
    body: item.body,
    status: item.status,
    // `null` (not `undefined`) so clearing the image actually reaches the
    // backend — an omitted field means "unchanged" there.
    image: item.image || null,
    imageUrl: item.imageUrl || null,
    fields: item.fields,
  };
}

/** Replace each of `base`'s records with its updated counterpart, appending the new ones. */
function mergeContents(
  base: CmsContent[],
  written: CmsContent[],
): CmsContent[] {
  const merged = base.map(
    (item) => written.find((record) => record.id === item.id) ?? item,
  );
  return [
    ...merged,
    ...written.filter((record) => !base.some((item) => item.id === record.id)),
  ];
}

/**
 * Save a page's sections as one operation.
 *
 * Sections the editor changed this visit are sent as full records; sections
 * it didn't touch but that must follow a publish/unpublish are sent as
 * status-only updates; and sections with no backend row yet are sent as
 * creates. All three go in a *single* transactional request, so either every
 * section lands or none does — previously each section was its own PATCH, and
 * a failure partway through left the page half-published with no way to undo
 * the sections that had already changed.
 *
 * The creates ride that same transaction rather than being POSTed first,
 * which is what makes the guarantee hold on a page being filled in for the
 * first time as well: a create that landed up front would publish that
 * section immediately, so a later failure would leave visitors on a partial
 * page, and the client could only try to delete it afterwards — cleanup that
 * is best-effort by nature and simply does not run if the browser or the
 * network gives out first.
 *
 * Each updated item carries the `version` its section was loaded at, so a
 * section another admin has since edited fails the whole save with
 * `conflict: true` rather than overwriting their change.
 */
export async function savePageSections(
  edited: CmsContent[],
  existing: CmsContent[],
  statusOnly: CmsContent[],
  status: ContentStatus,
): Promise<SavePageSectionsResult> {
  const creates: CmsContent[] = [];
  const updates: CmsContentBatchItem[] = [];

  for (const item of edited) {
    const match = existing.find(
      (saved) =>
        saved.page === item.page &&
        saved.sectionKey === item.sectionKey &&
        isPersistedId(saved.id),
    );

    if (match) {
      updates.push({
        ...toBatchFields(item),
        id: match.id,
        // The section's currently-known version, not `item`'s — editors
        // build the record to save from form state, which never carries
        // the version the section was loaded at.
        version: match.version,
      });
    } else {
      creates.push(item);
    }
  }

  for (const item of statusOnly) {
    updates.push({ id: item.id, version: item.version, status });
  }

  // Nothing to write — the backend rejects an empty batch rather than
  // returning a success that would look like a save had landed.
  if (creates.length === 0 && updates.length === 0) {
    return {
      contents: await listContentApi().catch(() => existing),
      written: [],
      ok: true,
      conflict: false,
    };
  }

  try {
    const written = await batchSaveContentApi({ creates, items: updates });

    return {
      // Re-read rather than merge locally: every written section's version
      // has just moved on, and a save that followed without picking those up
      // would send a stale version and fail as a false conflict.
      contents: await listContentApi().catch(() =>
        mergeContents(existing, written),
      ),
      written,
      ok: true,
      conflict: false,
    };
  } catch (error) {
    return {
      // Resync rather than trusting `existing`: the save wrote nothing, but
      // another admin's edit may have landed while this one was in flight.
      contents: await listContentApi().catch(() => existing),
      written: [],
      ok: false,
      conflict: error instanceof CmsConflictError,
      error:
        error instanceof Error
          ? error.message
          : "We could not save that change.",
    };
  }
}

/**
 * Delete one content record.
 *
 * `version` is the version the caller's list was loaded at: the backend
 * removes the row only while it is still at that version, so a delete
 * confirmed from a list that predates another admin's save fails as a
 * conflict instead of destroying their newer record. `error` carries the
 * backend's own message — "refresh before deleting" reads very differently
 * from "try again", and only the caller can show it.
 */
export async function removeContentItem(
  contentId: string,
  version: number,
): Promise<{
  contents: CmsContent[];
  deleted: boolean;
  saved: boolean;
  conflict: boolean;
  error?: string;
}> {
  try {
    await deleteContentApi(contentId, version);
    return {
      contents: await listContentApi(),
      deleted: true,
      saved: true,
      conflict: false,
    };
  } catch (error) {
    return {
      contents: await listContentApi().catch(() => []),
      deleted: false,
      saved: false,
      conflict: error instanceof CmsConflictError,
      error: error instanceof Error ? error.message : undefined,
    };
  }
}

/**
 * Every media id a content item references — its top-level `image`/`imageUrl`
 * plus every `fields` value (single `image` fields and multi-value `gallery`
 * fields alike, since both are stored as `|`-joined `media:<id>` references).
 *
 * A reference is resolved through `getContentMediaIdFromReference`, not the
 * raw `media:<id>`-only `getMediaIdFromReference`, so it also catches legacy
 * records that store a direct media URL (in `imageUrl`, or in a `fields`
 * entry) instead of a `media:<id>` reference. `image`/`imageUrl` are combined
 * with `||`, not `??`: the API adapter normalizes a legacy record to
 * `image: ""` / `imageUrl: <url>`, and `??` only falls through on
 * null/undefined, so it would keep picking the empty `image` and never look
 * at `imageUrl`.
 */
/**
 * Legacy content records reference a media item by its direct URL rather
 * than `media:<id>` (see `getContentMediaIdFromReference` below), and that
 * lookup depends on the browser-local media cache actually holding the
 * backend's current list. A session that only ever opened the Media Library
 * — which fetches its own list into component state without writing through
 * to this shared cache — would otherwise search a stale or empty cache and
 * silently miss those records. Refresh it before any usage detection that
 * depends on it. In Node/test environments there is no `window` —
 * `getMediaItems()` falls back to a fixed mock list there — so hydration is
 * skipped rather than failing on a missing `window`.
 */
async function ensureMediaCacheFresh(): Promise<void> {
  if (typeof window === "undefined") return;
  await hydrateMediaCache().catch(() => null);
}

function getReferencedMediaIds(content: CmsContent): string[] {
  const ids = new Set<string>();

  const image = content.image || content.imageUrl || "";
  const imageId = getContentMediaIdFromReference(image);
  if (imageId) ids.add(imageId);

  for (const value of Object.values(content.fields ?? {})) {
    for (const ref of parseGallery(value)) {
      const mediaId = getContentMediaIdFromReference(ref);
      if (mediaId) ids.add(mediaId);
    }
  }

  return [...ids];
}

/**
 * The outcome of stripping one reference out of CMS Content.
 *
 * `stripped` carries the pre-strip records this call actually patched, and it
 * is what a caller must hand to `restoreContentSnapshots` if a later step of
 * its delete flow fails. Callers used to take their own snapshot beforehand
 * and roll that back instead, which quietly lost a reference: the two reads
 * are separate, so an item another admin pointed at this reference in between
 * got stripped here but was missing from the caller's older snapshot — and a
 * failed delete then left it stripped for good, with the media or product it
 * referenced still very much there.
 */
export interface ContentReferenceUpdate {
  /** Whether every affected item's patch landed. */
  ok: boolean;
  /** The pre-strip originals of every item whose forward patch landed. */
  stripped: CmsContent[];
}

/**
 * Best-effort: patch every snapshotted content item's image/fields back to
 * their original (pre-strip) values — but only the items that still hold
 * exactly the stripped state that removing `referenceId` would have produced.
 *
 * `snapshots` must be the `stripped` set the matching
 * `updateContent*References` call returned, so the rollback covers exactly
 * what the strip touched — no more, and crucially no less.
 *
 * Re-reads each item via `getContentApi` rather than trusting the snapshot:
 * by the time a caller's delete/replace flow fails and rolls back, another
 * admin may have since made their own edit — to this same reference (e.g. a
 * second concurrent delete), or to an unrelated field on the same record.
 * Restoring unconditionally would silently overwrite that newer edit with
 * the stale pre-strip snapshot; a per-item item whose current fields no
 * longer match the expected stripped state is left alone instead, mirroring
 * the same "bail out rather than clobber" rule `updateContentMediaReferences`
 * and `updateContentProductReferences` already apply to their own internal
 * revert-on-partial-failure path.
 *
 * Uses `patchContentImageApi`, not `updateContentApi(content.id, content)` —
 * a full-record patch would also risk overwriting a concurrent heading/body/
 * status edit; patching only the image/fields columns can't.
 */
export async function restoreContentSnapshots(
  snapshots: CmsContent[],
  referenceId: string,
  kind: "media" | "product",
): Promise<void> {
  await Promise.allSettled(
    snapshots.map(async (original) => {
      const current = await getContentApi(original.id).catch(() => null);
      if (!current) return;

      const expected =
        kind === "media"
          ? deriveMediaStrip(original, referenceId, null)
          : {
              nextImage: original.image || original.imageUrl || "",
              nextFields: deriveProductStrip(original, referenceId).nextFields,
            };

      const currentImage = current.image || current.imageUrl || "";
      const stillMatchesStrippedState =
        currentImage === expected.nextImage &&
        JSON.stringify(current.fields ?? {}) ===
          JSON.stringify(expected.nextFields ?? {});
      if (!stillMatchesStrippedState) return;

      await patchContentImageApi(
        original.id,
        original.image || original.imageUrl || "",
        original.fields,
        // The version just read and verified above — restoring an older
        // snapshot is intentional here, so the precondition is "still what
        // the strip left", which `stillMatchesStrippedState` established.
        current.version,
      );
    }),
  );
}

/** Map of media id -> the CMS Content items that reference it. */
export async function getContentMediaUsage(): Promise<
  Map<string, MediaUsage[]>
> {
  await ensureMediaCacheFresh();
  const usage = new Map<string, MediaUsage[]>();

  for (const content of await listContentApi()) {
    const label = content.title || content.id;
    for (const mediaId of getReferencedMediaIds(content)) {
      const existing = usage.get(mediaId) ?? [];
      existing.push({
        id: `content:${content.id}`,
        label,
        module: "content",
      });
      usage.set(mediaId, existing);
    }
  }

  return usage;
}

/**
 * Pure computation of what `original`'s `image`/`imageUrl` and `fields`
 * would become after replacing (or, when `nextMediaId` is null, stripping)
 * every reference to `mediaId`. Shared by `updateContentMediaReferences`
 * (which applies this forward) and `restoreContentSnapshots` (which uses it,
 * with `nextMediaId: null`, to check whether a record still holds exactly
 * the stripped state before restoring it), so the two can never disagree on
 * what "stripped" looks like.
 */
function deriveMediaStrip(
  original: CmsContent,
  mediaId: string,
  nextMediaId: string | null,
): { nextImage: string; nextFields: CmsContent["fields"] } {
  const replacementReference = nextMediaId
    ? createMediaReference(nextMediaId)
    : "";
  const currentImage = original.image || original.imageUrl || "";
  const currentImageId = getContentMediaIdFromReference(currentImage);
  const nextImage =
    currentImageId === mediaId ? replacementReference : currentImage;

  const nextFields = original.fields
    ? Object.fromEntries(
        Object.entries(original.fields).map(([key, value]) => {
          const refs = parseGallery(value);
          if (
            !refs.some((ref) => getContentMediaIdFromReference(ref) === mediaId)
          ) {
            return [key, value];
          }
          const updatedRefs = nextMediaId
            ? refs.map((ref) =>
                getContentMediaIdFromReference(ref) === mediaId
                  ? replacementReference
                  : ref,
              )
            : refs.filter(
                (ref) => getContentMediaIdFromReference(ref) !== mediaId,
              );
          return [key, serializeGallery(updatedRefs)];
        }),
      )
    : original.fields;

  return { nextImage, nextFields };
}

/**
 * Replace (or, when `nextMediaId` is null, strip) every reference to
 * `mediaId` across all CMS Content — the top-level `image`/`imageUrl` field
 * and every `fields` entry, including `gallery` fields with several
 * references. Must be called — and must succeed — before the underlying
 * media object is deleted or replaced, otherwise content is left pointing at
 * a missing image.
 *
 * Each affected content item is its own PATCH, so a `Promise.all` can leave
 * some of them committed even though the overall call ultimately fails.
 * Rather than report that failure while leaving those changes in place, every
 * item whose forward patch landed is reverted back to its pre-update value —
 * but only if the record's media fields still hold exactly what that forward
 * patch wrote. If another admin has since changed those same fields (this
 * flow racing itself, or a direct edit), the revert is skipped for that item
 * rather than clobbering their newer value with our stale snapshot.
 *
 * Every patch here (forward and compensating revert) touches only the
 * `image`/`imageUrl`/`fields` columns via `patchContentImageApi`, not a full
 * `updateContentApi(next)` of the whole record fetched above — otherwise a
 * concurrent edit to this same content item's heading/body between that
 * fetch and this patch would be silently overwritten by the stale snapshot.
 */
export async function updateContentMediaReferences(
  mediaId: string,
  nextMediaId: string | null,
): Promise<ContentReferenceUpdate> {
  await ensureMediaCacheFresh();
  const contents = await listContentApi();
  const affected = contents.filter((content) =>
    getReferencedMediaIds(content).includes(mediaId),
  );

  if (affected.length === 0) return { ok: true, stripped: [] };

  const updates = affected.map((original) => ({
    original,
    ...deriveMediaStrip(original, mediaId, nextMediaId),
  }));

  const results = await Promise.allSettled(
    updates.map(({ original, nextImage, nextFields }) =>
      // `original.version` comes from the list read above, so a record an
      // admin edited in the meantime fails its patch instead of stripping a
      // reference out of a version of the record this flow never saw.
      patchContentImageApi(
        original.id,
        nextImage,
        nextFields,
        original.version,
      ),
    ),
  );

  if (results.every((result) => result.status === "fulfilled")) {
    return { ok: true, stripped: updates.map(({ original }) => original) };
  }

  // Only revert the items whose forward patch actually landed — a rejected
  // one never changed anything. And only if the record's media fields still
  // hold exactly what that forward patch wrote: another admin may have
  // edited this same item's image/gallery fields (directly, or via a second
  // concurrent media operation) in the window between the forward patch and
  // this rollback, and an unconditional restore would silently clobber that
  // newer edit with our stale pre-update snapshot.
  await Promise.allSettled(
    results.map(async (result, index) => {
      if (result.status !== "fulfilled") return;

      const { original, nextImage, nextFields } = updates[index];
      const current = await getContentApi(original.id).catch(() => null);
      if (!current) return;

      const currentImage = current.image || current.imageUrl || "";
      const stillMatchesOurPatch =
        currentImage === nextImage &&
        JSON.stringify(current.fields ?? {}) ===
          JSON.stringify(nextFields ?? {});
      if (!stillMatchesOurPatch) return;

      await patchContentImageApi(
        original.id,
        original.image || original.imageUrl || "",
        original.fields,
        current.version,
      );
    }),
  );

  // The reverts above are best-effort (`allSettled`, and skipped for records
  // a concurrent edit has moved on), so still report every item whose forward
  // patch landed. A caller rolling this set back through
  // `restoreContentSnapshots` re-attempts only what is still stripped — an
  // item already reverted here no longer matches the stripped state, so it is
  // left alone rather than written twice.
  return {
    ok: false,
    stripped: updates
      .filter((_, index) => results[index].status === "fulfilled")
      .map(({ original }) => original),
  };
}

/**
 * Every product id a content item's `products`-typed fields reference — e.g.
 * Home "New Arrival" featured picks. Unlike media, product references are
 * plain ids (no `media:<id>` prefix), and only fields the section schema
 * declares as `type: "products"` hold them — a `gallery`/`faqs` field storing
 * the same-looking id string is not a product reference.
 */
function getReferencedProductIds(content: CmsContent): string[] {
  const ids = new Set<string>();
  const section = getSectionSchema(content.page, content.sectionKey);

  for (const field of section?.fields ?? []) {
    if (field.type !== "products") continue;
    for (const id of parseGallery(content.fields?.[field.key])) {
      ids.add(id);
    }
  }

  return [...ids];
}

/**
 * Pure computation of what `original`'s `fields` would become after
 * stripping every reference to `productId`. Shared by
 * `updateContentProductReferences` (which applies this forward) and
 * `restoreContentSnapshots` (which uses it to check whether a record still
 * holds exactly the stripped state before restoring it), so the two can
 * never disagree on what "stripped" looks like.
 */
function deriveProductStrip(
  original: CmsContent,
  productId: string,
): { nextFields: CmsContent["fields"] } {
  const nextFields = Object.fromEntries(
    Object.entries(original.fields ?? {}).map(([key, value]) => {
      const ids = parseGallery(value);
      if (!ids.includes(productId)) return [key, value];
      return [key, serializeGallery(ids.filter((id) => id !== productId))];
    }),
  );
  return { nextFields };
}

/**
 * Strip every reference to `productId` from CMS Content's `products`-typed
 * fields. Must be called — and must succeed — before the underlying product
 * is deleted, otherwise content is left "featuring" a product that no longer
 * exists: the field still looks explicitly set, so the newest-published-
 * products fallback (used when the field is empty) never kicks in either.
 *
 * Mirrors `updateContentMediaReferences`: each affected item is its own
 * PATCH (touching only `fields`, via `patchContentImageApi`, not a full
 * record update, so a concurrent edit to this same item's heading/body isn't
 * clobbered), and if any PATCH fails, every one that did land is reverted —
 * but only if the record's `products` fields still hold exactly what that
 * forward patch wrote, so a newer concurrent edit is left alone.
 */
export async function updateContentProductReferences(
  productId: string,
): Promise<ContentReferenceUpdate> {
  const contents = await listContentApi();
  const affected = contents.filter((content) =>
    getReferencedProductIds(content).includes(productId),
  );

  if (affected.length === 0) return { ok: true, stripped: [] };

  const updates = affected.map((original) => ({
    original,
    ...deriveProductStrip(original, productId),
  }));

  const results = await Promise.allSettled(
    updates.map(({ original, nextFields }) =>
      patchContentImageApi(
        original.id,
        original.image || original.imageUrl || "",
        nextFields,
        original.version,
      ),
    ),
  );

  if (results.every((result) => result.status === "fulfilled")) {
    return { ok: true, stripped: updates.map(({ original }) => original) };
  }

  await Promise.allSettled(
    results.map(async (result, index) => {
      if (result.status !== "fulfilled") return;

      const { original, nextFields } = updates[index];
      const current = await getContentApi(original.id).catch(() => null);
      if (!current) return;

      const stillMatchesOurPatch =
        JSON.stringify(current.fields ?? {}) ===
        JSON.stringify(nextFields ?? {});
      if (!stillMatchesOurPatch) return;

      await patchContentImageApi(
        original.id,
        original.image || original.imageUrl || "",
        original.fields,
        current.version,
      );
    }),
  );

  // As in `updateContentMediaReferences`: report every item whose forward
  // patch landed, best-effort reverts above included, so the caller's own
  // rollback can re-attempt whatever is still stripped.
  return {
    ok: false,
    stripped: updates
      .filter((_, index) => results[index].status === "fulfilled")
      .map(({ original }) => original),
  };
}
