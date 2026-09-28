import type { PublishPage } from "../types/content.type";

export type ContentFieldType =
  "text" | "textarea" | "image" | "gallery" | "products" | "faqs" | "cards";

/** Separator used to store a `gallery` field's media references in one string. */
export const GALLERY_SEPARATOR = "|";

/** Split a stored `gallery` field value into its individual media references. */
export function parseGallery(value: string | undefined): string[] {
  return (value ?? "")
    .split(GALLERY_SEPARATOR)
    .map((entry) => entry.trim())
    .filter(Boolean);
}

/** Join media references back into a single `gallery` field value. */
export function serializeGallery(references: string[]): string {
  return references.filter(Boolean).join(GALLERY_SEPARATOR);
}

/** One icon + title + description card, e.g. a Home page highlight/feature card. */
export interface CardItem {
  /** Name of a `lucide-react` icon (see `iconLibrary.ts`). */
  icon: string;
  title: string;
  description: string;
}

/** Parse a stored `cards` field value (JSON) into a list of cards. */
export function parseCards(value: string | undefined): CardItem[] {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((entry): entry is Record<string, unknown> =>
        Boolean(entry && typeof entry === "object"),
      )
      .map((entry) => ({
        icon: typeof entry.icon === "string" ? entry.icon : "",
        title: typeof entry.title === "string" ? entry.title : "",
        description:
          typeof entry.description === "string" ? entry.description : "",
      }));
  } catch {
    return [];
  }
}

/** Serialize a list of cards back into a single `cards` field value (JSON). */
export function serializeCards(cards: CardItem[]): string {
  return JSON.stringify(cards);
}

export interface ContentFieldSchema {
  key: string;
  label: string;
  type: ContentFieldType;
  required?: boolean;
  placeholder?: string;
  help?: string;
  /** Optional sub-heading the editor groups consecutive fields under. */
  group?: string;
  /** Preferred column span in the editor's field grid. Defaults to "full". */
  width?: "full" | "half" | "third";
}

export interface PageSectionSchema {
  key: string;
  label: string;
  description?: string;
  fields: ContentFieldSchema[];
}

export const PAGE_LABELS: Record<PublishPage, string> = {
  home: "Home",
  about: "About",
  contact: "Contact",
  products: "Products",
};

// Reusable field groups -------------------------------------------------------

const titleBody = (titleLabel = "Title"): ContentFieldSchema[] => [
  { key: "title", label: titleLabel, type: "text", required: true },
  { key: "body", label: "Body", type: "textarea" },
];

// Schema --------------------------------------------------------------------

