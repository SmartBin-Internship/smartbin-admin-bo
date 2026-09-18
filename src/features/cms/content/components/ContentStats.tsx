"use client";

import {
  Layers,
  CheckCircle2,
  PencilLine,
  EyeOff,
  type LucideIcon,
} from "lucide-react";

import type { CmsContent, ContentStatus } from "../types/content.type";

interface ContentStatsProps {
  contents: CmsContent[];
  activeStatus: ContentStatus | "all";
  onStatusChange: (value: ContentStatus | "all") => void;
}

interface StatConfig {
  key: ContentStatus | "all";
  label: string;
  hint: string;
  icon: LucideIcon;
  /** icon chip colours */
  chip: string;
  /** ring colour when the card is the active filter */
  ring: string;
}

const STAT_CONFIG: StatConfig[] = [
  {
    key: "all",
    label: "Total sections",
    hint: "Everything on the site",
    icon: Layers,
    chip: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
    ring: "ring-slate-400 dark:ring-slate-500",
  },
  {
    key: "published",
    label: "Published",
    hint: "Live for visitors",
    icon: CheckCircle2,
    chip: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
    ring: "ring-emerald-500",
  },
  {
    key: "draft",
    label: "Draft",
    hint: "Not visible yet",
    icon: PencilLine,
    chip: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
    ring: "ring-amber-500",
  },
  {
    key: "unpublished",
    label: "Unpublished",
    hint: "Pulled from the site",
    icon: EyeOff,
    chip: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
    ring: "ring-rose-500",
  },
];

export default function ContentStats({
  contents,
  activeStatus,
  onStatusChange,
}: ContentStatsProps) {
  const counts: Record<ContentStatus | "all", number> = {
    all: contents.length,
    published: contents.filter((item) => item.status === "published").length,
    draft: contents.filter((item) => item.status === "draft").length,
    unpublished: contents.filter((item) => item.status === "unpublished")
      .length,
  };

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {STAT_CONFIG.map((stat) => {
        const isActive = activeStatus === stat.key;
        const Icon = stat.icon;

        return (
          <button
            key={stat.key}
            type="button"
            aria-pressed={isActive}
            onClick={() =>
              onStatusChange(isActive && stat.key !== "all" ? "all" : stat.key)
            }
            className={`group flex items-center gap-4 rounded-2xl border bg-white/90 p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:bg-slate-900/70 dark:focus-visible:ring-offset-slate-950 ${
              isActive
                ? `border-transparent ring-2 ${stat.ring}`
                : "border-slate-200 dark:border-slate-800"
            }`}
          >
            <span
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${stat.chip}`}
            >
              <Icon className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-2xl font-bold leading-none text-slate-900 dark:text-slate-50">
                {counts[stat.key]}
              </span>
              <span className="mt-1 block truncate text-sm font-medium text-slate-700 dark:text-slate-200">
                {stat.label}
              </span>
              <span className="block truncate text-xs text-slate-400 dark:text-slate-500">
                {isActive && stat.key !== "all"
                  ? "Tap to clear filter"
                  : stat.hint}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
