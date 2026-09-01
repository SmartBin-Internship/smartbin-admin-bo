"use client";

import { useEffect, useId, useRef, useState } from "react";
import { X } from "lucide-react";
import type { FaqCategory, FaqFormValues } from "../types/faq.types";

interface FaqFormModalProps {
  open: boolean;
  mode: "create" | "edit";
  initialValues: FaqFormValues;
  error?: string | null;
  onClose: () => void;
  onSubmit: (values: FaqFormValues) => void | Promise<void>;
}

const categories: FaqCategory[] = [
  "General",
  "SmartBin Usage",
  "Collection",
  "Billing",
  "Troubleshooting",
];

export default function FaqFormModal({
  open,
  mode,
  initialValues,
  error = null,
  onClose,
  onSubmit,
}: FaqFormModalProps) {
  const [values, setValues] = useState<FaqFormValues>(initialValues);
  const [errors, setErrors] = useState<
    Partial<Record<keyof FaqFormValues, string>>
  >({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const firstInvalidFieldRef = useRef<HTMLElement | null>(null);
  const previouslyFocusedElementRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;

    previouslyFocusedElementRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key !== "Tab") return;

      const dialog = dialogRef.current;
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

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previouslyFocusedElementRef.current?.focus();
      previouslyFocusedElementRef.current = null;
    };
  }, [open]);

  if (!open) return null;

  const validate = () => {
    const nextErrors: Partial<Record<keyof FaqFormValues, string>> = {};

    if (!values.question.trim()) {
      nextErrors.question = "Question is required.";
    }

    if (!values.answer.trim()) {
      nextErrors.answer = "Answer is required.";
    }

    if (!values.category) {
      nextErrors.category = "Category is required.";
    }

    if (!values.order.trim()) {
      nextErrors.order = "Display order is required.";
    } else {
      const order = Number(values.order);

      if (!Number.isFinite(order) || !Number.isInteger(order) || order < 1) {
        nextErrors.order = "Display order must be a finite positive integer.";
      }
    }

    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      const firstInvalidField = Object.keys(
        nextErrors,
      )[0] as keyof FaqFormValues;

      requestAnimationFrame(() => {
        const field = document.getElementById(firstInvalidField);

        if (field instanceof HTMLElement) {
          firstInvalidFieldRef.current = field;
          field.focus();
        }
      });

      return false;
    }

    return true;
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;
    if (!validate()) return;

    setIsSubmitting(true);
    try {
      await onSubmit(values);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm sm:items-center">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="my-auto max-h-[calc(100vh-2rem)] max-h-[calc(100dvh-2rem)] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-950"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-zinc-800">
          <div>
            <h2
              id={titleId}
              className="text-lg font-semibold text-slate-900 dark:text-zinc-50"
            >
              {mode === "create" ? "Create FAQ" : "Edit FAQ"}
            </h2>
            <p
              id={descriptionId}
              className="mt-1 text-sm text-slate-500 dark:text-zinc-400"
            >
              Save FAQs as drafts, then publish when they are ready.
            </p>
          </div>
          <button
            type="button"
            ref={closeButtonRef}
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close FAQ form"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-5">
          <fieldset disabled={isSubmitting} className="space-y-4">
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-300"
              >
                {error}
              </div>
            )}

            <div>
              <label
                htmlFor="question"
                className="mb-1 block text-sm font-medium text-slate-700 dark:text-zinc-200"
              >
                Question *
              </label>
              <input
                id="question"
                value={values.question}
                aria-invalid={Boolean(errors.question)}
                aria-describedby={
                  errors.question ? "question-error" : undefined
                }
                onChange={(event) =>
                  setValues((prev) => ({
                    ...prev,
                    question: event.target.value,
                  }))
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-50"
              />
              {errors.question && (
                <p
                  id="question-error"
                  role="alert"
                  className="mt-1 text-xs text-rose-600 dark:text-rose-400"
                >
                  {errors.question}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="answer"
                className="mb-1 block text-sm font-medium text-slate-700 dark:text-zinc-200"
              >
                Answer *
              </label>
              <textarea
                id="answer"
                rows={5}
                value={values.answer}
                aria-invalid={Boolean(errors.answer)}
                aria-describedby={errors.answer ? "answer-error" : undefined}
                onChange={(event) =>
                  setValues((prev) => ({ ...prev, answer: event.target.value }))
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-50"
              />
              {errors.answer && (
                <p
                  id="answer-error"
                  role="alert"
                  className="mt-1 text-xs text-rose-600 dark:text-rose-400"
                >
                  {errors.answer}
                </p>
              )}
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label
                  htmlFor="category"
                  className="mb-1 block text-sm font-medium text-slate-700 dark:text-zinc-200"
                >
                  Category *
                </label>
                <select
                  id="category"
                  value={values.category}
                  aria-invalid={Boolean(errors.category)}
                  aria-describedby={
                    errors.category ? "category-error" : undefined
                  }
                  onChange={(event) =>
                    setValues((prev) => ({
                      ...prev,
                      category: event.target.value as FaqCategory | "",
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-50"
                >
                  <option value="">Select a category</option>
                  {categories.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
                {errors.category && (
                  <p
                    id="category-error"
                    role="alert"
                    className="mt-1 text-xs text-rose-600 dark:text-rose-400"
                  >
                    {errors.category}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="order"
                  className="mb-1 block text-sm font-medium text-slate-700 dark:text-zinc-200"
                >
                  Display Order
                </label>
                <input
                  id="order"
                  inputMode="numeric"
                  value={values.order}
                  aria-invalid={Boolean(errors.order)}
                  aria-describedby={errors.order ? "order-error" : undefined}
                  onChange={(event) =>
                    setValues((prev) => ({
                      ...prev,
                      order: event.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-50"
                />
                {errors.order && (
                  <p
                    id="order-error"
                    role="alert"
                    className="mt-1 text-xs text-rose-600 dark:text-rose-400"
                  >
                    {errors.order}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 dark:border-zinc-800 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center justify-center rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                {isSubmitting
                  ? "Saving..."
                  : mode === "create"
                    ? "Save Draft"
                    : "Save Changes"}
              </button>
            </div>
          </fieldset>
        </form>
      </div>
    </div>
  );
}
