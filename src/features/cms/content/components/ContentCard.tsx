"use client";

import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { ArrowUpRight, Clock, ImageOff, Trash2 } from "lucide-react";

import type { CmsContent } from "../types/content.type";
import CmsStatusBadge from "../../shared/CmsStatusBadge";
import { getPageMeta } from "./pageMeta";
import { resolveMediaReference } from "../../media/data/mediaStore";

interface ContentCardProps {
  content: CmsContent;
  /** Omit to hide the delete action (e.g. while a delete is already pending). */
  onDelete?: (content: CmsContent) => void;
}

/** Pull a short human-readable snippet from the section's fields or body. */
function getSnippet(content: CmsContent): string {
  const fromFields = content.fields
    ? Object.values(content.fields).find(
        (value) => typeof value === "string" && value.trim().length > 12,
      )
    : undefined;

  return (content.body || content.heading || fromFields || "").trim();
}

export default function ContentCard({ content, onDelete }: ContentCardProps) {
  const meta = getPageMeta(content.page);
  const Icon = meta.icon;
  // `imageUrl` may be a `media:<id>` reference rather than a real URL — it
  // must be resolved through the Media Library before it can be used as an
  // <img> src. An unresolvable reference (e.g. the media was deleted) falls
  // back to the "no image" state instead of a broken image.
  const resolvedImageUrl = content.imageUrl
    ? resolveMediaReference(content.imageUrl)
    : null;
  const formattedDate = formatDistanceToNow(new Date(content.updatedAt), {
    addSuffix: true,
  });
  const snippet = getSnippet(content);
  const fieldCount = content.fields ? Object.keys(content.fields).length : 0;
  // Home, About and Contact sections open their unified whole-page editor,
  // pre-selected to the section that was clicked (otherwise it always lands on
  // the page's first section).
  const wholePageEditor =
    content.type === "page" &&
    (content.page === "home" ||
      content.page === "about" ||
      content.page === "contact")
      ? content.page
      : null;
  const editHref = wholePageEditor
    ? `/cms/content/${wholePageEditor}?section=${encodeURIComponent(content.sectionKey ?? "")}`
    : `/cms/content/${content.id}/edit`;

  return (
    <div className="group relative flex h-full flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-1 hover:border-slate-300 hover:shadow-xl dark:border-slate-800 dark:bg-slate-950 dark:hover:border-slate-700">
      {/* Covers the whole card so the entire surface is clickable, while
          leaving the delete button (a sibling, not a descendant) as its own
          separately clickable target instead of nesting a <button> inside
          an <a>. */}
      <Link
        href={editHref}
        aria-label={`Edit content: ${content.title}`}
        className="absolute inset-0 z-0 rounded-3xl focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-slate-950"
      />

      {/* Preview banner */}
      <div
        className={`pointer-events-none relative flex h-40 items-center justify-center overflow-hidden bg-gradient-to-br ${meta.gradient}`}
      >
        {resolvedImageUrl ? (
          <img
            src={resolvedImageUrl}
            alt={content.title}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
            onError={(event) => {
              (event.currentTarget as HTMLImageElement).style.display = "none";
            }}
          />
        ) : (
          <div className={`flex flex-col items-center gap-2 ${meta.accent}`}>
            <Icon className="h-9 w-9" strokeWidth={1.5} />
            <span className="flex items-center gap-1 text-[11px] font-medium text-slate-400 dark:text-slate-500">
              <ImageOff className="h-3.5 w-3.5" /> No image
            </span>
          </div>
        )}

        <span
          className={`absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${meta.chip}`}
        >
          <Icon className="h-3.5 w-3.5" /> {meta.label}
        </span>
        <div className="pointer-events-auto absolute right-3 top-3 z-10 flex items-center gap-1.5">
          <CmsStatusBadge status={content.status} />
          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(content)}
              aria-label={`Delete content: ${content.title}`}
              className="rounded-full bg-white/90 p-1.5 text-slate-500 shadow-sm transition hover:bg-rose-50 hover:text-rose-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 dark:bg-slate-950/80 dark:text-slate-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="pointer-events-none flex flex-1 flex-col gap-2 p-5">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500">
          {content.section}
        </p>
        <h3 className="line-clamp-2 text-base font-bold text-slate-900 transition group-hover:text-blue-600 dark:text-slate-50 dark:group-hover:text-blue-400">
          {content.title}
        </h3>

        {snippet ? (
          <p className="line-clamp-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            {snippet}
          </p>
        ) : (
          <p className="text-sm italic text-slate-400 dark:text-slate-500">
            No content added yet
          </p>
        )}

        <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800/80 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5" /> {formattedDate}
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-blue-600 opacity-0 transition group-hover:opacity-100 dark:text-blue-400">
            Edit <ArrowUpRight className="h-3.5 w-3.5" />
          </span>
        </div>

        {fieldCount > 0 && (
          <p className="text-[11px] text-slate-400 dark:text-slate-500">
            {fieldCount} editable {fieldCount === 1 ? "field" : "fields"}
          </p>
        )}
      </div>
    </div>
  );
}
