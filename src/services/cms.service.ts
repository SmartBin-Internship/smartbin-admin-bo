import { authenticatedFetch, type RecordPresence } from "./api";
import type {
  CmsProduct,
  ProductCapacity,
  ProductSpecification,
  ProductStatus,
} from "@/features/cms/products/types/product.types";
import type {
  CmsContent,
  ContentStatus,
  ContentType,
  PublishPage,
} from "@/features/cms/content/types/content.type";
import {
  resolveFaqType,
  type CmsFaq,
  type FaqType,
  type FaqStatus,
} from "@/features/cms/faqs/types/faq.types";
import { getSectionSchema } from "@/features/cms/content/schema/pageContentSchema";

/**
 * CMS product API (smartbin-be `/cms/products`, Super Admin only). The public
 * website reads the published subset from `/public/products`.
 */

/** Payload accepted by POST/PATCH `/cms/products`. */
export interface CmsProductPayload {
  name: string;
  capacity: ProductCapacity;
  tagline: string;
  description: string;
  price?: string | null;
  badge?: string | null;
  releaseDate?: string | null;
  images: string[];
  features: string[];
  benefits: string[];
  specifications: ProductSpecification[];
  applications: string[];
  status: ProductStatus;
}

/** Raw shape returned by the backend (dates are ISO strings). */
interface CmsProductResponse {
  id: string;
  name: string;
  capacity: ProductCapacity;
  tagline: string;
  description: string;
  price: string | null;
  badge: string | null;
  releaseDate: string | null;
  images: string[] | null;
  features: string[] | null;
  benefits: string[] | null;
  specifications: ProductSpecification[] | null;
  applications: string[] | null;
  status: ProductStatus;
  updatedAt: string;
  version: number;
}

async function readError(res: Response, fallback: string): Promise<string> {
  const body = await res.json().catch(() => null);
  const message = body?.message;
  if (Array.isArray(message)) return message.join(", ");
  if (typeof message === "string" && message.trim()) return message;
  return `${fallback} (status ${res.status})`;
}

/**
 * Thrown when the record has been changed (by another admin, or another tab)
 * since the caller last loaded it. Every content/product PATCH carries the
 * `version` the editor loaded, and the backend applies the write as a single
 * `UPDATE ... WHERE id = ? AND version = ?` — so a stale write is rejected
 * with a 409 rather than overwriting the newer edit. This replaces the old
 * client-side re-fetch-and-compare guard, which could not close the window
 * between its own check and the PATCH that followed it.
 */
export class CmsConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CmsConflictError";
  }
}

const CONFLICT_MESSAGE =
  "This item was changed by someone else since you opened it. Reload the page to see the latest version, then reapply your changes.";

/**
 * Unwrap a response from a write that carries a `version` precondition: a 409
 * means the record moved on under us, which callers handle differently from a
 * generic failure (offer a reload rather than a plain retry).
 */
async function unwrapVersioned<T>(res: Response, fallback: string): Promise<T> {
  if (res.status === 409) {
    throw new CmsConflictError(await readError(res, CONFLICT_MESSAGE));
  }
  return unwrap<T>(res, fallback);
}

/**
 * Check the response of a versioned DELETE, which returns 204 with no body.
 *
 * `version` is sent on deletes for the same reason it is sent on every PATCH:
 * a delete confirmed from a list loaded before another admin's save would
 * otherwise destroy their newer record, with no precondition for the backend
 * to reject it on. A 409 usually means exactly that — the row moved on — and
 * for FAQs it can also mean the record is still featured by CMS content.
 * Either way it surfaces as `CmsConflictError` carrying the backend's own
 * message, so the screen can offer a reload rather than a retry that would do
 * the same damage.
 */
async function expectVersionedDelete(
  res: Response,
  fallback: string,
): Promise<void> {
  if (res.status === 409) {
    throw new CmsConflictError(await readError(res, CONFLICT_MESSAGE));
  }
  if (!res.ok && res.status !== 204) {
    throw new Error(await readError(res, fallback));
  }
}

/**
 * Format a `CmsProduct`/`CmsContent` `updatedAt` (the backend's full ISO
 * timestamp — see `toCmsProduct`/`toCmsContent`) for display. UI code goes
 * through this rather than truncating `updatedAt` in place, so the record
 * keeps the untruncated value the backend sent.
 */
export function formatCmsUpdatedAt(updatedAt: string): string {
  return updatedAt ? updatedAt.slice(0, 10) : "";
}

