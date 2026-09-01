"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Plus, X } from "lucide-react";

import ContentFilters from "./components/ContentFilters";
import ContentStats from "./components/ContentStats";
import ContentTable from "./components/ContentTable";
import ContentPreview from "./ContentPreview";
import { mockContents } from "./data/mockContents";
import {
  getContentItems,
  removeContentItem,
  updateContentStatus,
} from "./data/contentStore";
import DeleteConfirmDialog from "../shared/DeleteConfirmDialog";
import type {
  CmsContent,
  ContentStatus,
  PublishPage,
} from "./types/content.type";

export default function ContentManagement() {
  const [contents, setContents] = useState<CmsContent[]>(mockContents);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    const hydrate = window.setTimeout(() => {
      setContents(getContentItems());
      setIsHydrated(true);
    }, 0);

    return () => window.clearTimeout(hydrate);
  }, []);

  const [search, setSearch] = useState("");
  const [page, setPage] = useState<PublishPage | "all">("all");

  const [status, setStatus] = useState<ContentStatus | "all">("all");

  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [pendingStatus, setPendingStatus] = useState<{
    content: CmsContent;
    status: ContentStatus;
  } | null>(null);
  const [preview, setPreview] = useState<CmsContent | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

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

  if (!isHydrated) {
    return (
      <div className="relative min-h-[calc(100vh-2rem)] overflow-hidden rounded-[2rem] border border-slate-200 bg-white/80 p-5 shadow-[0_20px_80px_-40px_rgba(15,23,42,0.35)] backdrop-blur-sm transition-colors dark:border-slate-800 dark:bg-slate-950/80 dark:shadow-[0_25px_80px_-35px_rgba(0,0,0,0.75)] md:p-6">
        <div className="relative space-y-6">
          <div className="h-24 rounded-3xl border border-slate-200 bg-slate-100/80 dark:border-slate-800 dark:bg-slate-900/70" />
          <div className="h-16 rounded-2xl border border-slate-200 bg-slate-100/80 dark:border-slate-800 dark:bg-slate-900/70" />
          <div className="h-64 rounded-3xl border border-slate-200 bg-slate-100/80 dark:border-slate-800 dark:bg-slate-900/70" />
        </div>
      </div>
    );
  }

  const confirmDelete = async () => {
    if (!deleteId) return;

    const deletion = await removeContentItem(deleteId);

    if (!deletion.saved) {
      setStatusError(
        "We could not delete that content item because browser storage or the media library is unavailable.",
      );
      return;
    }

    setStatusError(null);
    setContents(deletion.contents);
    setDeleteId(null);
  };
  const confirmStatusChange = async () => {
    if (!pendingStatus) return;

    const content = pendingStatus.content;

    const isValid =
      content.title.trim() &&
      content.section.trim() &&
      content.heading.trim() &&
      content.body.trim();

    if (!isValid) {
      setStatusError(
        "This content is missing required fields and cannot be published.",
      );
      setPendingStatus(null);
      return;
    }

    setStatusError(null);

    const result = await updateContentStatus(content.id, pendingStatus.status);

    if (!result.saved) {
      setStatusError(
        result.error ??
          "We could not save that change because browser storage is unavailable.",
      );
      return;
    }

    setContents(result.contents);
    setPendingStatus(null);
  };

  const clearFilters = () => {
    setSearch("");
    setPage("all");
    setStatus("all");
  };

  return (
    <div className="relative min-h-[calc(100vh-2rem)] overflow-hidden rounded-[2rem] border border-slate-200 bg-white/80 p-5 shadow-[0_20px_80px_-40px_rgba(15,23,42,0.35)] backdrop-blur-sm transition-colors dark:border-slate-800 dark:bg-slate-950/80 dark:shadow-[0_25px_80px_-35px_rgba(0,0,0,0.75)] md:p-6">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(16,185,129,0.12),transparent_28%),radial-gradient(circle_at_bottom_right,rgba(59,130,246,0.10),transparent_26%)] dark:bg-[radial-gradient(circle_at_top_left,rgba(15,23,42,0.92),transparent_34%),radial-gradient(circle_at_bottom_right,rgba(30,41,59,0.8),transparent_30%)]" />

      <div className="relative space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Content Management
            </h1>

            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Manage content displayed across the SmartBin public website.
            </p>
          </div>

          <Link
            href="/cms/content/create"
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-blue-600/20 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-zinc-950"
          >
            <Plus className="h-4 w-4" /> Add Content
          </Link>
        </div>
        <ContentStats contents={contents} />
        <ContentFilters
          search={search}
          page={page}
          status={status}
          onSearchChange={setSearch}
          onPageChange={setPage}
          onStatusChange={setStatus}
        />
        {statusError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-300">
            {statusError}
          </div>
        )}
        <div className="flex items-center justify-between text-sm text-slate-500 dark:text-slate-400">
          <p className="text-slate-600 dark:text-slate-300">
            Showing {filteredContents.length} of {contents.length} content items
          </p>

          {typeof filteredContents.length === "number" &&
            typeof contents.length === "number" && (
              <span className="sr-only">Content list rendered</span>
            )}

          {(search || page !== "all" || status !== "all") && (
            <button
              type="button"
              onClick={clearFilters}
              className="font-medium text-emerald-700 transition hover:text-emerald-800 dark:text-emerald-400 dark:hover:text-emerald-300"
            >
              Clear filters
            </button>
          )}
        </div>
        <ContentTable
          contents={filteredContents}
          onDelete={setDeleteId}
          onPreview={setPreview}
          onStatusChange={(content, nextStatus) => {
            setStatusError(null);
            setPendingStatus({ content, status: nextStatus });
          }}
        />
        <DeleteConfirmDialog
          open={deleteId !== null}
          title="Delete this website content?"
          onCancel={() => setDeleteId(null)}
          onConfirm={confirmDelete}
        />
        <DeleteConfirmDialog
          open={pendingStatus !== null}
          title={
            pendingStatus?.status === "published"
              ? "Publish this content?"
              : "Unpublish this content?"
          }
          description={
            pendingStatus?.status === "published"
              ? "This content will become visible on the SmartBin public website."
              : "This content will no longer be visible on the public website."
          }
          confirmLabel={
            pendingStatus?.status === "published" ? "Publish" : "Unpublish"
          }
          onCancel={() => setPendingStatus(null)}
          onConfirm={confirmStatusChange}
        />
        {preview && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/40 p-4 backdrop-blur-sm dark:bg-black/70"
            onClick={() => setPreview(null)}
          >
            <div
              className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-gray-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-950"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-zinc-50">
                  Content Preview
                </h2>
                <button
                  type="button"
                  onClick={() => setPreview(null)}
                  aria-label="Close preview"
                  className="rounded-lg p-2 text-gray-500 transition hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/40 dark:text-zinc-400 dark:hover:bg-zinc-900"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <ContentPreview content={preview} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
