"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  LayoutGrid,
  Plus,
  RotateCw,
  Rows3,
  Sparkles,
} from "lucide-react";

import ContentFilters from "./components/ContentFilters";
import ContentStats from "./components/ContentStats";
import ContentCardGrid from "./components/ContentCardGrid";
import { getContentItems, removeContentItem } from "./data/contentStore";
import DeleteConfirmDialog from "../shared/DeleteConfirmDialog";
import LegacyCmsDataBanner from "../shared/LegacyCmsDataBanner";
import type {
  CmsContent,
  ContentStatus,
  PublishPage,
} from "./types/content.type";

type ViewMode = "grouped" | "grid";
const VIEW_STORAGE_KEY = "smartbin-cms-content-view";

export default function ContentManagement() {
  const [contents, setContents] = useState<CmsContent[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isRetrying, setIsRetrying] = useState(false);

  const [search, setSearch] = useState("");
  const [page, setPage] = useState<PublishPage | "all">("all");
  const [status, setStatus] = useState<ContentStatus | "all">("all");
  const [view, setView] = useState<ViewMode>("grouped");

  const [deleteTarget, setDeleteTarget] = useState<CmsContent | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const hydrate = window.setTimeout(() => {
      getContentItems()
        .then((items) => {
          if (!cancelled) {
            setContents(items);
            setLoadError(null);
          }
        })
        .catch((err: unknown) => {
          if (!cancelled) {
            setLoadError(
              err instanceof Error
                ? err.message
                : "Could not load website content.",
            );
          }
        })
        .finally(() => {
          if (cancelled) return;
          try {
            const savedView = window.localStorage.getItem(VIEW_STORAGE_KEY);
            if (savedView === "grouped" || savedView === "grid") {
              setView(savedView);
            }
          } catch {
            /* ignore storage access errors */
          }
          setIsHydrated(true);
        });
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(hydrate);
    };
  }, []);

  const retryLoad = async () => {
    setIsRetrying(true);
    try {
      const items = await getContentItems();
      setContents(items);
      setLoadError(null);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "Could not load website content.",
      );
    } finally {
      setIsRetrying(false);
    }
  };

  const changeView = (nextView: ViewMode) => {
    setView(nextView);
    try {
      window.localStorage.setItem(VIEW_STORAGE_KEY, nextView);
    } catch {
      /* ignore storage access errors */
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget || isDeleting) return;

    setIsDeleting(true);
    // The version this row was loaded at: the backend refuses the delete if
    // someone else has saved the section since, rather than destroying their
    // newer edit on the strength of this list's stale copy.
    const deletion = await removeContentItem(
      deleteTarget.id,
      deleteTarget.version,
    );
    setIsDeleting(false);

    // Show the backend's own message where there is one — a conflict needs a
    // reload, not the retry the generic message invites.
    if (!deletion.saved) {
      setActionError(
        deletion.error ??
          "We could not delete that content item. Please try again.",
      );
      // The list has been resynced, so the dialog would otherwise keep
      // offering to delete a row the admin can no longer act on unchanged.
      setContents(deletion.contents);
      if (deletion.conflict) setDeleteTarget(null);
      return;
    }

    setActionError(null);
    setContents(deletion.contents);
    setDeleteTarget(null);
  };

  const filteredContents = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return contents.filter((content) => {
      const matchesSearch =
        content.title.toLowerCase().includes(normalizedSearch) ||
        content.section.toLowerCase().includes(normalizedSearch);
      const matchesPage = page === "all" || content.page === page;
      const matchesStatus = status === "all" || content.status === status;

      return matchesSearch && matchesPage && matchesStatus;
    });
  }, [contents, search, page, status]);

  const hasActiveFilters = search !== "" || page !== "all" || status !== "all";

  const clearFilters = () => {
    setSearch("");
    setPage("all");
    setStatus("all");
  };

  const shellClass =
    "relative min-h-[calc(100vh-2rem)] overflow-hidden rounded-4xl border border-slate-200 bg-white/80 p-4 shadow-[0_20px_80px_-40px_rgba(15,23,42,0.35)] backdrop-blur-sm transition-colors dark:border-slate-800 dark:bg-slate-950/80 dark:shadow-[0_25px_80px_-35px_rgba(0,0,0,0.75)] sm:p-6";

  if (!isHydrated) {
    return (
      <div className={shellClass}>
        <div className="relative animate-pulse space-y-6">
          <div className="h-24 rounded-3xl border border-slate-200 bg-slate-100/80 dark:border-slate-800 dark:bg-slate-900/70" />
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="h-20 rounded-2xl border border-slate-200 bg-slate-100/80 dark:border-slate-800 dark:bg-slate-900/70"
              />
            ))}
          </div>
          <div className="h-16 rounded-2xl border border-slate-200 bg-slate-100/80 dark:border-slate-800 dark:bg-slate-900/70" />
          <div className="h-64 rounded-3xl border border-slate-200 bg-slate-100/80 dark:border-slate-800 dark:bg-slate-900/70" />
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className={shellClass}>
        <div className="relative flex min-h-[50vh] flex-col items-center justify-center rounded-2xl border border-rose-200 bg-rose-50/50 px-4 py-16 text-center shadow-xs dark:border-rose-900/50 dark:bg-rose-950/20">
          <div className="rounded-full bg-rose-100 p-4 text-rose-600 dark:bg-rose-950 dark:text-rose-400">
            <AlertTriangle className="h-8 w-8" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-slate-100">
            We couldn&apos;t load website content
          </h3>
          <p className="mt-1 max-w-sm text-sm text-slate-600 dark:text-slate-400">
            {loadError}
          </p>
          <button
            type="button"
            onClick={() => void retryLoad()}
            disabled={isRetrying}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
          >
            <RotateCw
              className={`h-3.5 w-3.5 ${isRetrying ? "animate-spin" : ""}`}
            />
            {isRetrying ? "Retrying…" : "Retry"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={shellClass}>
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(16,185,129,0.12),transparent_28%),radial-gradient(circle_at_bottom_right,rgba(59,130,246,0.10),transparent_26%)] dark:bg-[radial-gradient(circle_at_top_left,rgba(15,23,42,0.92),transparent_34%),radial-gradient(circle_at_bottom_right,rgba(30,41,59,0.8),transparent_30%)]" />

      <div className="relative space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
              <Sparkles className="h-3.5 w-3.5" /> Public website
            </span>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Website Content
            </h1>
            <p className="mt-1 max-w-xl text-sm text-slate-600 dark:text-slate-400">
              Edit the words and images visitors see across the SmartBin site.
              Pick a section to open its live editor.
            </p>
          </div>

          <Link
            href="/cms/content/create"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-blue-600/20 transition hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-slate-950"
          >
            <Plus className="h-4 w-4" /> Add Content
          </Link>
        </div>

        {actionError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-300">
            {actionError}
          </div>
        )}

        {/*
          Content saved by the released build, which kept it in this browser's
          localStorage rather than on the backend this screen now reads. Shown
          only while such records exist and have not been imported or
          dismissed — see `shared/legacyCmsMigration.ts`.
        */}
        <LegacyCmsDataBanner
          kind="content"
          ready={isHydrated}
          backendItems={contents}
          onImported={retryLoad}
        />

        <ContentStats
          contents={contents}
          activeStatus={status}
          onStatusChange={setStatus}
        />

        <ContentFilters
          search={search}
          page={page}
          status={status}
          onSearchChange={setSearch}
          onPageChange={setPage}
          onStatusChange={setStatus}
        />

        {/* Results bar */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3 text-sm text-slate-600 dark:text-slate-300">
            <p>
              Showing {filteredContents.length} of {contents.length} content
              items
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="font-medium text-emerald-700 transition hover:text-emerald-800 dark:text-emerald-400 dark:hover:text-emerald-300"
              >
                Clear filters
              </button>
            )}
          </div>

          <div
            role="group"
            aria-label="View mode"
            className="inline-flex self-start rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900"
          >
            <button
              type="button"
              aria-pressed={view === "grouped"}
              onClick={() => changeView("grouped")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                view === "grouped"
                  ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100"
              }`}
            >
              <Rows3 className="h-3.5 w-3.5" /> By page
            </button>
            <button
              type="button"
              aria-pressed={view === "grid"}
              onClick={() => changeView("grid")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                view === "grid"
                  ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" /> All cards
            </button>
          </div>
        </div>

        <ContentCardGrid
          contents={filteredContents}
          groupByPage={view === "grouped" && page === "all"}
          onDelete={(content) => {
            setActionError(null);
            setDeleteTarget(content);
          }}
        />
      </div>

      <DeleteConfirmDialog
        open={deleteTarget !== null}
        title="Delete this website content?"
        description={
          deleteTarget
            ? `"${deleteTarget.title}" will be permanently removed from the public website.`
            : undefined
        }
        onCancel={() => {
          if (isDeleting) return;
          setDeleteTarget(null);
        }}
        onConfirm={() => void confirmDelete()}
        isConfirming={isDeleting}
      />
    </div>
  );
}
