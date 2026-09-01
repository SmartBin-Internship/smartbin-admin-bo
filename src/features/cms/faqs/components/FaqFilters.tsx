"use client";

import { Search } from "lucide-react";
import type { FaqCategory, FaqStatus } from "../types/faq.types";

interface FaqFiltersProps {
  search: string;
  category: FaqCategory | "all";
  status: FaqStatus | "all";
  onSearchChange: (value: string) => void;
  onCategoryChange: (value: FaqCategory | "all") => void;
  onStatusChange: (value: FaqStatus | "all") => void;
}

const categories: Array<FaqCategory> = [
  "General",
  "SmartBin Usage",
  "Collection",
  "Billing",
  "Troubleshooting",
];

export default function FaqFilters({
  search,
  category,
  status,
  onSearchChange,
  onCategoryChange,
  onStatusChange,
}: FaqFiltersProps) {
  return (
    <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-950 md:grid-cols-3">
      <label className="relative block">
        <span className="sr-only">Search FAQs</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search questions or answers"
          className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-50"
        />
      </label>

      <select
        value={category}
        onChange={(event) =>
          onCategoryChange(event.target.value as FaqCategory | "all")
        }
        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-50"
        aria-label="Filter by category"
      >
        <option value="all">All Categories</option>
        {categories.map((item) => (
          <option key={item} value={item}>
            {item}
          </option>
        ))}
      </select>

      <select
        value={status}
        onChange={(event) =>
          onStatusChange(event.target.value as FaqStatus | "all")
        }
        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-50"
        aria-label="Filter by status"
      >
        <option value="all">All Statuses</option>
        <option value="draft">Draft</option>
        <option value="published">Published</option>
        <option value="unpublished">Unpublished</option>
      </select>
    </div>
  );
}
