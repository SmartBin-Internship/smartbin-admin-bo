"use client";

import Link from "next/link";
import { ArrowUpRight, Search } from "lucide-react";

import type { CmsContent, PublishPage } from "../types/content.type";
import ContentCard from "./ContentCard";
import { getPageMeta, PAGE_ORDER } from "./pageMeta";

/** Pages with a unified whole-page editor at `/cms/content/<page>`. */
const WHOLE_PAGE_EDITORS: PublishPage[] = ["home", "about", "contact"];

interface ContentCardGridProps {
  contents: CmsContent[];
  /** When true, cards are grouped under a header per website page. */
  groupByPage?: boolean;
  onDelete?: (content: CmsContent) => void;
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-slate-50/60 p-12 text-center dark:border-slate-700 dark:bg-slate-900/30">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
        <Search className="h-6 w-6" />
      </div>
      <h3 className="mb-1 text-lg font-semibold text-slate-900 dark:text-slate-100">
        No sections match
      </h3>
      <p className="max-w-sm text-sm text-slate-600 dark:text-slate-400">
        Try a different search term or clear the filters. You can also add a new
        section with the “Add Content” button.
      </p>
    </div>
  );
}

function CardGrid({
  contents,
  onDelete,
}: {
  contents: CmsContent[];
  onDelete?: (content: CmsContent) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
      {contents.map((content) => (
        <ContentCard key={content.id} content={content} onDelete={onDelete} />
      ))}
    </div>
  );
}

export default function ContentCardGrid({
  contents,
  groupByPage = false,
  onDelete,
}: ContentCardGridProps) {
  if (contents.length === 0) {
    return <EmptyState />;
  }

  if (!groupByPage) {
    return <CardGrid contents={contents} onDelete={onDelete} />;
  }

  const pages = Array.from(
    new Set(contents.map((content) => content.page)),
  ).sort(
    (a, b) =>
      PAGE_ORDER.indexOf(a as PublishPage) -
      PAGE_ORDER.indexOf(b as PublishPage),
  );

  return (
    <div className="space-y-8">
      {pages.map((page) => {
        const meta = getPageMeta(page);
        const Icon = meta.icon;
        const pageContents = contents.filter(
          (content) => content.page === page,
        );
        const published = pageContents.filter(
          (content) => content.status === "published",
        ).length;

        return (
          <section key={page} className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <span
                className={`flex h-10 w-10 items-center justify-center rounded-xl ${meta.chip}`}
              >
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
                  {meta.label} page
                </h2>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {meta.description}
                </p>
              </div>
              <span className="ml-auto shrink-0 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {pageContents.length}{" "}
                {pageContents.length === 1 ? "section" : "sections"}
                {published > 0 && ` · ${published} live`}
              </span>
              {WHOLE_PAGE_EDITORS.includes(page as PublishPage) && (
                <Link
                  href={`/cms/content/${page}`}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:bg-emerald-500/20"
                >
                  Edit whole page <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
            <CardGrid contents={pageContents} onDelete={onDelete} />
          </section>
        );
      })}
    </div>
  );
}
