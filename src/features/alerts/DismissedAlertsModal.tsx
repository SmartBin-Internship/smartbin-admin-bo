"use client";

import React from "react";
import { X, EyeOff, RotateCcw, CheckCheck, Clock } from "lucide-react";
import { DEFAULT_DISMISSAL_TTL_MS } from "./alertDismissal.utils";

export interface DismissedItemEntry {
  id: string;
  title: string;
  severity?: string;
  source?: string;
  locationName?: string | null;
  district?: string | null;
  dismissedAt?: number;
}

interface DismissedAlertsModalProps {
  isOpen: boolean;
  onClose: () => void;
  dismissedAlerts: DismissedItemEntry[];
  onRestoreOne: (alertId: string, alertTitle: string) => void;
  onRestoreAll: () => void;
}

function formatRemainingTime(dismissedAt?: number): string {
  if (!dismissedAt) return "Expires in ~24h";
  const now = Date.now();
  const elapsed = now - dismissedAt;
  const remainingMs = Math.max(0, DEFAULT_DISMISSAL_TTL_MS - elapsed);
  const remainingHours = Math.ceil(remainingMs / (3600 * 1000));
  if (remainingHours <= 1) {
    const remainingMins = Math.max(1, Math.ceil(remainingMs / (60 * 1000)));
    return `Expires in ${remainingMins}m`;
  }
  return `Expires in ~${remainingHours}h`;
}

export default function DismissedAlertsModal({
  isOpen,
  onClose,
  dismissedAlerts,
  onRestoreOne,
  onRestoreAll,
}: DismissedAlertsModalProps) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="dismissed-alerts-title"
      className="fixed inset-0 z-[70] flex items-center justify-center p-4"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-zinc-950/50 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Modal Dialog */}
      <div className="relative w-full max-w-lg bg-white dark:bg-zinc-950 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden z-10 animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="flex items-start justify-between p-5 border-b border-zinc-100 dark:border-zinc-800">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 shrink-0">
              <EyeOff className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3
                  id="dismissed-alerts-title"
                  className="text-base font-bold text-zinc-900 dark:text-white"
                >
                  Dismissed Alerts
                </h3>
                <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300">
                  {dismissedAlerts.length}
                </span>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Hidden active alerts. Restore individually or wait for 24h
                auto-expiry.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded-xl text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* List of Dismissed Alerts */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5 divide-y divide-zinc-100 dark:divide-zinc-800/60">
          {dismissedAlerts.length === 0 ? (
            <div className="text-center py-10 space-y-2">
              <div className="w-10 h-10 rounded-full bg-zinc-100 dark:bg-zinc-900 text-zinc-400 flex items-center justify-center mx-auto">
                <CheckCheck className="w-5 h-5" />
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 font-medium">
                No alerts are currently dismissed.
              </p>
            </div>
          ) : (
            dismissedAlerts.map((item, idx) => {
              const severityUpper = (item.severity || "INFO").toUpperCase();
              const isCritical = severityUpper === "CRITICAL";
              const isWarning = severityUpper === "WARNING";

              return (
                <div
                  key={item.id}
                  className={`flex items-center justify-between gap-3 ${
                    idx > 0 ? "pt-2.5" : ""
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold uppercase rounded-md tracking-wider ${
                          isCritical
                            ? "bg-rose-50 text-rose-600 border border-rose-200 dark:bg-rose-950/40 dark:border-rose-900/50 dark:text-rose-400"
                            : isWarning
                              ? "bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:border-amber-900/50 dark:text-amber-400"
                              : "bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/40 dark:border-blue-900/50 dark:text-blue-400"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isCritical
                              ? "bg-rose-500"
                              : isWarning
                                ? "bg-amber-500"
                                : "bg-blue-500"
                          }`}
                        />
                        {severityUpper}
                      </span>
                      <h4 className="text-xs font-bold text-zinc-900 dark:text-white truncate">
                        {item.title}
                      </h4>
                    </div>

                    <div className="flex items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                      {item.source && <span>{item.source}</span>}
                      {(item.locationName || item.district) && (
                        <>
                          <span>•</span>
                          <span className="truncate">
                            {item.locationName || item.district}
                          </span>
                        </>
                      )}
                      <span>•</span>
                      <span className="inline-flex items-center gap-1 text-zinc-400">
                        <Clock className="w-3 h-3" />
                        {formatRemainingTime(item.dismissedAt)}
                      </span>
                    </div>
                  </div>

                  {/* Individual Restore Button */}
                  <button
                    type="button"
                    onClick={() => onRestoreOne(item.id, item.title)}
                    className="h-8 shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:border-blue-500 hover:text-blue-600 dark:hover:border-blue-400 dark:hover:text-blue-400 hover:bg-blue-50/50 dark:hover:bg-blue-950/30 transition-colors shadow-2xs cursor-pointer active:scale-95"
                    title={`Restore "${item.title}" to active view`}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restore</span>
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-zinc-100 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/40 flex items-center justify-between gap-3">
          <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
            Auto-expires 24h after dismissal
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-8.5 px-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              Close
            </button>
            {dismissedAlerts.length > 0 && (
              <button
                type="button"
                onClick={onRestoreAll}
                className="h-8.5 inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs hover:shadow-blue-600/20 active:scale-95 transition-all cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restore All ({dismissedAlerts.length})</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