async function unwrap<T>(res: Response, fallback: string): Promise<T> {
  if (!res.ok) throw new Error(await readError(res, fallback));
  const json = await res.json();
  return (json?.data ?? json) as T;
}

/** Normalise a backend product into the UI's `CmsProduct` (no nulls). */
function toCmsProduct(raw: CmsProductResponse): CmsProduct {
  return {
    id: raw.id,
    name: raw.name,
    capacity: raw.capacity,
    tagline: raw.tagline,
    description: raw.description,
    price: raw.price ?? "",
    badge: raw.badge ?? "",
    releaseDate: raw.releaseDate ? raw.releaseDate.slice(0, 10) : "",
    images: raw.images ?? [],
    features: raw.features ?? [],
    benefits: raw.benefits ?? [],
    specifications: raw.specifications ?? [],
    applications: raw.applications ?? [],
    status: raw.status,
    // Kept as the backend's full ISO timestamp, not truncated to a date. Use
    // `formatCmsUpdatedAt` wherever this is displayed.
    updatedAt: raw.updatedAt ?? "",
    version: raw.version,
  };
}

function toPayload(product: CmsProduct): CmsProductPayload {
  return {
    name: product.name.trim(),
    capacity: product.capacity,
    tagline: product.tagline.trim(),
    description: product.description.trim(),
    price: product.price.trim() || null,
    badge: product.badge.trim() || null,
    releaseDate: product.releaseDate || null,
    images: product.images,
    features: product.features,
    benefits: product.benefits,
    specifications: product.specifications,
    applications: product.applications,
    status: product.status,
  };
}

export async function listProductsApi(): Promise<CmsProduct[]> {
  const res = await authenticatedFetch("/cms/products");
  const raw = await unwrap<CmsProductResponse[]>(
    res,
    "Failed to load products",
  );
  return raw.map(toCmsProduct);
}

export async function getProductApi(id: string): Promise<CmsProduct> {
  const res = await authenticatedFetch(`/cms/products/${id}`);
  const raw = await unwrap<CmsProductResponse>(res, "Failed to load product");
  return toCmsProduct(raw);
}

export async function createProductApi(
  product: CmsProduct,
): Promise<CmsProduct> {
  const res = await authenticatedFetch("/cms/products", {
    method: "POST",
    body: JSON.stringify(toPayload(product)),
  });
  const raw = await unwrap<CmsProductResponse>(res, "Failed to create product");
  return toCmsProduct(raw);
}

/**
 * `product.version` is the version the editor loaded. The backend applies the
 * write only while the stored row is still at that version, so a save that
 * would overwrite another admin's newer edit fails with `CmsConflictError`
 * instead of landing.
 */
export async function updateProductApi(
  id: string,
  product: CmsProduct,
): Promise<CmsProduct> {
  const res = await authenticatedFetch(`/cms/products/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ ...toPayload(product), version: product.version }),
  });
  const raw = await unwrapVersioned<CmsProductResponse>(
    res,
    "Failed to update product",
  );
  return toCmsProduct(raw);
}

/**
 * Patch only a product's `images`. Used by the Media Library when
 * replacing/deleting a shared image, so it doesn't overwrite any other field
 * a concurrent edit may have changed since this product list was fetched.
 */
export async function patchProductImagesApi(
  id: string,
  images: string[],
  version: number,
): Promise<CmsProduct> {
  const res = await authenticatedFetch(`/cms/products/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ images, version }),
  });
  const raw = await unwrapVersioned<CmsProductResponse>(
    res,
    "Failed to update product images",
  );
  return toCmsProduct(raw);
}

