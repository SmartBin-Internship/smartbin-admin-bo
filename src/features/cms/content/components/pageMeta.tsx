import {
  Home,
  Info,
  Mail,
  Package,
  FileText,
  type LucideIcon,
} from "lucide-react";

import type { PublishPage } from "../types/content.type";

export interface PageMeta {
  label: string;
  description: string;
  icon: LucideIcon;
  /** Tailwind classes for the icon chip (bg + text). */
  chip: string;
  /** Tailwind classes for the soft gradient used on card previews. */
  gradient: string;
  /** Tailwind ring/border accent colour. */
  accent: string;
}

const DEFAULT_META: PageMeta = {
  label: "Other",
  description: "Standalone sections",
  icon: FileText,
  chip: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  gradient:
    "from-slate-50 via-white to-slate-100 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800",
  accent: "text-slate-500 dark:text-slate-400",
};

export const PAGE_META: Record<PublishPage, PageMeta> = {
  home: {
    label: "Home",
    description: "Landing page hero, highlights and calls to action",
    icon: Home,
    chip: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
    gradient:
      "from-emerald-50 via-white to-teal-50 dark:from-emerald-950/40 dark:via-slate-900 dark:to-slate-900",
    accent: "text-emerald-600 dark:text-emerald-400",
  },
  about: {
    label: "About",
    description: "Company story, mission and how Smart Bin works",
    icon: Info,
    chip: "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300",
    gradient:
      "from-blue-50 via-white to-sky-50 dark:from-blue-950/40 dark:via-slate-900 dark:to-slate-900",
    accent: "text-blue-600 dark:text-blue-400",
  },
  contact: {
    label: "Contact",
    description: "Contact details, office hours and enquiry form copy",
    icon: Mail,
    chip: "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300",
    gradient:
      "from-violet-50 via-white to-fuchsia-50 dark:from-violet-950/40 dark:via-slate-900 dark:to-slate-900",
    accent: "text-violet-600 dark:text-violet-400",
  },
  products: {
    label: "Products",
    description: "Products listing intro and shared product detail copy",
    icon: Package,
    chip: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
    gradient:
      "from-amber-50 via-white to-orange-50 dark:from-amber-950/40 dark:via-slate-900 dark:to-slate-900",
    accent: "text-amber-600 dark:text-amber-400",
  },
};

export function getPageMeta(page: string): PageMeta {
  return PAGE_META[page as PublishPage] ?? DEFAULT_META;
}

export const PAGE_ORDER: PublishPage[] = [
  "home",
  "about",
  "contact",
  "products",
];
