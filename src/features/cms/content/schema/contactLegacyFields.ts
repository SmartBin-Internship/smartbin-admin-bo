import type { CmsContent } from "../types/content.type";

/**
 * The Contact page's retired field shape, and how it maps onto the current one.
 *
 * Before the unified Contact editor, the `details` section was labelled
 * "Contact Details" and held the contact information itself —
 * `address` / `phone` / `email` / `hours`. The current schema splits that in
 * two: the contact information moved to the `info` section (the phone,
 * location and office-hours cards the public page renders), and `details`
 * became "Why Contact Us" — an eyebrow, heading, intro and support cards.
 *
 * A record written under the old shape is still out there: the released build
 * kept CMS content in localStorage, and `legacyCmsMigration` imports those
 * blobs into the backend verbatim, unknown field keys included. Once such a
 * record is loaded by the new editor, none of its four field keys belong to
 * the `details` schema any more, so nothing shows them and a save would
 * rebuild `fields` without them. This module is what moves those values to
 * where the site reads them before that can happen.
 */

/** The field keys the retired "Contact Details" section stored. */
export const LEGACY_CONTACT_DETAIL_FIELDS = [
  "address",
  "phone",
  "email",
  "hours",
] as const;

/**
 * Which `info` field each legacy `details` value belongs to now.
 *
 * `email` is deliberately absent: the live Contact page has no email card —
 * the address visitors write to is the `mailto:` built into the enquiry form —
 * so there is no field to move it to. It is reported as stranded instead of
 * being dropped, and the save path keeps it on the record (see
 * `preserveUnknownFields`) so the admin can still read it off the API and
 * decide what to do with it.
 */
const LEGACY_DETAIL_TO_INFO_FIELD: Record<string, string> = {
  address: "location",
  phone: "phone",
  hours: "hours",
};

/** Human names for the legacy keys, used in the editor's migration notice. */
const LEGACY_FIELD_LABELS: Record<string, string> = {
  address: "Address",
  phone: "Phone",
  email: "Email",
  hours: "Office hours",
};

export interface LegacyContactMigration {
  /** `info` field values recovered from the legacy record, keyed by field key. */
  infoValues: Record<string, string>;
  /** Labels of the values moved into the Contact Info Cards section. */
  moved: string[];
  /** Labels of legacy values with no field to move to — kept, but not shown. */
  stranded: string[];
}

const EMPTY_MIGRATION: LegacyContactMigration = {
  infoValues: {},
  moved: [],
  stranded: [],
};

function contactSection(saved: CmsContent[], sectionKey: string) {
  return saved.find(
    (item) =>
      item.page === "contact" &&
      item.type === "page" &&
      item.sectionKey === sectionKey,
  );
}

/**
 * Work out which of a legacy `details` record's contact fields still need to
 * be carried over to the `info` section.
 *
 * A value is only carried when `info` has nothing of its own for that field:
 * whatever an admin has since typed into the current editor wins over a value
 * left behind by the old one. That makes the plan idempotent — once the
 * recovered values have been saved onto `info`, running it again finds nothing
 * to do.
 */
export function planLegacyContactMigration(
  saved: CmsContent[],
): LegacyContactMigration {
  const legacyFields = contactSection(saved, "details")?.fields;
  if (!legacyFields) return EMPTY_MIGRATION;

  const infoFields = contactSection(saved, "info")?.fields ?? {};

  const infoValues: Record<string, string> = {};
  const moved: string[] = [];
  const stranded: string[] = [];

  for (const key of LEGACY_CONTACT_DETAIL_FIELDS) {
    const value = (legacyFields[key] ?? "").trim();
    if (!value) continue;

    const target = LEGACY_DETAIL_TO_INFO_FIELD[key];
    if (!target) {
      stranded.push(LEGACY_FIELD_LABELS[key]);
      continue;
    }

    if ((infoFields[target] ?? "").trim()) continue;

    infoValues[target] = value;
    moved.push(LEGACY_FIELD_LABELS[key]);
  }

  return { infoValues, moved, stranded };
}

/**
 * The stored field values for `sectionKey` that the current schema has no
 * input for, so a save can write them back instead of deleting them.
 *
 * The editor can only rebuild `fields` from the fields it renders. Anything a
 * previous schema wrote is invisible to it, and dropping it would destroy
 * authored copy on the first save of an unrelated heading — which is exactly
 * what happens to a legacy Contact record's `email`, and to any field a future
 * schema change retires. Carrying the unknown keys through costs a few bytes
 * on a record the public site already ignores, and keeps the values readable
 * until someone decides where they belong.
 */
export function preserveUnknownFields(
  stored: Record<string, string> | undefined,
  schemaFieldKeys: string[],
): Record<string, string> {
  if (!stored) return {};

  const known = new Set(schemaFieldKeys);
  return Object.fromEntries(
    Object.entries(stored).filter(
      ([key, value]) => !known.has(key) && (value ?? "").trim(),
    ),
  );
}
