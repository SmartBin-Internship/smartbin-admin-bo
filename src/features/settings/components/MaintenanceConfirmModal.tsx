"use client";

import React, { useEffect } from "react";
import { AlertTriangle, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface MaintenanceConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export const MaintenanceConfirmModal: React.FC<
  MaintenanceConfirmModalProps
> = ({ isOpen, onClose, onConfirm }) => {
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
      aria-labelledby="maintenance-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-zinc-950/60 backdrop-blur-xs transition-opacity"
      />

      {/* Modal Dialog Card */}
      <div className="relative w-full max-w-lg rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-zinc-900 p-6 shadow-2xl transition-all">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-300 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-rose-100 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400">
            <AlertTriangle className="h-6 w-6" />
          </div>

          <div className="space-y-2">
            <h2
              id="maintenance-modal-title"
              className="text-lg font-bold text-zinc-900 dark:text-zinc-100"
            >
              Enable Maintenance Mode?
            </h2>

            <div className="space-y-2 text-sm text-zinc-600 dark:text-zinc-400">
              <p>
                Activating Maintenance Mode is a{" "}
                <strong className="text-rose-600 dark:text-rose-400">
                  high-risk action
                </strong>
                .
              </p>
              <p>
                When active, access will be blocked for all Sub-Administrators,
                operators, and external clients. Only{" "}
                <strong>Super Administrators</strong> will be allowed access to
                the admin portal.
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-500">
                You will still need to click{" "}
                <strong>&quot;Save Changes&quot;</strong> at the bottom of the
                page to apply this change to the live platform.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="w-full sm:w-auto"
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className="w-full sm:w-auto bg-rose-600 hover:bg-rose-700 text-white font-semibold"
          >
            Enable Maintenance Mode
          </Button>
        </div>
      </div>
    </div>
  );
};
