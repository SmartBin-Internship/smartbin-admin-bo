"use client";

import React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { CategoryMetadata } from "@/types/settings.types";
import { Clock, ExternalLink, Loader2, RotateCcw, Save } from "lucide-react";

interface SettingsFooterProps {
  metadata?: CategoryMetadata;
  isDirty: boolean;
  isSaving: boolean;
  isSuperAdmin: boolean;
  onDiscard: () => void;
  onSave: () => void;
  hasErrors?: boolean;
  onOpenLogs?: () => void;
  hasRevision?: boolean;
}

export const SettingsFooter: React.FC<SettingsFooterProps> = ({
  metadata,
  isDirty,
  isSaving,
  isSuperAdmin,
  onDiscard,
  onSave,
  hasErrors = false,
  onOpenLogs,
  hasRevision,
}) => {
  const formattedDate = metadata?.updatedAt
    ? (() => {
        try {
          const d = new Date(metadata.updatedAt);
          if (isNaN(d.getTime())) return null;
          return d.toLocaleDateString("en-US", {
            year: "numeric",
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
          });
        } catch {
          return null;
        }
      })()
    : null;

  return (
    <div className="sticky bottom-0 z-10 -mx-3 sm:-mx-5 lg:-mx-6 -mb-3 sm:-mb-5 lg:-mb-6 border-t border-zinc-200 dark:border-zinc-800 bg-white/90 dark:bg-zinc-950/90 backdrop-blur-md p-4 sm:px-6">
      <div className="mx-auto flex max-w-screen-2xl flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        {/* Metadata display */}
        <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
          <Clock className="h-4 w-4 shrink-0 text-zinc-400" />
          {formattedDate ? (
            <div>
              <span>Last updated: </span>
              <strong className="text-zinc-700 dark:text-zinc-300 font-medium">
                {formattedDate}
              </strong>
              {metadata?.updatedBy && (
                <span>
                  {" "}
                  by{" "}
                  <strong className="text-zinc-700 dark:text-zinc-300 font-medium">
                    {metadata.updatedBy.name || "Administrator"}
                  </strong>
                  {metadata.updatedBy.email && (
                    <span className="text-zinc-400 dark:text-zinc-500">
                      {" "}
                      ({metadata.updatedBy.email})
                    </span>
                  )}
                </span>
              )}
            </div>
          ) : (
            <span>Default system settings applied (no revisions logged)</span>
          )}

          {onOpenLogs ? (
            <button
              type="button"
              onClick={onOpenLogs}
              className="inline-flex items-center gap-1 font-semibold text-blue-600 dark:text-blue-400 hover:underline shrink-0 ml-1 cursor-pointer"
              title="View settings change logs"
            >
              <span>View Change Logs</span>
              <ExternalLink className="h-3 w-3" />
            </button>
          ) : (
            <Link
              href="/activity-logs?resource=system"
              className="inline-flex items-center gap-1 font-semibold text-blue-600 dark:text-blue-400 hover:underline shrink-0 ml-1"
              title="View system changes in Activity Logs"
            >
              <span>View Change Logs</span>
              <ExternalLink className="h-3 w-3" />
            </Link>
          )}
        </div>

        {/* Action buttons (Super Admin only) */}
        {isSuperAdmin ? (
          <div className="flex items-center justify-end gap-3">
            {hasRevision === false && isDirty && (
              <span className="text-xs text-amber-600 dark:text-amber-400 font-medium">
                Revision unavailable. Refresh to enable save.
              </span>
            )}

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!isDirty || isSaving}
              onClick={onDiscard}
              className="gap-1.5 text-xs text-zinc-700 dark:text-zinc-300"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Discard Changes
            </Button>

            <Button
              type="button"
              size="sm"
              disabled={
                !isDirty || isSaving || hasErrors || hasRevision === false
              }
              onClick={onSave}
              className="gap-1.5 text-xs bg-blue-600 hover:bg-blue-700 text-white shadow-xs font-semibold"
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Saving Changes...
                </>
              ) : (
                <>
                  <Save className="h-3.5 w-3.5" />
                  Save Changes
                </>
              )}
            </Button>
          </div>
        ) : (
          <div className="text-xs text-zinc-400 italic">
            Read-only mode: changes cannot be saved
          </div>
        )}
      </div>
    </div>
  );
};