export const PAGE_CONTENT_SCHEMA: Record<PublishPage, PageSectionSchema[]> = {
  home: [
    {
      key: "hero",
      label: "Hero / Banner",
      description: "Top banner with headline, slideshow and live stats.",
      fields: [
        {
          key: "eyebrow",
          label: "Eyebrow",
          type: "text",
          placeholder: "Smart Bin Management",
          group: "Headline",
          width: "half",
        },
        {
          key: "title",
          label: "Headline",
          type: "text",
          required: true,
          group: "Headline",
          width: "full",
        },
        {
          key: "subtitle",
          label: "Subtitle",
          type: "textarea",
          group: "Headline",
          width: "full",
        },
        {
          key: "slides",
          label: "Slide images",
          type: "gallery",
          help: "Add one or more images for the hero carousel. They rotate automatically.",
          group: "Slideshow",
          width: "full",
        },
      ],
    },
    {
      key: "overview",
      label: "Overview",
      description: "Why-SmartBin intro block with the highlight cards.",
      fields: [
        { key: "eyebrow", label: "Eyebrow", type: "text", width: "half" },
        {
          key: "title",
          label: "Title",
          type: "text",
          required: true,
          width: "full",
        },
        { key: "body", label: "Body", type: "textarea", width: "full" },
        {
          key: "cards",
          label: "Highlight cards",
          type: "cards",
          width: "full",
          help: "Shown next to the overview text. Add, edit, reorder, or remove cards and pick an icon for each.",
        },
      ],
    },
    {
      key: "newArrival",
      label: "New Arrival",
      description: "Heading and intro for the latest-products strip.",
      fields: [
        ...titleBody(),
        {
          key: "products",
          label: "Featured products",
          type: "products",
          help: "Pick up to 3 products to feature here. Leave empty to automatically show the newest published products.",
        },
      ],
    },
    {
      key: "feature",
      label: "Feature",
      description: "Heading and intro for the features grid.",
      fields: [
        ...titleBody(),
        {
          key: "cards",
          label: "Feature cards",
          type: "cards",
          help: "Shown in the features grid. Add, edit, reorder, or remove cards and pick an icon for each.",
        },
      ],
    },
    {
      key: "faq",
      label: "FAQ",
      description: "Heading and intro for the questions block.",
      fields: [
        { key: "title", label: "Title", type: "text", required: true },
        { key: "subtitle", label: "Subtitle", type: "textarea" },
        {
          key: "faqs",
          label: "Featured FAQs",
          type: "faqs",
          help: "Pick up to 3 published FAQs to feature here. Leave empty to automatically show the first published FAQs in order.",
        },
      ],
    },
  ],
  // Mirrors the four sections the public About page renders (see
  // `smartbin-fe/src/pages/public_web/About/page.tsx`). The page used to list
  // problems / objectives / focus / benefits / organization / support /
  // summary sections too, but the site never showed them, so copy typed into
  // them never reached a visitor. Buttons are navigation, not copy, and stay
  // fixed on the site.
  about: [
    {
      key: "hero",
      label: "Hero",
      description: "Top banner with the headline, intro and banner image.",
      fields: [
        {
          key: "eyebrow",
          label: "Eyebrow",
          type: "text",
          placeholder: "About SmartBin",
          width: "half",
        },
        { key: "title", label: "Headline", type: "text", required: true },
        { key: "body", label: "Intro", type: "textarea" },
        { key: "image", label: "Banner image", type: "image" },
      ],
    },
    {
      key: "whatIs",
      label: "What is SmartBin + How it works",
      description:
        "Short explanation of the product, the numbered steps, and the product photo.",
      fields: [
        { key: "eyebrow", label: "Eyebrow", type: "text", width: "half" },
        { key: "title", label: "Title", type: "text", required: true },
        { key: "body", label: "Body", type: "textarea" },
        {
          key: "steps",
          label: "How-it-works steps",
          type: "cards",
          help: "Shown as a numbered list under the body. Keep it to 3–4 short steps.",
        },
        { key: "image", label: "Product image", type: "image" },
      ],
    },
    {
      key: "why",
      label: "Why it matters",
      description: "Vision, mission and the benefit cards beside them.",
      fields: [
        { key: "eyebrow", label: "Eyebrow", type: "text", width: "half" },
        { key: "title", label: "Title", type: "text", required: true },
        { key: "vision", label: "Vision", type: "textarea" },
        { key: "mission", label: "Mission", type: "textarea" },
        {
          key: "cards",
          label: "Benefit cards",
          type: "cards",
          help: "Shown next to the vision and mission. Four cards fill the grid best.",
        },
      ],
    },
    {
      key: "cta",
      label: "Call to Action",
      description:
        "Closing banner. Its two buttons (live map, contact) are fixed.",
      fields: [
        { key: "title", label: "Title", type: "text", required: true },
        { key: "body", label: "Body", type: "textarea" },
      ],
    },
  ],
  // Mirrors what the public Contact page actually renders (see
  // `smartbin-fe/src/pages/public_web/Contact/page.tsx`): the hero banner, the
  // row of contact-info cards, and the "Why Contact Us?" block. Sections the
  // page does not render are deliberately absent — copy typed into them would
  // never reach a visitor.
  contact: [
    {
      key: "hero",
      label: "Hero",
      description: "Top banner with the eyebrow, headline and intro paragraph.",
      fields: [
        {
          key: "eyebrow",
          label: "Eyebrow",
          type: "text",
          placeholder: "Contact Us",
          width: "half",
        },
        { key: "title", label: "Headline", type: "text", required: true },
        { key: "body", label: "Intro", type: "textarea" },
      ],
    },
    {
      key: "info",
      label: "Contact Info Cards",
      description:
        "The phone, location and office-hours cards under the banner. The FAQs card links to the FAQ page and is not editable.",
      fields: [
        { key: "phone", label: "Phone", type: "text", width: "half" },
        { key: "location", label: "Location", type: "text", width: "half" },
        { key: "hours", label: "Office hours", type: "text", width: "half" },
      ],
    },
    {
      key: "details",
      label: "Why Contact Us",
      description: "Heading, intro and the three support cards below it.",
      fields: [
        {
          key: "eyebrow",
          label: "Eyebrow",
          type: "text",
          placeholder: "Why Contact Us?",
          width: "half",
        },
        { key: "title", label: "Heading", type: "text", required: true },
        { key: "body", label: "Intro", type: "textarea" },
        {
          key: "cards",
          label: "Support cards",
          type: "cards",
          help: "Shown under the heading. Add, edit, reorder, or remove cards and pick an icon for each.",
        },
      ],
    },
  ],
  products: [
    {
      key: "hero",
      label: "Hero",
      description: "Heading and intro shown above the products listing.",
      fields: [
        { key: "eyebrow", label: "Eyebrow", type: "text", width: "half" },
        { key: "title", label: "Headline", type: "text", required: true },
        { key: "body", label: "Subtitle", type: "textarea" },
      ],
    },
    {
      key: "productDetail",
      label: "Product Detail",
      description:
        "Shared heading and intro text shown on every product detail page. Product-specific fields (images, specs, features…) are edited per product in Products.",
      fields: [
        { key: "title", label: "Section title", type: "text", required: true },
        { key: "body", label: "Section intro", type: "textarea" },
      ],
    },
  ],
};

