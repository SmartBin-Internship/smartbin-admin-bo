"use client";

import React, { useEffect } from "react";
import { AlertTriangle, X, RefreshCw, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FieldConflict } from "../utils/rebase";

interface ConflictResolutionModalProps {
  isOpen: boolean;
  onClose: () => void;
  categoryLabel: string;
  conflicts: FieldConflict[];
  onAcceptServer: () => void;
  onKeepLocal: () => void;
}

function formatValue(val: unknown): string {
  if (typeof val === "boolean") {
    return val ? "Enabled" : "Disabled";
  }
  if (val === null || val === undefined || val === "") {
    return "(empty)";
  }
  return String(val);
}

export const ConflictResolutionModal: React.FC<
  ConflictResolutionModalProps
> = ({
  isOpen,
  onClose,
  categoryLabel,
  conflicts,
  onAcceptServer,
  onKeepLocal,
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

  if (!isOpen || conflicts.length === 0) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="conflict-resolution-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto"
    >
      <div
        onClick={onClose}
        className="fixed inset-0 bg-zinc-950/60 backdrop-blur-xs transition-opacity"
      />

      <div className="relative w-full max-w-lg rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-white dark:bg-zinc-900 p-6 shadow-2xl transition-all">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-300 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
            <AlertTriangle className="h-5 w-5" />
          </div>

          <div className="space-y-1.5">
            <h2
              id="conflict-resolution-title"
              className="text-base font-bold text-zinc-900 dark:text-zinc-100"
            >
              Settings Conflict Detected
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Another administrator just saved overlapping changes in{" "}
              <strong>{categoryLabel}</strong>. Choose how you want to resolve
              the conflicting field{conflicts.length > 1 ? "s" : ""}:
            </p>
          </div>
        </div>

        {/* Conflicting Fields List */}
        <div className="mt-5 space-y-3 max-h-64 overflow-y-auto pr-1">
          {conflicts.map((c) => (
            <div
              key={c.field}
              className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/50 p-3.5 space-y-2"
            >
              <div className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                {c.fieldLabel}
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50/60 dark:bg-amber-950/30 p-2">
                  <span className="block font-medium text-amber-900 dark:text-amber-200">
                    Your Unsaved Value:
                  </span>
                  <span className="font-bold text-zinc-900 dark:text-zinc-100">
                    {formatValue(c.localValue)}
                  </span>
                </div>
                <div className="rounded-lg border border-blue-200 dark:border-blue-900/50 bg-blue-50/60 dark:bg-blue-950/30 p-2">
                  <span className="block font-medium text-blue-900 dark:text-blue-200">
                    Remote Server Value:
                  </span>
                  <span className="font-bold text-zinc-900 dark:text-zinc-100">
                    {formatValue(c.serverValue)}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Action Buttons */}
        <div className="mt-6 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="w-full sm:w-auto"
          >
            Review Later
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={onAcceptServer}
            className="w-full sm:w-auto text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-800 hover:bg-blue-50 dark:hover:bg-blue-950/40"
          >
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            Accept Server Values
          </Button>
          <Button
            type="button"
            onClick={onKeepLocal}
            className="w-full sm:w-auto bg-amber-600 hover:bg-amber-700 text-white"
          >
            <Check className="mr-1.5 h-3.5 w-3.5" />
            Keep My Changes
          </Button>
        </div>
      </div>
    </div>
  );
};
