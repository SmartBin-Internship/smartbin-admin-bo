import { type CardItem, serializeCards } from "../schema/pageContentSchema";

/**
 * Default copy for every section of the public website About page, mirrored
 * from `smartbin-fe/src/components/public_web/about/*`. The About editor shows
 * these as ghost placeholders and the preview falls back to them, so a blank
 * field visibly means "what visitors see today".
 */

export const ABOUT_HERO_DEFAULTS = {
  eyebrow: "About SmartBin",
  title:
    "Building smarter and cleaner cities with connected waste intelligence",
  body: "SmartBin brings sensors, live data, and actionable insights together so teams can monitor waste more effectively and respond faster.",
};

export const ABOUT_WHAT_IS_DEFAULTS = {
  eyebrow: "What is SmartBin?",
  title: "Waste operations you can actually see",
  body: "SmartBin combines connected sensors, communication networks, and a digital platform so operators know what is happening at every bin and can act with confidence — resulting in better planning and cleaner public spaces.",
};

export const ABOUT_STEPS: CardItem[] = [
  {
    icon: "Radio",
    title: "Sense",
    description: "Sensors inside each bin measure fill level in real time.",
  },
  {
    icon: "Wifi",
    title: "Connect",
    description: "Readings are sent securely to the SmartBin platform.",
  },
  {
    icon: "BarChart3",
    title: "Act",
    description:
      "Teams see which bins need service and plan collection before overflow.",
  },
];

export const ABOUT_WHY_DEFAULTS = {
  eyebrow: "Why it matters",
  title: "Practical benefits for cities and teams",
  vision:
    "To contribute to cleaner, smarter, and more sustainable cities through connected waste management technology.",
  mission:
    "To provide smart technology that helps organizations monitor waste more effectively, improve collection management, and make better use of data.",
};

export const ABOUT_BENEFITS: CardItem[] = [
  {
    icon: "Activity",
    title: "Real-time monitoring",
    description: "Know every bin's fill level without a site visit.",
  },
  {
    icon: "Truck",
    title: "Smarter collection",
    description: "Service the bins that need it, skip the ones that don't.",
  },
  {
    icon: "BarChart3",
    title: "Data-driven decisions",
    description: "Use fill history to plan routes, capacity, and placement.",
  },
  {
    icon: "Leaf",
    title: "Cleaner cities",
    description: "Prevent overflow and keep public spaces clean.",
  },
];

export const ABOUT_CTA_DEFAULTS = {
  title: "See SmartBin in action",
  body: "Check live bin status across the network, or talk to our team about bringing SmartBin to your city or organization.",
};

/** Section keys of the About page, in the order they appear on the site. */
export const ABOUT_SECTION_ORDER = ["hero", "whatIs", "why", "cta"] as const;

export type AboutSectionKey = (typeof ABOUT_SECTION_ORDER)[number];

/**
 * Default value for every editable field of every About section, keyed by the
 * `pageContentSchema` field keys. Images have no default here: the site's
 * fallback images are bundled into `smartbin-fe`, not the Media Library.
 */
export const ABOUT_SECTION_FIELD_DEFAULTS: Record<
  AboutSectionKey,
  Record<string, string>
> = {
  hero: { ...ABOUT_HERO_DEFAULTS },
  whatIs: { ...ABOUT_WHAT_IS_DEFAULTS, steps: serializeCards(ABOUT_STEPS) },
  why: { ...ABOUT_WHY_DEFAULTS, cards: serializeCards(ABOUT_BENEFITS) },
  cta: { ...ABOUT_CTA_DEFAULTS },
};