export async function setProductStatusApi(
  id: string,
  status: ProductStatus,
  version: number,
): Promise<CmsProduct> {
  const res = await authenticatedFetch(`/cms/products/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ status, version }),
  });
  const raw = await unwrapVersioned<CmsProductResponse>(
    res,
    "Failed to change product status",
  );
  return toCmsProduct(raw);
}

/**
 * `version` is the version the deleting screen's product list was loaded at.
 * The backend removes the row only while it is still at that version, so a
 * delete confirmed from a stale list fails with `CmsConflictError` instead of
 * taking another admin's newer edit with it.
 */
export async function deleteProductApi(
  id: string,
  version: number,
): Promise<void> {
  const res = await authenticatedFetch(
    `/cms/products/${id}?version=${version}`,
    { method: "DELETE" },
  );
  await expectVersionedDelete(res, "Failed to delete product");
}

/**
 * Read a product back to find out whether a delete actually landed, for a
 * caller whose DELETE failed without a usable answer.
 *
 * Only a successful read proves the row survived, and only a 404 proves it
 * did not. Anything else — a 5xx, or a second transport failure — leaves the
 * question open, and `unknown` says so rather than guessing: see
 * `RecordPresence` for why guessing "present" is the expensive way to be
 * wrong. Never throws, so a rollback path can always reach a decision.
 */
export async function checkProductPresence(
  id: string,
): Promise<RecordPresence> {
  try {
    const res = await authenticatedFetch(`/cms/products/${id}`);
    if (res.ok) return "present";
    if (res.status === 404) return "deleted";
    return "unknown";
  } catch {
    return "unknown";
  }
}

/**
 * CMS content API (smartbin-be `/cms/contents`, Super Admin only). The public
 * website reads the published subset from `/public/content?page=`.
 *
 * The backend stores one flat record per section: `section` is the machine
 * section key (e.g. "hero"), and `heading`/`body`/`image` are the derived
 * summary the public site and the content list read. `fields` carries the
 * admin editor's full per-field map for the section.
 */

/** Payload accepted by POST/PATCH `/cms/contents`. */
export interface CmsContentPayload {
  type: ContentType;
  title: string;
  page: PublishPage;
  section: string;
  heading: string;
  body: string;
  status?: ContentStatus;
  image?: string | null;
  imageUrl?: string | null;
  publishDate?: string;
  startDate?: string;
  endDate?: string;
  fields?: Record<string, string>;
}

/**
 * One record's slice of a `PATCH /cms/contents/batch` body: the id, the
 * version that record was loaded at, and whichever fields are changing —
 * a status-only flip sends nothing but `status`.
 */
export type CmsContentBatchItem = Partial<CmsContentPayload> & {
  id: string;
  version: number;
};

/** Raw shape returned by the backend. */
interface CmsContentResponse {
  id: string;
  type: ContentType;
  title: string;
  page: PublishPage;
  section: string;
  heading: string;
  body: string;
  status: ContentStatus;
  image: string | null;
  imageUrl: string | null;
  buttonLabel: string | null;
  buttonUrl: string | null;
  publishDate: string | null;
  startDate: string | null;
  endDate: string | null;
  fields: Record<string, string> | null;
  updatedAt: string;
  version: number;
}

/** Normalise a backend content row into the UI's `CmsContent`. */
function toCmsContent(raw: CmsContentResponse): CmsContent {
  const sectionLabel =
    getSectionSchema(raw.page, raw.section)?.label ?? raw.section;

  return {
    id: raw.id,
    type: raw.type,
    title: raw.title,
    page: raw.page,
    section: sectionLabel,
    sectionKey: raw.section,
    fields: raw.fields ?? {},
    heading: raw.heading,
    body: raw.body,
    status: raw.status,
    // Kept as the backend's full ISO timestamp, not truncated to a date —
    // `contentStore.ts`'s `contentUnchangedSince` compares it when deciding
    // whether a compensating revert would clobber a newer edit. Use
    // `formatCmsUpdatedAt` wherever this is displayed.
    updatedAt: raw.updatedAt ?? "",
    version: raw.version,
    publishDate: raw.publishDate ? raw.publishDate.slice(0, 10) : undefined,
    startDate: raw.startDate ? raw.startDate.slice(0, 10) : undefined,
    endDate: raw.endDate ? raw.endDate.slice(0, 10) : undefined,
    image: raw.image ?? "",
    imageUrl: raw.imageUrl ?? raw.image ?? "",
  };
}

function toContentPayload(content: CmsContent): CmsContentPayload {
  return {
    type: content.type,
    title: content.title.trim(),
    page: content.page,
    // `sectionKey` (e.g. "hero") is the machine key the backend stores in
    // `section` — `content.section` there is only the display label.
    section: content.sectionKey ?? "",
    heading: content.heading,
    body: content.body,
    status: content.status,
    // `null` (not `undefined`) so clearing the image actually reaches the
    // backend — the update path drops `undefined` fields as "unchanged" but
    // applies an explicit `null` to clear the column.
    image: content.image || null,
    imageUrl: content.imageUrl || null,
    publishDate: content.publishDate || undefined,
    startDate: content.startDate || undefined,
    endDate: content.endDate || undefined,
    fields: content.fields,
  };
}

export async function listContentApi(): Promise<CmsContent[]> {
  const res = await authenticatedFetch("/cms/contents");
  const raw = await unwrap<CmsContentResponse[]>(res, "Failed to load content");
  return raw.map(toCmsContent);
}

export async function getContentApi(id: string): Promise<CmsContent> {
  const res = await authenticatedFetch(`/cms/contents/${id}`);
  const raw = await unwrap<CmsContentResponse>(res, "Failed to load content");
  return toCmsContent(raw);
}

export async function createContentApi(
  content: CmsContent,
): Promise<CmsContent> {
  const res = await authenticatedFetch("/cms/contents", {
    method: "POST",
    body: JSON.stringify(toContentPayload(content)),
  });
  const raw = await unwrap<CmsContentResponse>(res, "Failed to create content");
  return toCmsContent(raw);
}

/**
 * `version` is the version the caller loaded — pass the one from the record
 * this edit started from, not a freshly-refetched one, otherwise a
 * concurrent edit slips through. The backend rejects a stale write with
 * `CmsConflictError` rather than overwriting the newer edit.
 */
export async function updateContentApi(
  id: string,
  content: CmsContent,
  version: number,
): Promise<CmsContent> {
  const res = await authenticatedFetch(`/cms/contents/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ ...toContentPayload(content), version }),
  });
  const raw = await unwrapVersioned<CmsContentResponse>(
    res,
    "Failed to update content",
  );
  return toCmsContent(raw);
}

