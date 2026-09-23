import { type CardItem, serializeCards } from "../schema/pageContentSchema";

/**
 * Default copy for every section of the public website Contact page, mirrored
 * from `smartbin-fe/src/components/public_web/contact/*`. The CMS editor
 * overlays the section being edited (and any saved sibling sections) on top of
 * these values so the preview always shows a complete page, exactly as a
 * visitor sees it today.
 */

export const CONTACT_HERO_DEFAULTS = {
  eyebrow: "Contact Us",
  title: "Get in Touch",
  body: "Have questions about Smart Bin solutions? We're here to help. Contact our team for product inquiries, support, or partnership opportunities.",
};

export const CONTACT_INFO_DEFAULTS = {
  phone: "+855 12 345 678",
  location: "Phnom Penh, Cambodia",
  hours: "Mon-Fri: 8AM - 5PM",
};

/**
 * The fixed part of each contact-info card: its icon, title and the small
 * caption under the value. Only the value itself is CMS-edited (the `field`
 * key below, or a fixed `value` for the FAQs card, which is a link to the FAQ
 * page rather than a piece of contact information).
 */
export const CONTACT_INFO_CARDS: {
  icon: string;
  title: string;
  /** Which `info` field supplies this card's value, if any. */
  field?: keyof typeof CONTACT_INFO_DEFAULTS;
  /** Fixed value for cards with nothing to edit. */
  value?: string;
  description: string;
  /** Cards that link somewhere show the same call-to-action as the live site. */
  linkLabel?: string;
}[] = [
  {
    icon: "HelpCircle",
    title: "FAQs",
    value: "Browse common questions",
    description: "Find quick answers before reaching out",
    linkLabel: "View FAQs",
  },
  {
    icon: "Phone",
    title: "Phone",
    field: "phone",
    description: "Call us during business hours",
  },
  {
    icon: "MapPin",
    title: "Location",
    field: "location",
    description: "Our main office location",
  },
  {
    icon: "Clock",
    title: "Hours",
    field: "hours",
    description: "Business hours",
  },
];

export const CONTACT_DETAILS_DEFAULTS = {
  eyebrow: "Why Contact Us?",
  title: "Let's build something great together",
  body: "",
};

export const CONTACT_DETAILS_CARDS: CardItem[] = [
  {
    icon: "MessageSquare",
    title: "Product Inquiries",
    description:
      "Learn more about our Smart Bin products and find the right solution for your needs.",
  },
  {
    icon: "MapPin",
    title: "Installation Support",
    description:
      "Get assistance with deployment, setup, and integration of Smart Bin systems.",
  },
  {
    icon: "Clock",
    title: "Technical Support",
    description:
      "Our team is ready to help with any technical questions or issues.",
  },
];

/** Section keys of the Contact page, in the order they appear on the site. */
export const CONTACT_SECTION_ORDER = ["hero", "info", "details"] as const;

export type ContactSectionKey = (typeof CONTACT_SECTION_ORDER)[number];

/**
 * Default value for every editable field of every Contact section, keyed by the
 * `pageContentSchema` field keys. Used as the ghost placeholder in the Contact
 * page editor, so a blank field visibly falls back to the current site text.
 */
export const CONTACT_SECTION_FIELD_DEFAULTS: Record<
  ContactSectionKey,
  Record<string, string>
> = {
  hero: { ...CONTACT_HERO_DEFAULTS },
  info: { ...CONTACT_INFO_DEFAULTS },
  details: {
    ...CONTACT_DETAILS_DEFAULTS,
    cards: serializeCards(CONTACT_DETAILS_CARDS),
  },
};
