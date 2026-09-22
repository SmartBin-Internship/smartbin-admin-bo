export type FaqStatus = "draft" | "published" | "unpublished";

/**
 * The kind of question an FAQ answers. Mirrors `CmsFaqType` in smartbin-be —
 * these are the wire values, so they must stay in sync with that enum or the
 * backend rejects the write with a 400.
 *
 * Single source of truth for the pickers and filters: previously each of
 * `FaqFilters`, `FaqFormModal` and `legacyCmsMigration` kept its own copy of the
 * list, which is how the retired `Billing`/`Troubleshooting` values survived in
 * the UI long after nothing used them.
 */
export const FAQ_TYPES = [
  "general",
  "products",
  "installation",
  "monitoring",
  "collection",
  "support",
] as const;

export type FaqType = (typeof FAQ_TYPES)[number];

/** Display text for a `FaqType`; the wire values themselves are lowercase. */
export const FAQ_TYPE_LABELS: Record<FaqType, string> = {
  general: "General",
  products: "Products",
  installation: "Installation",
  monitoring: "Monitoring",
  collection: "Collection",
  support: "Support",
};

/**
 * The retired `category` values mapped onto `FaqType`, matching the backend's
 * `ReplaceCmsFaqCategoryWithType` migration exactly.
 *
 * One path still meets these values: a legacy blob imported out of
 * localStorage. The migration rewrote the rows already in the database, and
 * the API speaks only `type` in both directions (see `cms.service`), so a
 * browser holding FAQs an admin never got as far as saving is the last place
 * the retired names survive.
 */
export const LEGACY_FAQ_CATEGORY_TO_TYPE: Record<string, FaqType> = {
  General: "general",
  "SmartBin Usage": "products",
  Collection: "collection",
  // No billing domain exists; support is the nearest surface that answers such
  // a question — the backend migration collapses both of these the same way.
  Billing: "support",
  Troubleshooting: "support",
};

/** The `type` this value denotes, or `general` if it denotes nothing we know. */
export function resolveFaqType(value: unknown): FaqType {
  if (typeof value !== "string") return "general";
  if ((FAQ_TYPES as readonly string[]).includes(value)) return value as FaqType;
  return LEGACY_FAQ_CATEGORY_TO_TYPE[value] ?? "general";
}

/**
 * Display text for a value that is *supposed* to be a `FaqType`.
 *
 * The screens used to index `FAQ_TYPE_LABELS` directly, which yields
 * `undefined` for anything unrecognised — harmless where the label is only
 * rendered, fatal in the search filter, which calls `.toLowerCase()` on it
 * inside the list's own `useMemo`. That throw unmounts the whole FAQ list, not
 * the one row, and only once someone types in the search box, so the list
 * looks healthy right up until it doesn't. A value we cannot classify is a
 * display problem; it should never be a blank page.
 */
export function faqTypeLabel(value: unknown): string {
  return FAQ_TYPE_LABELS[resolveFaqType(value)];
}

export interface CmsFaq {
  id: string;
  order: number;
  question: string;
  answer: string;
  type: FaqType;
  status: FaqStatus;
  updatedAt: string;
  /**
   * Optimistic-concurrency token. Every FAQ write sends the version its screen
   * loaded the record at, and the backend rejects it with a 409 if the row has
   * moved on — see `updateFaqApi`.
   */
  version: number;
}

export interface FaqFormValues {
  question: string;
  answer: string;
  type: FaqType | "";
  order: string;
}