/**
 * Save several content records as one all-or-nothing operation: the backend
 * applies the whole request in a single transaction, so either every section
 * lands or none does. This is what keeps a page whose sections share one
 * publish status (Home) from ending up half-published when one section's
 * write fails — the previous per-section PATCH loop had no way to undo the
 * sections it had already changed.
 *
 * `creates` (sections with no row yet) goes in the *same* request as `items`
 * (sections that already have one) rather than being POSTed first, because
 * the guarantee has to hold the first time a page is filled in too: creating
 * sections up front publishes each one as it lands, so a later failure would
 * leave visitors looking at a partial page, and the client could only try to
 * delete the stragglers afterwards — cleanup that is best-effort by nature.
 *
 * Each item carries its own `version`; a single stale section fails the whole
 * save with `CmsConflictError` and nothing is written.
 *
 * Returns every record the save wrote, creates first, then updates.
 */
export async function batchSaveContentApi({
  creates = [],
  items = [],
}: {
  creates?: CmsContent[];
  items?: CmsContentBatchItem[];
}): Promise<CmsContent[]> {
  const res = await authenticatedFetch("/cms/contents/batch", {
    method: "PATCH",
    body: JSON.stringify({ creates: creates.map(toContentPayload), items }),
  });
  const raw = await unwrapVersioned<CmsContentResponse[]>(
    res,
    "Failed to save content",
  );
  return raw.map(toCmsContent);
}

/** Patch only a content record's status (publish/unpublish/draft). */
export async function setContentStatusApi(
  id: string,
  status: ContentStatus,
  version: number,
): Promise<CmsContent> {
  const res = await authenticatedFetch(`/cms/contents/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ status, version }),
  });
  const raw = await unwrapVersioned<CmsContentResponse>(
    res,
    "Failed to change content status",
  );
  return toCmsContent(raw);
}

/**
 * Patch only a content record's image fields. Used when a shared Media
 * Library image is replaced/deleted, so it doesn't overwrite any other field
 * a concurrent edit may have changed since this content list was fetched.
 */
export async function patchContentImageApi(
  id: string,
  image: string,
  fields: Record<string, string> | undefined,
  version: number,
): Promise<CmsContent> {
  const res = await authenticatedFetch(`/cms/contents/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ image, imageUrl: image, fields, version }),
  });
  const raw = await unwrapVersioned<CmsContentResponse>(
    res,
    "Failed to update content image",
  );
  return toCmsContent(raw);
}

/**
 * `version` is the version the deleting screen's content list was loaded at —
 * see `deleteProductApi` for why a delete carries one at all.
 */
export async function deleteContentApi(
  id: string,
  version: number,
): Promise<void> {
  const res = await authenticatedFetch(
    `/cms/contents/${id}?version=${version}`,
    { method: "DELETE" },
  );
  await expectVersionedDelete(res, "Failed to delete content");
}

