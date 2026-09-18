"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  Eye,
  FilterX,
  Pencil,
  Plus,
  Trash2,
  Upload,
  Download,
  GripVertical,
  ArrowUp,
  ArrowDown,
} from "lucide-react";

import DeleteConfirmDialog from "../shared/DeleteConfirmDialog";
import LegacyCmsDataBanner from "../shared/LegacyCmsDataBanner";
import FaqEmptyState from "./components/FaqEmptyState";
import FaqFilters from "./components/FaqFilters";
import FaqFormModal from "./components/FaqFormModal";
import FaqStatusBadge from "./components/FaqStatusBadge";
import {
  createFaqItem,
  deleteFaqItem,
  getFaqItems,
  moveFaqItem,
  setFaqItemStatus,
  updateFaqItem,
  type FaqMutationResult,
} from "./data/faqStore";
import { formatCmsUpdatedAt } from "@/services/cms.service";
import type {
  CmsFaq,
  FaqCategory,
  FaqFormValues,
  FaqStatus,
} from "./types/faq.types";

const emptyFormValues: FaqFormValues = {
  question: "",
  answer: "",
  category: "",
  order: "1",
};

/** Render a backend ISO `updatedAt` as a short local date. */
function formatDate(value: string) {
  const isoDate = formatCmsUpdatedAt(value);
  if (!isoDate) return "";

  const [year, month, day] = isoDate.split("-").map(Number);
  const parsed = new Date(year, month - 1, day);
  if (Number.isNaN(parsed.getTime())) return "";

  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(parsed);
}

function getNextOrder(faqs: CmsFaq[]) {
  return faqs.length ? Math.max(...faqs.map((item) => item.order)) + 1 : 1;
}

function shortenAnswer(answer: string) {
  return answer.length > 120 ? `${answer.slice(0, 117)}...` : answer;
}