// Helpers -----------------------------------------------------------------

export function getPageSections(page: PublishPage): PageSectionSchema[] {
  return PAGE_CONTENT_SCHEMA[page] ?? [];
}

/**
 * Whether `page` has a defined section schema. False for a page value this
 * schema module doesn't (or no longer) know about — e.g. a page type the
 * backend still stores content for (it accepts a wider set of pages than
 * this admin UI currently exposes for editing) but that has no structured
 * fields here. Callers should fall back to a plain title/heading/body editor
 * for those records rather than deriving fields from a schema that isn't
 * there, which would collapse them to empty values.
 */
export function hasPageSchema(page: PublishPage | ""): boolean {
  return Boolean(page) && getPageSections(page as PublishPage).length > 0;
}

export function getSectionSchema(
  page: PublishPage | "",
  sectionKey: string | undefined,
): PageSectionSchema | undefined {
  if (!page || !sectionKey) return undefined;
  return getPageSections(page).find((section) => section.key === sectionKey);
}

export function getRequiredFieldKeys(
  page: PublishPage | "",
  sectionKey: string | undefined,
): string[] {
  const section = getSectionSchema(page, sectionKey);
  if (!section) return [];
  return section.fields
    .filter((field) => field.required)
    .map((field) => field.key);
}

export function derivePageContentTitle(
  page: PublishPage | "",
  sectionKey: string | undefined,
): string {
  if (!page) return "";
  const section = getSectionSchema(page, sectionKey);
  return section
    ? `${PAGE_LABELS[page]} — ${section.label}`
    : PAGE_LABELS[page];
}

/** The legacy top-level slots a section's fields collapse into. */
type SummarySlot = "heading" | "body" | "image";

/**
 * Which field of a section feeds each legacy slot, in preference order.
 *
 * Both directions of the mapping read these: `derivePageContentSummary`
 * collapses fields into heading/body/image, and `hydrateLegacySummaryFields`
 * puts a legacy record's heading/body/image back into the fields they came
 * from. Keeping one table means the round trip cannot drift — a section whose
 * heading is read from `title` is also written back to `title`.
 */
const SUMMARY_SLOT_FIELDS: Record<
  SummarySlot,
  ((field: ContentFieldSchema) => boolean)[]
> = {
  heading: [
    (field) => /title|headline|heading/i.test(field.key),
    (field) => field.type === "text",
  ],
  body: [
    (field) => field.type === "textarea",
    (field) => /subtitle|body|description/i.test(field.key),
  ],
  image: [
    (field) => field.type === "image",
    (field) => field.type === "gallery",
  ],
};

