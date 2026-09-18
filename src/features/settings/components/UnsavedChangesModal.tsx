"use client";

import React, { useEffect } from "react";
import { AlertCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface UnsavedChangesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDiscardAndProceed: () => void;
  targetCategoryLabel: string;
}

export const UnsavedChangesModal: React.FC<UnsavedChangesModalProps> = ({
  isOpen,
  onClose,
  onDiscardAndProceed,
  targetCategoryLabel,
}) => {
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="unsaved-changes-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        onClick={onClose}
        className="fixed inset-0 bg-zinc-950/60 backdrop-blur-xs transition-opacity"
      />

      <div className="relative w-full max-w-md rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 shadow-2xl transition-all">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-300 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-600 dark:text-amber-400">
            <AlertCircle className="h-5 w-5" />
          </div>

          <div className="space-y-1.5">
            <h2
              id="unsaved-changes-title"
              className="text-base font-bold text-zinc-900 dark:text-zinc-100"
            >
              Unsaved Changes
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              You have unsaved changes in this section. Moving to{" "}
              <strong>{targetCategoryLabel}</strong> will discard your edits.
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="w-full sm:w-auto"
          >
            Stay on Section
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={() => {
              onDiscardAndProceed();
              onClose();
            }}
            className="w-full sm:w-auto bg-amber-600 hover:bg-amber-700 text-white"
          >
            Discard & Switch
          </Button>
        </div>
      </div>
    </div>
  );
};
