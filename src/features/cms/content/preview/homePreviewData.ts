import { BatteryCharging, Radio, Trash2, type LucideIcon } from "lucide-react";
import { type CardItem, serializeCards } from "../schema/pageContentSchema";

/**
 * Default copy for every section of the public website Home page, mirrored from
 * `smartbin-fe/src/components/public_web/home/*`. The CMS editor overlays the
 * section currently being edited (and any saved sibling sections) on top of
 * these values so the preview always shows a complete page.
 */

export const HOME_HERO_DEFAULTS = {
  eyebrow: "Smart Bin Management",
  title: "Cleaner, smarter flows.",
  subtitle:
    "Smart Bin connects every collection point with live monitoring, predictive insights, and efficient service planning for modern cities.",
};

/**
 * Hero highlight stats: the first two are pulled live from
 * `fetchPlatformStats()` (see HomePagePreview) rather than edited in the CMS
 * form, and show "—" only while that request is loading or if it fails. The
 * third (24/7 alerting) is static on the public site too.
 */
export const HOME_HERO_STAT_FALLBACKS: { value: string; label: string }[] = [
  { value: "—", label: "Smart bins registered" },
  { value: "—", label: "Waste collected (last 30 days)" },
  { value: "24/7", label: "Real-time bin alerts" },
];

export const HOME_OVERVIEW_DEFAULTS = {
  eyebrow: "Why SmartBin",
  title: "A connected ecosystem for cleaner, smarter communities",
  body: "SmartBin brings together live sensor data, intelligent alerts, and actionable reporting so cities and teams can manage waste with confidence.",
};

export const HOME_OVERVIEW_HIGHLIGHTS: CardItem[] = [
  {
    icon: "ShieldCheck",
    title: "Reliable monitoring",
    description:
      "Track bin status continuously and detect issues before they become service disruptions.",
  },
  {
    icon: "Gauge",
    title: "Faster operations",
    description:
      "Optimize collection routes with clear fill-level data and real-time system insights.",
  },
  {
    icon: "Smartphone",
    title: "Mobile-ready access",
    description:
      "Monitor every station and alert from any device, keeping your team connected on the move.",
  },
  {
    icon: "Leaf",
    title: "Greener impact",
    description:
      "Improve sustainability with smarter scheduling, reduced overflow, and cleaner neighborhoods.",
  },
];

export const HOME_NEW_ARRIVAL_DEFAULTS = {
  title: "Fresh smart waste solutions for modern cities",
  body: "Explore the latest smart bin innovations built to improve monitoring, reduce overflow, and support cleaner neighborhoods.",
};

export const HOME_NEW_ARRIVALS: {
  icon: LucideIcon;
  title: string;
  description: string;
}[] = [
  {
    icon: Radio,
    title: "AI Sensor Kit",
    description:
      "Next-gen fill-level sensing with instant alerts and long battery life.",
  },
  {
    icon: BatteryCharging,
    title: "Solar Smart Unit",
    description:
      "Low-power bin hardware designed for continuous operation with clean energy.",
  },
  {
    icon: Trash2,
    title: "Compact Collection Bin",
    description:
      "A modern design that supports urban spaces while maximizing capacity.",
  },
];

export const HOME_FEATURE_DEFAULTS = {
  title: "SmartBin: Revolutionizing Waste Management",
  body: "Discover the innovative features of SmartBin that are transforming waste management practices.",
};

export const HOME_FEATURES: CardItem[] = [
  {
    icon: "Radio",
    title: "Real-Time Monitoring",
    description:
      "SmartBin provides real-time monitoring of waste levels, enabling efficient collection and management.",
  },
  {
    icon: "BarChart3",
    title: "Data Analytics",
    description:
      "Leverage data-driven insights to optimize waste collection routes and improve operational efficiency.",
  },
  {
    icon: "MapPin",
    title: "Live Map Tracking",
    description:
      "View every bin's location and fill status on an interactive map for smarter route planning.",
  },
  {
    icon: "Bell",
    title: "Smart Alerts",
    description:
      "Get automatic notifications when bins approach capacity, so nothing overflows unnoticed.",
  },
  {
    icon: "Leaf",
    title: "Sustainable Design",
    description:
      "Solar-powered units and low-energy sensors reduce environmental impact and maintenance costs.",
  },
  {
    icon: "Clock",
    title: "24/7 Uptime",
    description:
      "Continuous connectivity keeps your waste management data live and accessible around the clock.",
  },
];

export const HOME_FAQ_DEFAULTS = {
  title: "Questions before you get started?",
  subtitle:
    "Here are a few quick answers about Smart Bin. Explore all FAQs or contact our team when you are ready.",
};

export const HOME_FAQ_QUESTIONS = [
  {
    question: "What is a Smart Bin?",
    answer:
      "A connected waste-management solution that helps teams monitor capacity and plan collections more efficiently.",
  },
  {
    question: "Can Smart Bin work for my location?",
    answer:
      "Yes. We support offices, schools, public spaces, commercial areas, and other locations with tailored solutions.",
  },
  {
    question: "Do you provide installation and support?",
    answer:
      "Our team can help with deployment, setup, integration, and ongoing technical questions.",
  },
];

/** Section keys of the Home page, in the order they appear on the site. */
export const HOME_SECTION_ORDER = [
  "hero",
  "overview",
  "newArrival",
  "feature",
  "faq",
] as const;

export type HomeSectionKey = (typeof HOME_SECTION_ORDER)[number];

/**
 * Default value for every editable field of every Home section, keyed by the
 * `pageContentSchema` field keys. Used to pre-fill the Home page editor form so
 * it never opens blank.
 */
export const HOME_SECTION_FIELD_DEFAULTS: Record<
  HomeSectionKey,
  Record<string, string>
> = {
  hero: { ...HOME_HERO_DEFAULTS },
  overview: {
    ...HOME_OVERVIEW_DEFAULTS,
    cards: serializeCards(HOME_OVERVIEW_HIGHLIGHTS),
  },
  newArrival: { ...HOME_NEW_ARRIVAL_DEFAULTS },
  feature: {
    ...HOME_FEATURE_DEFAULTS,
    cards: serializeCards(HOME_FEATURES),
  },
  faq: { ...HOME_FAQ_DEFAULTS },
};
