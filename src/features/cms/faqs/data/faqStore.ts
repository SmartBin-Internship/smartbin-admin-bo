import {
  createFaqApi,
  deleteFaqApi,
  listFaqsApi,
  updateFaqApi,
} from "@/services/cms.service";
import type { CmsFaq, FaqCategory, FaqStatus } from "../types/faq.types";

/**
 * FAQs are backend-backed (`smartbin-be` `/cms/faqs`, via
 * `src/services/cms.service.ts`) instead of the localStorage mock this file
 * used to hold — the same move CMS Content made in `content/data/contentStore.ts`.
 *
 * This is not just consistency: the Home page editor persists the *ids* of the
 * FAQs an admin features, into content that every admin and the public site
 * reads. While FAQs lived in one browser's localStorage those ids resolved
 * nowhere else, so a second admin (or a visitor) saw the section fall back to
 * its defaults, and the backend's reference validation had no row to match the
 * id against. A single shared id space is what makes the reference meaningful.
 *
 * The write-lock / retry machinery the localStorage implementation needed to
 * keep two tabs from clobbering one shared blob is gone: the backend is the
 * single source of truth and each FAQ is its own row. Concurrency between
 * admins is instead settled per row, by the `version` every write carries —
 * see `updateFaqApi`. Each mutation here takes the version its *screen* loaded
 * the record at, so a save rejected as stale keeps being rejected until the
 * admin reopens the record; passing the version from a freshly resynced list
 * would let the retry overwrite the very edit the conflict protected.
 */

/** The outcome of a FAQ mutation, including the list as the backend now has it. */
export interface FaqMutationResult {
  /**
   * The FAQ list as it now stands on the backend — safe for the caller to
   * render on success and failure alike. A failed mutation still resyncs,
   * because another admin's change may have landed while this one was in
   * flight.
   *
   * `null` when even the resync could not be read. The caller keeps whatever
   * it is already showing: a blip on the follow-up GET says nothing about the
   * records, and rendering an empty table over it would claim every FAQ had
   * been deleted.
   */
  faqs: CmsFaq[] | null;
  /** Whether the mutation landed in full. */
  ok: boolean;
  /** The backend's own message when it didn't — far more specific than a generic retry prompt. */
  error?: string;
}

/** The editable part of a FAQ: what the form collects, minus the id. */
export interface FaqValues {
  question: string;
  answer: string;
  category: FaqCategory;
  order: number;
}

const GENERIC_ERROR = "We could not save that change. Please try again.";

function messageOf(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : GENERIC_ERROR;
}

/**
 * Re-read the list for a result that needs one, or `null` when even that read
 * fails. `null` means "I have nothing newer to tell you" — the caller keeps
 * its current view rather than blanking the table over a transient GET.
 */
function resync(): Promise<CmsFaq[] | null> {
  return listFaqsApi()
    .then(byOrder)
    .catch(() => null);
}

/** Renumber `items` to a contiguous 1..n in their current array order. */
function renumber(items: CmsFaq[]): CmsFaq[] {
  return items.map((item, index) => ({ ...item, order: index + 1 }));
}

/** `items` sorted by stored order, with ties broken by their existing position. */
function byOrder(items: CmsFaq[]): CmsFaq[] {
  return items
    .map((faq, index) => ({ faq, index }))
    .sort((a, b) => a.faq.order - b.faq.order || a.index - b.index)
    .map(({ faq }) => faq);
}

/** Place `faq` at 1-based `requestedOrder` among `items`, renumbering the rest. */
function insertAtOrder(
  items: CmsFaq[],
  faq: CmsFaq,
  requestedOrder: number,
): CmsFaq[] {
  const remaining = byOrder(items).filter((item) => item.id !== faq.id);
  const insertIndex = Math.min(
    Math.max(requestedOrder - 1, 0),
    remaining.length,
  );
  remaining.splice(insertIndex, 0, faq);

  return renumber(remaining);
}

/**
 * Persist the positions in `ordered`, patching only the records whose order
 * actually changed.
 *
 * `order` is presentation-only and the backend has no batch endpoint for it,
 * so this is several independent PATCHes rather than one transaction. A
 * partial failure therefore leaves the list ordered somewhere between the two
 * states — which is why the list is always re-read afterwards and returned as
 * the truth, instead of the caller optimistically rendering the order it
 * asked for. Nothing is lost by a half-applied reorder: the next one fixes it.
 *
 * Each PATCH carries the version from `ordered`, which every caller builds
 * from a list read moments earlier — the right precondition here, unlike the
 * text edits above: a reorder is not an edit of anything an admin typed, so it
 * should apply against whatever the row currently says rather than fail on an
 * unrelated change. A version that moves in that window still 409s, and the
 * re-read below reports the order that actually landed.
 */