export default function FaqManagement() {
  const [faqs, setFaqs] = useState<CmsFaq[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<FaqCategory | "all">("all");
  const [status, setStatus] = useState<FaqStatus | "all">("all");
  const [activeFaq, setActiveFaq] = useState<CmsFaq | null>(null);
  const [editingFaq, setEditingFaq] = useState<CmsFaq | null>(null);
  const [deletingFaq, setDeletingFaq] = useState<CmsFaq | null>(null);
  const [pendingStatus, setPendingStatus] = useState<{
    faq: CmsFaq;
    status: FaqStatus;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [draggedFaqId, setDraggedFaqId] = useState<string | null>(null);
  /*
   * Every write goes through the backend, so a slow network leaves a window in
   * which a second click fires the same request again — a duplicate FAQ from a
   * double-clicked Save, or two reorders racing each other. `isMutatingRef`
   * closes it synchronously; `isMutating` only disables the buttons on the
   * next render, which is one render too late to be the guard.
   */
  const isMutatingRef = useRef(false);
  const [isMutating, setIsMutating] = useState(false);
  const previewDialogRef = useRef<HTMLDivElement>(null);
  const previewCloseButtonRef = useRef<HTMLButtonElement>(null);
  const previouslyFocusedPreviewElementRef = useRef<HTMLElement | null>(null);
  const previewTitleId = useId();

  useEffect(() => {
    if (!activeFaq) return;

    previouslyFocusedPreviewElementRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    previewCloseButtonRef.current?.focus();

    const handlePreviewKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setActiveFaq(null);
        return;
      }

      if (event.key !== "Tab") return;

      const dialog = previewDialogRef.current;
      if (!dialog) return;

      const focusableElements = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
        ),
      );

      if (focusableElements.length === 0) {
        event.preventDefault();
        return;
      }

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];

      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault();
        lastElement.focus();
      } else if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      }
    };

    document.addEventListener("keydown", handlePreviewKeyDown);

    return () => {
      document.removeEventListener("keydown", handlePreviewKeyDown);
      previouslyFocusedPreviewElementRef.current?.focus();
      previouslyFocusedPreviewElementRef.current = null;
    };
  }, [activeFaq]);

  useEffect(() => {
    let cancelled = false;

    const hydrate = window.setTimeout(() => {
      getFaqItems()
        .then((items) => {
          if (cancelled) return;
          setFaqs(items);
          setError(null);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          setError(
            err instanceof Error
              ? err.message
              : "We could not load the FAQs. Please refresh and try again.",
          );
        })
        .finally(() => {
          if (!cancelled) setIsHydrated(true);
        });
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(hydrate);
    };
  }, []);

  /** Re-read the list from the backend, leaving the current one alone on failure. */
  const refreshFaqs = async () => {
    try {
      setFaqs(await getFaqItems());
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "We could not reload the FAQs. Please refresh and try again.",
      );
    }
  };

  const filteredFaqs = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return [...faqs]
      .sort((a, b) => a.order - b.order)
      .filter((faq) => {
        const matchesSearch =
          faq.question.toLowerCase().includes(normalizedSearch) ||
          faq.answer.toLowerCase().includes(normalizedSearch) ||
          faq.category.toLowerCase().includes(normalizedSearch);
        const matchesCategory = category === "all" || faq.category === category;
        const matchesStatus = status === "all" || faq.status === status;
        return matchesSearch && matchesCategory && matchesStatus;
      });
  }, [faqs, search, category, status]);

  const clearFilters = () => {
    setSearch("");
    setCategory("all");
    setStatus("all");
  };

  const hasActiveFilters =
    search.trim() !== "" || category !== "all" || status !== "all";

  /*
   * Reordering renumbers the whole list, so it only makes sense against the
   * unfiltered one — and never while another write is still in flight, which
   * would race it for the same `order` values.
   */
  const reorderLocked = hasActiveFilters || isMutating;

  const openCreate = () => {
    setEditingFaq(null);
    setFormError(null);
    setIsFormOpen(true);
  };

  const openEdit = (faq: CmsFaq) => {
    setEditingFaq(faq);
    setFormError(null);
    setIsFormOpen(true);
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setEditingFaq(null);
    setFormError(null);
  };

  /**
   * Run one FAQ write at a time, and adopt the list the backend reports
   * afterwards — on success and failure alike, so the screen never keeps
   * showing an order or a status that never landed.
   */
  const runMutation = async (
    mutate: () => Promise<FaqMutationResult>,
  ): Promise<FaqMutationResult | null> => {
    // `null` means the click was swallowed because another write is still in
    // flight — distinct from a write that ran and failed.
    if (isMutatingRef.current) return null;

    isMutatingRef.current = true;
    setIsMutating(true);

    try {
      const result = await mutate();
      // `null` means the store had nothing newer to report — keep what is on
      // screen rather than replacing it with an empty table.
      if (result.faqs) setFaqs(result.faqs);
      setError(result.ok ? null : (result.error ?? null));
      return result;
    } finally {
      isMutatingRef.current = false;
      setIsMutating(false);
    }
  };

  const handleSubmit = async (values: FaqFormValues) => {
    const order = Number(values.order);
    const faqValues = {
      question: values.question.trim(),
      answer: values.answer.trim(),
      category: values.category as FaqCategory,
      order,
    };

    // `editingFaq` is the row as it stood when the form was opened, so its
    // `version` is the precondition this save has to hold: if someone saved
    // this FAQ in between, the backend rejects rather than writing the whole
    // question/answer/category triple over their edit. It deliberately is not
    // re-read from `faqs` — that list resyncs after a failed save, and a retry
    // carrying the newer version would push this form's stale text through.
    const result = await runMutation(() =>
      editingFaq
        ? updateFaqItem(editingFaq.id, faqValues, editingFaq.version)
        : createFaqItem(faqValues),
    );

    if (!result) return;

    if (result.ok) {
      setFormError(null);
      closeForm();
    } else {
      setFormError(result.error ?? "We could not save that change.");
    }
  };

  const handleDelete = async () => {
    if (!deletingFaq) return;

    const result = await runMutation(() =>
      deleteFaqItem(deletingFaq.id, deletingFaq.version),
    );
    if (result?.ok) setDeletingFaq(null);
  };

  const handleStatusChange = async () => {
    if (!pendingStatus) return;

    const result = await runMutation(() =>
      setFaqItemStatus(
        pendingStatus.faq.id,
        pendingStatus.status,
        pendingStatus.faq.version,
      ),
    );
    if (result?.ok) setPendingStatus(null);
  };

  const reorderFaq = async (targetId: string) => {
    const movingId = draggedFaqId;
    setDraggedFaqId(null);
    if (!movingId || movingId === targetId) return;

    await runMutation(() => moveFaqItem(movingId, targetId));
  };

  const moveFaq = async (faqId: string, direction: -1 | 1) => {
    const ordered = [...faqs].sort((a, b) => a.order - b.order);
    const currentIndex = ordered.findIndex((faq) => faq.id === faqId);
    const targetIndex = currentIndex + direction;

    if (currentIndex < 0 || targetIndex < 0 || targetIndex >= ordered.length) {
      return;
    }

    await runMutation(() => moveFaqItem(faqId, ordered[targetIndex].id));
  };

  const formInitialValues: FaqFormValues = editingFaq
    ? {
        question: editingFaq.question,
        answer: editingFaq.answer,
        category: editingFaq.category,
        order: String(editingFaq.order),
      }
    : { ...emptyFormValues, order: String(getNextOrder(faqs)) };

  if (!isHydrated) {
    return (
      <div className="relative min-h-[calc(100vh-2rem)] overflow-hidden rounded-[2rem] border border-slate-200 bg-white/80 p-5 shadow-[0_20px_80px_-40px_rgba(15,23,42,0.35)] backdrop-blur-sm dark:border-slate-800 dark:bg-slate-950/80 md:p-6">
        <div className="space-y-6">
          <div className="h-24 rounded-3xl border border-slate-200 bg-slate-100/80 dark:border-slate-800 dark:bg-slate-900/70" />
          <div className="h-16 rounded-2xl border border-slate-200 bg-slate-100/80 dark:border-slate-800 dark:bg-slate-900/70" />
          <div className="h-64 rounded-3xl border border-slate-200 bg-slate-100/80 dark:border-slate-800 dark:bg-slate-900/70" />
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-[calc(100vh-2rem)] overflow-hidden rounded-[2rem] border border-slate-200 bg-white/80 p-5 shadow-[0_20px_80px_-40px_rgba(15,23,42,0.35)] backdrop-blur-sm dark:border-slate-800 dark:bg-slate-950/80 md:p-6">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(16,185,129,0.12),transparent_28%),radial-gradient(circle_at_bottom_right,rgba(59,130,246,0.10),transparent_26%)] dark:bg-[radial-gradient(circle_at_top_left,rgba(15,23,42,0.92),transparent_34%),radial-gradient(circle_at_bottom_right,rgba(30,41,59,0.8),transparent_30%)]" />

      <div className="relative space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              FAQs
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Manage frequently asked questions shown on the public website.
            </p>
          </div>

          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-emerald-600/20 hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-zinc-950"
          >
            <Plus className="h-4 w-4" /> Add FAQ
          </button>
        </div>

        <FaqFilters
          search={search}
          category={category}
          status={status}
          onSearchChange={setSearch}
          onCategoryChange={setCategory}
          onStatusChange={setStatus}
        />

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-300">
            {error}
          </div>
        )}

        {/*
          FAQs saved by the released build, which kept them in this browser's
          localStorage rather than on the backend this screen now reads — see
          `shared/legacyCmsMigration.ts`.
        */}
        <LegacyCmsDataBanner
          kind="faqs"
          ready={isHydrated}
          backendItems={faqs}
          onImported={refreshFaqs}
        />

        <div className="flex items-center justify-between text-sm text-slate-500 dark:text-slate-400">
          <p className="text-slate-600 dark:text-slate-300">
            Showing {filteredFaqs.length} of {faqs.length} FAQs
          </p>
          {(search || category !== "all" || status !== "all") && (
            <button
              type="button"
              onClick={clearFilters}
              className="font-medium text-emerald-700 transition hover:text-emerald-800 dark:text-emerald-400 dark:hover:text-emerald-300"
            >
              Clear filters
            </button>
          )}
        </div>

        {filteredFaqs.length === 0 ? (
          <FaqEmptyState
            action={
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                <Plus className="h-4 w-4" />
                Add FAQ
              </button>
            }
          />
        ) : (
          <>
            <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-950 lg:block">
              <div className="overflow-x-auto">
                <table className="min-w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 dark:bg-zinc-900/60 dark:text-zinc-400">
                    <tr>
                      <th className="px-6 py-3.5 font-semibold">Order</th>
                      <th className="px-6 py-3.5 font-semibold">Question</th>
                      <th className="px-6 py-3.5 font-semibold">Category</th>
                      <th className="px-6 py-3.5 font-semibold">Status</th>
                      <th className="px-6 py-3.5 font-semibold">
                        Last Updated
                      </th>
                      <th className="w-[1%] whitespace-nowrap px-6 py-3.5 text-right font-semibold">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/70">
                    {filteredFaqs.map((faq) => (
                      <tr
                        key={faq.id}
                        onDragOver={
                          reorderLocked
                            ? undefined
                            : (event) => event.preventDefault()
                        }
                        onDrop={
                          reorderLocked ? undefined : () => reorderFaq(faq.id)
                        }
                        className={`align-top hover:bg-slate-50/70 dark:hover:bg-zinc-900/40 ${draggedFaqId === faq.id ? "opacity-40" : ""}`}
                      >
                        <td className="w-[1%] whitespace-nowrap px-6 py-4">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              draggable={!reorderLocked}
                              disabled={reorderLocked}
                              onDragStart={(event) => {
                                event.dataTransfer.effectAllowed = "move";
                                setDraggedFaqId(faq.id);
                              }}
                              onDragEnd={() => setDraggedFaqId(null)}
                              className="inline-flex h-10 w-10 cursor-grab items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 active:cursor-grabbing dark:border-zinc-700 dark:text-zinc-400 dark:hover:border-emerald-700 dark:hover:bg-emerald-950/30 dark:hover:text-emerald-400"
                              aria-label={
                                hasActiveFilters
                                  ? "Clear filters to reorder FAQs"
                                  : `Drag to reorder FAQ: ${faq.question}`
                              }
                            >
                              <GripVertical className="h-5 w-5" />
                            </button>
                            <div className="flex flex-col gap-0.5">
                              <button
                                type="button"
                                onClick={() => moveFaq(faq.id, -1)}
                                disabled={reorderLocked || faq.order === 1}
                                className="inline-flex h-5 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-emerald-700 disabled:cursor-not-allowed disabled:opacity-40 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-emerald-400"
                                aria-label={`Move FAQ up: ${faq.question}`}
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveFaq(faq.id, 1)}
                                disabled={
                                  reorderLocked || faq.order === faqs.length
                                }
                                className="inline-flex h-5 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-emerald-700 disabled:cursor-not-allowed disabled:opacity-40 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-emerald-400"
                                aria-label={`Move FAQ down: ${faq.question}`}
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                            </div>
                            <span className="inline-flex h-10 min-w-10 items-center justify-center rounded-lg bg-slate-100 px-2 text-sm font-semibold text-slate-700 dark:bg-zinc-800 dark:text-zinc-200">
                              {faq.order}
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="max-w-xl min-w-[18rem]">
                            <p className="break-words font-semibold text-slate-900 dark:text-zinc-50">
                              {faq.question}
                            </p>
                            <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
                              {shortenAnswer(faq.answer)}
                            </p>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-slate-600 dark:text-zinc-300">
                          {faq.category}
                        </td>
                        <td className="px-6 py-4">
                          <FaqStatusBadge status={faq.status} />
                        </td>
                        <td className="px-6 py-4 text-slate-500 dark:text-zinc-400">
                          {formatDate(faq.updatedAt)}
                        </td>
                        <td className="w-[1%] whitespace-nowrap px-6 py-4">
                          <div className="flex justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => setActiveFaq(faq)}
                              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
                              aria-label={`Preview FAQ: ${faq.question}`}
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEdit(faq)}
                              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-blue-600 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-blue-400"
                              aria-label={`Edit FAQ: ${faq.question}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setPendingStatus({
                                  faq,
                                  status:
                                    faq.status === "published"
                                      ? "unpublished"
                                      : "published",
                                })
                              }
                              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-emerald-700 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-emerald-400"
                              aria-label={
                                faq.status === "published"
                                  ? `Unpublish FAQ: ${faq.question}`
                                  : `Publish FAQ: ${faq.question}`
                              }
                            >
                              {faq.status === "published" ? (
                                <Download className="h-4 w-4" />
                              ) : (
                                <Upload className="h-4 w-4" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingFaq(faq)}
                              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-rose-600 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-rose-400"
                              aria-label={`Delete FAQ: ${faq.question}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="space-y-3 lg:hidden">
              {filteredFaqs.map((faq) => (
                <article
                  key={faq.id}
                  onDragOver={
                    reorderLocked
                      ? undefined
                      : (event) => event.preventDefault()
                  }
                  onDrop={reorderLocked ? undefined : () => reorderFaq(faq.id)}
                  className={`rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-950 ${draggedFaqId === faq.id ? "opacity-40" : ""}`}
                >
                  <div className="flex items-start gap-3">
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        draggable={!reorderLocked}
                        disabled={reorderLocked}
                        onDragStart={(event) => {
                          event.dataTransfer.effectAllowed = "move";
                          setDraggedFaqId(faq.id);
                        }}
                        onDragEnd={() => setDraggedFaqId(null)}
                        className="inline-flex h-10 w-10 cursor-grab items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 active:cursor-grabbing dark:border-zinc-700 dark:text-zinc-400 dark:hover:border-emerald-700 dark:hover:bg-emerald-950/30 dark:hover:text-emerald-400"
                        aria-label={
                          hasActiveFilters
                            ? "Clear filters to reorder FAQs"
                            : `Drag to reorder FAQ: ${faq.question}`
                        }
                      >
                        <GripVertical className="h-5 w-5" />
                      </button>
                      <span className="inline-flex h-10 min-w-10 items-center justify-center rounded-xl bg-emerald-50 px-2 text-sm font-bold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                        {faq.order}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="break-words font-semibold leading-6 text-slate-900 dark:text-zinc-50">
                        {faq.question}
                      </p>
                      <p className="mt-1 break-words text-sm leading-5 text-slate-500 dark:text-zinc-400">
                        {shortenAnswer(faq.answer)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-zinc-800">
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 dark:bg-zinc-800 dark:text-zinc-300">
                      {faq.category}
                    </span>
                    <FaqStatusBadge status={faq.status} />
                    <span className="text-xs text-slate-500 dark:text-zinc-400">
                      {formatDate(faq.updatedAt)}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-slate-400 dark:text-zinc-500">
                      Use the arrows or drag the six dots to reorder
                    </p>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => moveFaq(faq.id, -1)}
                        disabled={reorderLocked || faq.order === 1}
                        className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-emerald-700 disabled:cursor-not-allowed disabled:opacity-40 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-emerald-400"
                        aria-label={`Move FAQ up: ${faq.question}`}
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveFaq(faq.id, 1)}
                        disabled={reorderLocked || faq.order === faqs.length}
                        className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-emerald-700 disabled:cursor-not-allowed disabled:opacity-40 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-emerald-400"
                        aria-label={`Move FAQ down: ${faq.question}`}
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveFaq(faq)}
                        className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
                        aria-label={`Preview FAQ: ${faq.question}`}
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(faq)}
                        className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-blue-600 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-blue-400"
                        aria-label={`Edit FAQ: ${faq.question}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingStatus({
                            faq,
                            status:
                              faq.status === "published"
                                ? "unpublished"
                                : "published",
                          })
                        }
                        className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-emerald-700 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-emerald-400"
                        aria-label={
                          faq.status === "published"
                            ? `Unpublish FAQ: ${faq.question}`
                            : `Publish FAQ: ${faq.question}`
                        }
                      >
                        {faq.status === "published" ? (
                          <Download className="h-4 w-4" />
                        ) : (
                          <Upload className="h-4 w-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingFaq(faq)}
                        className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-rose-600 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-rose-400"
                        aria-label={`Delete FAQ: ${faq.question}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}

        <div className="flex justify-end">
          <Link
            href="/cms"
            className="text-sm font-medium text-emerald-700 hover:underline dark:text-emerald-400"
          >
            Back to CMS
          </Link>
        </div>
      </div>

      <FaqFormModal
        key={`${isFormOpen}-${editingFaq?.id ?? "create"}`}
        open={isFormOpen}
        mode={editingFaq ? "edit" : "create"}
        initialValues={formInitialValues}
        error={formError}
        onClose={closeForm}
        onSubmit={handleSubmit}
      />

      <DeleteConfirmDialog
        open={pendingStatus !== null}
        title={
          pendingStatus?.status === "published"
            ? "Publish this FAQ?"
            : "Unpublish this FAQ?"
        }
        description={
          pendingStatus?.status === "published"
            ? "This FAQ will become visible on the public website."
            : "This FAQ will no longer be visible on the public website."
        }
        confirmLabel={
          pendingStatus?.status === "published" ? "Publish" : "Unpublish"
        }
        onCancel={() => setPendingStatus(null)}
        onConfirm={handleStatusChange}
      />

      <DeleteConfirmDialog
        open={deletingFaq !== null}
        title="Delete this FAQ?"
        description="Are you sure you want to delete this FAQ?"
        confirmLabel="Delete"
        onCancel={() => setDeletingFaq(null)}
        onConfirm={handleDelete}
      />

      {activeFaq && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          onClick={() => setActiveFaq(null)}
        >
          <div
            ref={previewDialogRef}
            className="my-auto max-h-[calc(100vh-2rem)] max-h-[calc(100dvh-2rem)] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-950"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby={previewTitleId}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  FAQ Preview
                </p>
                <h2
                  id={previewTitleId}
                  className="mt-1 text-xl font-semibold text-slate-900 dark:text-zinc-50"
                >
                  {activeFaq.question}
                </h2>
              </div>
              <button
                type="button"
                ref={previewCloseButtonRef}
                onClick={() => setActiveFaq(null)}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
                aria-label="Close FAQ preview"
              >
                <FilterX className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-5 space-y-4">
              <div className="flex flex-wrap gap-2">
                <FaqStatusBadge status={activeFaq.status} />
                <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 dark:bg-zinc-800 dark:text-zinc-300">
                  {activeFaq.category}
                </span>
              </div>
              <p className="text-sm leading-6 text-slate-600 dark:text-zinc-300">
                {activeFaq.answer}
              </p>
              <div className="text-xs text-slate-500 dark:text-zinc-400">
                Order {activeFaq.order} - Updated{" "}
                {formatDate(activeFaq.updatedAt)}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
