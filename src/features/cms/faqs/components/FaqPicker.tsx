"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Search, X } from "lucide-react";
import { getPublishedFaqItems } from "../data/faqStore";
import type { CmsFaq } from "../types/faq.types";

const MAX_SELECTED = 3;

export interface FaqPickerProps {
  open: boolean;
  /** FAQ ids already chosen, to preselect (order preserved on open). */
  selectedIds?: string[];
  onClose: () => void;
  onSelectMany: (faqs: CmsFaq[]) => void;
}

export default function FaqPicker({
  open,
  selectedIds = [],
  onClose,
  onSelectMany,
}: FaqPickerProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const titleId = useId();
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<CmsFaq[]>([]);
  const [faqs, setFaqs] = useState<CmsFaq[]>([]);
  // Starts true so the first open shows "Loading" rather than a flash of
  // "No published FAQs found" before the fetch has even been dispatched.
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  /*
   * The published set comes from the backend (`/cms/faqs`), not from browser
   * storage — the ids chosen here are persisted into shared CMS content, so
   * they have to be ids every other admin and the public site can resolve.
   */
  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    const timer = window.setTimeout(() => {
      setLoadError(null);
      setIsLoading(true);

      getPublishedFaqItems()
        .then((published) => {
          if (cancelled) return;
          setFaqs(published);
          const byId = new Map(published.map((item) => [item.id, item]));
          setSelected(
            selectedIds
              .map((id) => byId.get(id))
              .filter((item): item is CmsFaq => Boolean(item)),
          );
        })
        .catch((error: unknown) => {
          if (cancelled) return;
          setFaqs([]);
          setLoadError(
            error instanceof Error && error.message
              ? error.message
              : "Could not load the FAQ library.",
          );
        })
        .finally(() => {
          if (!cancelled) setIsLoading(false);
        });
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const isChosen = (faq: CmsFaq) =>
    selected.some((entry) => entry.id === faq.id);

  const toggleItem = (faq: CmsFaq) => {
    setSelected((current) => {
      if (current.some((entry) => entry.id === faq.id)) {
        return current.filter((entry) => entry.id !== faq.id);
      }
      if (current.length >= MAX_SELECTED) return current;
      return [...current, faq];
    });
  };

  const resetPickerState = () => {
    setSelected([]);
    setSearch("");
  };

  const handleClose = () => {
    resetPickerState();
    onClose();
  };

  const confirmSelection = () => {
    const chosen = selected;
    resetPickerState();
    onSelectMany(chosen);
  };

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;

    previouslyFocusedRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        resetPickerState();
        onCloseRef.current();
        return;
      }

      if (event.key !== "Tab") return;

      const focusableElements =
        dialogRef.current?.querySelectorAll<HTMLElement>(
          'button:not(:disabled):not([hidden]):not([aria-hidden="true"]), input:not(:disabled):not([hidden]):not([aria-hidden="true"]), [href]:not([hidden]):not([aria-hidden="true"]), select:not(:disabled):not([hidden]):not([aria-hidden="true"]), textarea:not(:disabled):not([hidden]):not([aria-hidden="true"]), [tabindex]:not([tabindex="-1"]):not([hidden]):not([aria-hidden="true"])',
        );
      if (!focusableElements?.length) return;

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

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previouslyFocusedRef.current?.focus();
      previouslyFocusedRef.current = null;
    };
  }, [open]);

  const filteredFaqs = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return faqs;
    return faqs.filter((item) => item.question.toLowerCase().includes(query));
  }, [faqs, search]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      role="presentation"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-950"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h2
              id={titleId}
              className="text-lg font-semibold text-slate-900 dark:text-white"
            >
              Select FAQs
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Choose up to {MAX_SELECTED} published FAQs to feature.
            </p>
          </div>
          <button
            type="button"
            ref={closeButtonRef}
            onClick={handleClose}
            aria-label="Close FAQ picker"
            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/40 dark:text-slate-400 dark:hover:bg-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          <label className="relative block">
            <span className="sr-only">Search FAQs</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search FAQs"
              className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </label>

          {loadError ? (
            <p className="rounded-xl border border-dashed border-rose-300 p-8 text-center text-sm text-rose-600 dark:border-rose-800 dark:text-rose-300">
              {loadError}
            </p>
          ) : isLoading ? (
            <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-slate-700">
              Loading FAQs...
            </p>
          ) : filteredFaqs.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-slate-700">
              No published FAQs found. Publish some in FAQ Management first.
            </p>
          ) : (
            <div className="space-y-2">
              {filteredFaqs.map((item) => {
                const chosen = isChosen(item);
                const disabled = !chosen && selected.length >= MAX_SELECTED;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => toggleItem(item)}
                    className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left disabled:cursor-not-allowed disabled:opacity-50 ${chosen ? "border-cyan-500 bg-cyan-50/60 ring-2 ring-cyan-500/20 dark:bg-cyan-950/20" : "border-slate-200 dark:border-slate-800"}`}
                  >
                    <span
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${chosen ? "bg-cyan-600 text-white" : "border border-slate-300 dark:border-slate-600"}`}
                    >
                      {chosen && <Check className="h-3 w-3" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                        {item.question}
                      </span>
                      <span className="mt-0.5 line-clamp-1 block text-xs text-slate-500 dark:text-slate-400">
                        {item.answer}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-slate-200 px-5 py-4 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {selected.length} of {MAX_SELECTED} selected
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={handleClose}
              className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-900"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmSelection}
              className="rounded-lg bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-cyan-700"
            >
              {`Use ${selected.length || "no"} FAQ${selected.length === 1 ? "" : "s"}`}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