/**
 * CMS FAQ API (smartbin-be `/cms/faqs`, Super Admin only). The public website
 * reads the published subset from `/public/faqs`.
 *
 * FAQs live here rather than in browser storage because CMS content persists
 * *references* to them: the Home page's FAQ section stores the ids an admin
 * picked, and those ids have to resolve for every other admin and for the
 * public site, not just in the browser that made the pick. The backend also
 * validates those references on every content save (see smartbin-be's
 * `CmsService.assertReferencesExist`), which only a shared id space can
 * satisfy.
 *
 * FAQ writes carry the same `version` precondition content and product writes
 * do. Being edited one record at a time only rules out the multi-section
 * publish race, not two admins with the same FAQ open: the form submits
 * question, answer and type together, so without a precondition whoever
 * saved second wrote all three from values read before the first save landed,
 * reverting it silently.
 *
 * The classification is `type` in both directions, and only `type`. smartbin-be
 * #40 renamed it from `category` and took the DB rows with it
 * (`ReplaceCmsFaqCategoryWithType`), so no deployment of that backend or later
 * ever sends or accepts the old field — and the write DTOs never gained it, so
 * under the backend's `forbidNonWhitelisted` pipe a payload carrying `category`
 * is a 400. That makes an older API a deployment error rather than a case to
 * adapt to: deploy backend #40 first, and these screens will not start against
 * anything earlier. (The `category` filter smartbin-be still honours is on
 * `/public/faqs`, for cached public-site clients — not on this admin surface.)
 */

/** Payload accepted by POST/PATCH `/cms/faqs`. */
export interface CmsFaqPayload {
  order: number;
  question: string;
  answer: string;
  type: FaqType;
  status: FaqStatus;
}

/** Raw shape returned by the backend (dates are ISO strings). */
interface CmsFaqResponse {
  id: string;
  order: number;
  question: string;
  answer: string;
  type: FaqType;
  status: FaqStatus;
  updatedAt: string;
  version: number;
}

function toCmsFaq(raw: CmsFaqResponse): CmsFaq {
  return {
    id: raw.id,
    order: raw.order,
    question: raw.question,
    answer: raw.answer,
    // Through `resolveFaqType` rather than a bare cast: a value the backend
    // adds to its enum before this client knows about it then lands somewhere
    // instead of reaching the screens as a `FaqType` that is not one — which
    // took the whole list render down with an `undefined` label lookup.
    type: resolveFaqType(raw.type),
    status: raw.status,
    // Kept as the backend's full ISO timestamp, not truncated to a date — use
    // `formatCmsUpdatedAt` wherever this is displayed.
    updatedAt: raw.updatedAt ?? "",
    version: raw.version,
  };
}

export async function listFaqsApi(): Promise<CmsFaq[]> {
  const res = await authenticatedFetch("/cms/faqs");
  const raw = await unwrap<CmsFaqResponse[]>(res, "Failed to load FAQs");
  return raw.map(toCmsFaq);
}

export async function createFaqApi(payload: CmsFaqPayload): Promise<CmsFaq> {
  const res = await authenticatedFetch("/cms/faqs", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  const raw = await unwrap<CmsFaqResponse>(res, "Failed to create FAQ");
  return toCmsFaq(raw);
}

/**
 * Patch only the submitted fields — an omitted one is left unchanged.
 *
 * `version` is the version the *screen* loaded this FAQ at, captured when the
 * form or dialog opened rather than read back off a refreshed list. That is
 * what makes a rejected save stay rejected: after a 409 the list resyncs to
 * the newer record, and a retry sending that newer version would sail through
 * the backend's check carrying the same stale text the conflict just stopped.
 */
export async function updateFaqApi(
  id: string,
  payload: Partial<CmsFaqPayload> & { version: number },
): Promise<CmsFaq> {
  const res = await authenticatedFetch(`/cms/faqs/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  const raw = await unwrapVersioned<CmsFaqResponse>(
    res,
    "Failed to update FAQ",
  );
  return toCmsFaq(raw);
}

/**
 * The backend answers a delete with 409 for two distinct reasons: the FAQ is
 * still featured by CMS content (so content is never left pointing at a
 * missing record), or `version` has moved on since the list was loaded. Both
 * come back as `CmsConflictError` carrying the backend's own message, which
 * names the problem far better than a generic "could not delete" would, and
 * both call for the same thing from the admin: look at the current state
 * before trying again.
 */
export async function deleteFaqApi(id: string, version: number): Promise<void> {
  const res = await authenticatedFetch(`/cms/faqs/${id}?version=${version}`, {
    method: "DELETE",
  });
  await expectVersionedDelete(res, "Failed to delete FAQ");
}