async function persistOrder(
  ordered: CmsFaq[],
  previous: CmsFaq[],
): Promise<FaqMutationResult> {
  const previousOrder = new Map(previous.map((faq) => [faq.id, faq.order]));
  const moved = ordered.filter(
    (faq) => previousOrder.get(faq.id) !== faq.order,
  );

  // Nothing shifted — `previous` was already read fresh, so there is nothing
  // to write and nothing a re-read could tell us that `ordered` doesn't.
  if (moved.length === 0) return { faqs: ordered, ok: true };

  const results = await Promise.allSettled(
    moved.map((faq) =>
      updateFaqApi(faq.id, { order: faq.order, version: faq.version }),
    ),
  );
  const rejected = results.find((result) => result.status === "rejected");

  const faqs = (await resync()) ?? ordered;

  return rejected
    ? { faqs, ok: false, error: messageOf(rejected.reason) }
    : { faqs, ok: true };
}

/**
 * The record is already saved and only the follow-up read failed, so this
 * reports success: retrying would create a duplicate, not recover anything.
 * The screen keeps its current list, and the position the admin asked for is
 * applied by the next reorder.
 */
const SAVED_BUT_UNREAD: FaqMutationResult = { faqs: null, ok: true };

/** Every FAQ, in display order. */
export async function getFaqItems(): Promise<CmsFaq[]> {
  return byOrder(await listFaqsApi());
}

/**
 * Published FAQs only, in display order — what the FAQ picker offers and what
 * the Home preview resolves picked ids against, mirroring the `/public/faqs`
 * subset visitors actually see.
 */
export async function getPublishedFaqItems(): Promise<CmsFaq[]> {
  return (await getFaqItems()).filter((faq) => faq.status === "published");
}

/** Create a FAQ as a draft at `values.order`, renumbering the rest. */
export async function createFaqItem(
  values: FaqValues,
): Promise<FaqMutationResult> {
  let created: CmsFaq;

  try {
    created = await createFaqApi({
      question: values.question.trim(),
      answer: values.answer.trim(),
      category: values.category,
      order: values.order,
      status: "draft",
    });
  } catch (error) {
    return {
      faqs: await resync(),
      ok: false,
      error: messageOf(error),
    };
  }

  const current = await resync();
  if (!current) return SAVED_BUT_UNREAD;
  return persistOrder(insertAtOrder(current, created, values.order), current);
}

/**
 * Update one FAQ's text and position. Returns `ok: false` with the backend's
 * message when the record is gone — another admin may have deleted it while
 * this form was open — or when `version` no longer matches, meaning someone
 * saved this FAQ since the form was opened. The form submits question, answer
 * and category together, so without that precondition this save would write
 * all three over their edit.
 */
export async function updateFaqItem(
  id: string,
  values: FaqValues,
  version: number,
): Promise<FaqMutationResult> {
  let updated: CmsFaq;

  try {
    updated = await updateFaqApi(id, {
      question: values.question.trim(),
      answer: values.answer.trim(),
      category: values.category,
      version,
    });
  } catch (error) {
    return {
      faqs: await resync(),
      ok: false,
      error: messageOf(error),
    };
  }

  const current = await resync();
  if (!current) return SAVED_BUT_UNREAD;
  return persistOrder(insertAtOrder(current, updated, values.order), current);
}

/** Publish or unpublish one FAQ, as long as it is still at `version`. */
export async function setFaqItemStatus(
  id: string,
  status: FaqStatus,
  version: number,
): Promise<FaqMutationResult> {
  try {
    await updateFaqApi(id, { status, version });
    return { faqs: await resync(), ok: true };
  } catch (error) {
    return {
      faqs: await resync(),
      ok: false,
      error: messageOf(error),
    };
  }
}

/**
 * Delete one FAQ.
 *
 * The backend refuses while CMS content still features it, rather than leaving
 * a published page pointing at a record that no longer exists. That refusal
 * comes back as the `error` message so the admin can go and unpick it first —
 * the client deliberately does not strip the reference on their behalf, since
 * silently editing a live page is the more surprising of the two outcomes.
 *
 * It also refuses when the row has moved past `version`: the admin confirmed
 * this delete against the question and answer their list showed, and someone
 * else has rewritten them since.
 */
export async function deleteFaqItem(
  id: string,
  version: number,
): Promise<FaqMutationResult> {
  try {
    await deleteFaqApi(id, version);
  } catch (error) {
    return {
      faqs: await resync(),
      ok: false,
      error: messageOf(error),
    };
  }

  // Deleting leaves a gap in the 1..n sequence; close it so the next insert
  // lands where the admin expects.
  const current = await resync();
  if (!current) return SAVED_BUT_UNREAD;
  return persistOrder(renumber(current), current);
}

/**
 * Move the FAQ `faqId` to the position `targetId` currently occupies,
 * renumbering everything in between. Used by both the drag handle and the
 * up/down arrows.
 */
export async function moveFaqItem(
  faqId: string,
  targetId: string,
): Promise<FaqMutationResult> {
  const current = await resync();
  if (!current) {
    return {
      faqs: null,
      ok: false,
      error: "We could not read the current FAQ order, so nothing was moved.",
    };
  }
  const ordered = current;
  const fromIndex = ordered.findIndex((faq) => faq.id === faqId);
  const toIndex = ordered.findIndex((faq) => faq.id === targetId);

  if (fromIndex < 0 || toIndex < 0 || fromIndex === toIndex) {
    return { faqs: ordered, ok: true };
  }

  const next = [...ordered];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);

  return persistOrder(renumber(next), current);
}
