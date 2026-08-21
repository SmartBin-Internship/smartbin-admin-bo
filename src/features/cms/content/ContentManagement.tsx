"use client";
import { useEffect, useMemo, useState } from "react";
import { getContentItems, saveContentItems } from "./data/contentStore";
import type {
  CmsContent,
  ContentStatus,
  PublishPage,
} from "./types/content.type";
import Link from "next/link";
import ContentFilters from "./components/ContentFilters";
import ContentTable from "./components/ContentTable";
import ContentStats from "./components/ContentStats";
import DeleteConfirmDialog from "../shared/DeleteConfirmDialog";
import ContentPreview from "./ContentPreview";
import { Plus, X } from "lucide-react";
import { mockContents } from "./data/mockContents";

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

  const confirmDelete = () => {
    if (!deleteId) return;
    const latestContents = getContentItems();
    const next = latestContents.filter((item) => item.id !== deleteId);
    if (!saveContentItems(next)) {
      setStatusError(
        "We could not save that change because browser storage is unavailable.",
      );
      return;
    }
    setStatusError(null);
    setContents(next);
    setDeleteId(null);
  };
  const confirmStatusChange = () => {
    if (!pendingStatus) return;
    const latestContents = getContentItems();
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
    const next = latestContents.map((item) =>
      item.id === pendingStatus.content.id
        ? {
            ...item,
            status: pendingStatus.status,
            updatedAt: new Date().toISOString().slice(0, 10),
          }
        : item,
    );
    if (!saveContentItems(next)) {
      setStatusError(
        "We could not save that change because browser storage is unavailable.",
      );
      return;
    }

    setContents(next);
    setPendingStatus(null);
  };
  return (
    <div className="relative min-h-[calc(100vh-2rem)] overflow-hidden rounded-[2rem] border border-slate-200 bg-white/80 p-5 shadow-[0_20px_80px_-40px_rgba(15,23,42,0.35)] backdrop-blur-sm transition-colors dark:border-slate-800 dark:bg-slate-950/80 dark:shadow-[0_25px_80px_-35px_rgba(0,0,0,0.75)] md:p-6">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(59,130,246,0.10),transparent_30%),radial-gradient(circle_at_bottom_left,rgba(16,185,129,0.08),transparent_26%)] dark:bg-[radial-gradient(circle_at_top_right,rgba(15,23,42,0.92),transparent_34%),radial-gradient(circle_at_bottom_left,rgba(30,41,59,0.80),transparent_30%)]" />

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
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-blue-600/20 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-slate-950"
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

        <ContentTable
          contents={filteredContents}
          onDelete={setDeleteId}
          onPreview={setPreview}
          onStatusChange={(content, nextStatus) => {
            setStatusError(null);
            setPendingStatus({ content, status: nextStatus });
          }}
        />

        {statusError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-300">
            {statusError}
          </div>
        )}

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
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-md"
            onClick={() => setPreview(null)}
          >
            <div
              className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[1.5rem] border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-950 dark:shadow-black/40"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
                  Content Preview
                </h2>
                <button
                  onClick={() => setPreview(null)}
                  aria-label="Close preview"
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-900"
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