/**
 * Collapse the dynamic field values into the legacy heading/body/image
 * shape used by the list card, filters and ContentPreview.
 */
export function derivePageContentSummary(
  page: PublishPage | "",
  sectionKey: string | undefined,
  fields: Record<string, string> = {},
  // Legacy content saved before images lived in `fields` keeps its image on
  // the top-level `image`/`imageUrl` slot instead — fall back to that so it
  // isn't silently dropped from the preview/save just because no field
  // supplies one.
  fallbackImage = "",
): { heading: string; body: string; image: string } {
  const section = getSectionSchema(page, sectionKey);

  if (!section) {
    return {
      heading: fields.title ?? "",
      body: fields.body ?? fields.subtitle ?? "",
      image: fields.image || fallbackImage,
    };
  }

  const valueFor = (predicate: (field: ContentFieldSchema) => boolean) => {
    const field = section.fields.find(predicate);
    return field ? (fields[field.key] ?? "") : "";
  };

  /** The first candidate field for `slot` that actually holds a value. */
  const firstValue = (slot: SummarySlot) =>
    SUMMARY_SLOT_FIELDS[slot].map(valueFor).find(Boolean) ?? "";

  return {
    heading: firstValue("heading"),
    body: firstValue("body"),
    // An image slot holds one reference; a gallery holds several, of which
    // the summary shows the first.
    image:
      SUMMARY_SLOT_FIELDS.image
        .map((predicate) => parseGallery(valueFor(predicate))[0])
        .find(Boolean) ?? fallbackImage,
  };
}

/** The field a legacy slot's value belongs in, or `null` if the section has none. */
function slotFieldKey(
  section: PageSectionSchema,
  slot: SummarySlot,
): string | null {
  for (const predicate of SUMMARY_SLOT_FIELDS[slot]) {
    const field = section.fields.find(predicate);
    if (field) return field.key;
  }
  return null;
}

/**
 * Recover the authored copy of a record that predates structured `fields`.
 *
 * Content written by the released build — and imported from it by
 * `legacyCmsMigration` — keeps everything the admin typed on the top-level
 * `heading`/`body`/`image` slots, with no `fields` object at all. The editors
 * build their form state from `fields` alone, so such a record would open with
 * every input blank, and the first save would collapse those blanks back down
 * into `heading`/`body`/`image` and overwrite the original copy with nothing
 * (or, on the Home page, with the site defaults). Mapping the values back into
 * the fields they are derived from is what keeps that edit non-destructive:
 * the admin sees their own text, and saving rewrites exactly what they
 * changed.
 *
 * Only slots with something to recover are returned:
 *
 * - a slot whose field already holds a value is left alone — the structured
 *   value is the newer of the two, since it is what the summary was last
 *   derived *from*;
 * - a value equal to what `defaults` would produce carries no authoring. The
 *   Home editor stores only overrides and derives the summary from defaults
 *   plus those overrides, so an untouched section's `heading` is just the
 *   default text; hydrating it would turn a field that tracks the live site
 *   into a frozen copy of today's wording. Editors with no default layer
 *   (`ContentForm`) pass none and recover every non-empty slot.
 */
export function hydrateLegacySummaryFields(
  page: PublishPage | "",
  sectionKey: string | undefined,
  record: {
    heading?: string;
    body?: string;
    image?: string;
    imageUrl?: string;
    fields?: Record<string, string>;
  },
  defaults: Record<string, string> = {},
): Record<string, string> {
  const section = getSectionSchema(page, sectionKey);
  if (!section) return {};

  const storedFields = record.fields ?? {};
  const fromDefaults = derivePageContentSummary(page, sectionKey, defaults);
  const legacy: Record<SummarySlot, string> = {
    heading: record.heading ?? "",
    body: record.body ?? "",
    image: record.image || record.imageUrl || "",
  };

  const hydrated: Record<string, string> = {};

  for (const slot of ["heading", "body", "image"] as const) {
    const key = slotFieldKey(section, slot);
    if (!key) continue;
    if ((storedFields[key] ?? "").trim()) continue;

    const value = legacy[slot].trim();
    if (!value || value === fromDefaults[slot].trim()) continue;

    hydrated[key] = value;
  }

  return hydrated;
}
