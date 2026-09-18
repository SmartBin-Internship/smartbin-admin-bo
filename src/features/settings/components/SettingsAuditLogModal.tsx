"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import { CategoryMetadata, SettingCategory } from "@/types/settings.types";
import {
  fetchActivityLogs,
  ActivityLogRecord,
} from "@/services/activity-log.service";
import { Button } from "@/components/ui/button";
import {
  History,
  X,
  Clock,
  User,
  ShieldCheck,
  RefreshCw,
  Bell,
  Code2,
  Wrench,
  CheckCircle2,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface SettingsAuditLogModalProps {
  isOpen: boolean;
  onClose: () => void;
  metadata: Record<SettingCategory, CategoryMetadata>;
  activeCategory: SettingCategory;
}

export interface SettingsAuditItem extends ActivityLogRecord {
  category?: SettingCategory;
}

const CATEGORY_ICONS: Record<
  SettingCategory,
  React.ComponentType<{ className?: string }>
> = {
  authentication: ShieldCheck,
  notifications: Bell,
  api: Code2,
  maintenance: Wrench,
};

const CATEGORY_NAMES: Record<SettingCategory, string> = {
  authentication: "Authentication & Security",
  notifications: "Notifications",
  api: "API Configuration",
  maintenance: "Maintenance Mode",
};

const PAGE_SIZE = 5;

function inferCategoryFromDetails(
  details?: string | null,
): SettingCategory | undefined {
  if (!details) return undefined;
  const lower = details.toLowerCase();
  if (
    lower.includes("auth") ||
    lower.includes("password") ||
    lower.includes("security") ||
    lower.includes("session") ||
    lower.includes("login") ||
    lower.includes("lockout")
  ) {
    return "authentication";
  }
  if (
    lower.includes("notif") ||
    lower.includes("email") ||
    lower.includes("alert") ||
    lower.includes("digest")
  ) {
    return "notifications";
  }
  if (
    lower.includes("api") ||
    lower.includes("public api") ||
    lower.includes("apiversion")
  ) {
    return "api";
  }
  if (lower.includes("maintenance") || lower.includes("maintenance mode")) {
    return "maintenance";
  }
  return undefined;
}

async function fetchCombinedSettingsLogs(
  metadata: Record<SettingCategory, CategoryMetadata>,
): Promise<SettingsAuditItem[]> {
  // Primary source: server-side activity logs (shared across all browsers and roles)
  let serverData: ActivityLogRecord[] = [];
  try {
    const response = await fetchActivityLogs({
      resource: "system",
      limit: 50,
      sortBy: "createdAt",
      sortOrder: "DESC",
    });
    serverData = Array.isArray(response?.data) ? response.data : [];
  } catch {
    // Server logs unavailable — fallback to metadata-only records below
  }

  // Secondary source: category metadata (latest revision per category)
  const categories: SettingCategory[] = [
    "authentication",
    "notifications",
    "api",
    "maintenance",
  ];
  const metadataRecords: SettingsAuditItem[] = [];
  for (const cat of categories) {
    const meta = metadata[cat];
    if (meta?.updatedAt) {
      metadataRecords.push({
        id: `meta-${cat}-${meta.updatedAt}`,
        category: cat,
        action: "UPDATE",
        resource: "system",
        details: `Updated ${CATEGORY_NAMES[cat]} settings`,
        userName: meta.updatedBy?.name || "Super Admin",
        userEmail: meta.updatedBy?.email || "",
        userRole: "SUPER_ADMIN",
        status: "SUCCESS",
        createdAt: meta.updatedAt,
      });
    }
  }

  const serverItems: SettingsAuditItem[] = serverData.map((item) => ({
    ...item,
    category: inferCategoryFromDetails(item.details),
  }));

  const combined: SettingsAuditItem[] = [...metadataRecords, ...serverItems];

  // Deduplicate by time+details+user signature
  const seen = new Map<string, SettingsAuditItem>();
  const deduplicated: SettingsAuditItem[] = [];

  for (const item of combined) {
    const timeKey = item.createdAt ? item.createdAt.slice(0, 16) : "";
    const sig = `${timeKey}-${item.details}-${item.userName}`;

    const existing = seen.get(sig) || seen.get(item.id);
    if (!existing) {
      seen.set(sig, item);
      seen.set(item.id, item);
      deduplicated.push(item);
    } else {
      if (!existing.category && item.category) {
        existing.category = item.category;
      }
    }
  }

  deduplicated.sort((a, b) => {
    const timeA = new Date(a.createdAt).getTime();
    const timeB = new Date(b.createdAt).getTime();
    return timeB - timeA;
  });

  return deduplicated;
}

export const SettingsAuditLogModal: React.FC<SettingsAuditLogModalProps> = ({
  isOpen,
  onClose,
  metadata,
  activeCategory,
}) => {
  const [logs, setLogs] = useState<SettingsAuditItem[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [selectedCategory, setSelectedCategory] = useState<
    SettingCategory | "all"
  >("all");

  const handleClose = useCallback(() => {
    setSelectedCategory("all");
    setCurrentPage(1);
    onClose();
  }, [onClose]);

  const handleRefresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchCombinedSettingsLogs(metadata);
      setLogs(data);
      setCurrentPage(1);
    } catch {
      setError("Unable to process settings logs.");
    } finally {
      setLoading(false);
    }
  }, [metadata]);

  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    fetchCombinedSettingsLogs(metadata)
      .then((data) => {
        if (!isMounted) return;
        setLogs(data);
      })
      .catch(() => {
        if (!isMounted) return;
        setError("Unable to process settings logs.");
      });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      isMounted = false;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, handleClose, metadata]);

  const formatDate = (isoString?: string | null): string => {
    if (!isoString) return "Default system state (no edits recorded)";
    try {
      const d = new Date(isoString);
      if (isNaN(d.getTime())) return "Unknown date";
      return d.toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      });
    } catch {
      return "Unknown date";
    }
  };

  const categories: SettingCategory[] = [
    "authentication",
    "notifications",
    "api",
    "maintenance",
  ];

  // Category logs selection
  const displayLogs = useMemo(() => {
    if (selectedCategory === "all") return logs;
    return logs.filter((item) => item.category === selectedCategory);
  }, [logs, selectedCategory]);

  // Pagination calculations (5 rows per page)
  const totalPages = Math.max(1, Math.ceil(displayLogs.length / PAGE_SIZE));
  const startIndex = (currentPage - 1) * PAGE_SIZE;
  const paginatedLogs = displayLogs.slice(startIndex, startIndex + PAGE_SIZE);
  const startRecordNum = displayLogs.length === 0 ? 0 : startIndex + 1;
  const endRecordNum = Math.min(startIndex + PAGE_SIZE, displayLogs.length);

  const handleSelectCategory = (cat: SettingCategory) => {
    setSelectedCategory((prev) => (prev === cat ? "all" : cat));
    setCurrentPage(1);
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-logs-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
    >
      {/* Backdrop */}
      <div
        onClick={handleClose}
        className="fixed inset-0 bg-zinc-950/60 backdrop-blur-xs transition-opacity"
      />

      {/* Modal Container */}
      <div className="relative w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xl transition-all overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800/80 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
              <History className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="settings-logs-title"
                className="text-lg font-bold text-zinc-900 dark:text-zinc-100"
              >
                Settings Change Logs
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Track recent modifications made to the Settings module by
                administrators (showing latest 50 records, 5 records per page).
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={loading}
              title="Refresh logs"
              className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-300 transition-colors disabled:opacity-50"
            >
              <RefreshCw
                className={cn(
                  "h-4 w-4",
                  loading && "animate-spin text-blue-600",
                )}
              />
            </button>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close dialog"
              className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-300 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Section 1: Category Revisions Overview (Clickable to switch category logs) */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Latest Category Revisions
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {categories.map((cat) => {
                const Icon = CATEGORY_ICONS[cat];
                const meta = metadata[cat];
                const isCurrent = cat === activeCategory;
                const isSelected = selectedCategory === cat;

                return (
                  <button
                    type="button"
                    key={cat}
                    onClick={() => handleSelectCategory(cat)}
                    className={cn(
                      "w-full text-left rounded-xl border p-3.5 transition-all cursor-pointer",
                      isSelected
                        ? "border-blue-500 bg-blue-50/50 dark:border-blue-500/80 dark:bg-blue-950/30 ring-1 ring-blue-500/40"
                        : isCurrent
                          ? "border-blue-200 dark:border-blue-900/60 bg-blue-50/20 dark:bg-blue-950/10 hover:border-zinc-300 dark:hover:border-zinc-700"
                          : "border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-800/40 hover:border-zinc-300 dark:hover:border-zinc-700 hover:bg-zinc-100/60 dark:hover:bg-zinc-800/60",
                    )}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <Icon
                          className={cn(
                            "h-4 w-4",
                            isSelected
                              ? "text-blue-600 dark:text-blue-400"
                              : "text-zinc-500 dark:text-zinc-400",
                          )}
                        />
                        <span
                          className={cn(
                            "text-xs font-bold",
                            isSelected
                              ? "text-blue-950 dark:text-blue-100"
                              : "text-zinc-900 dark:text-zinc-100",
                          )}
                        >
                          {CATEGORY_NAMES[cat]}
                        </span>
                      </div>
                      {isSelected ? (
                        <span className="rounded-md bg-blue-600 text-white px-1.5 py-0.5 text-[10px] font-medium">
                          Viewing
                        </span>
                      ) : isCurrent ? (
                        <span className="rounded-md bg-blue-100 dark:bg-blue-900/60 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700 dark:text-blue-300">
                          Active Tab
                        </span>
                      ) : null}
                    </div>

                    <div className="space-y-1 text-xs">
                      <div className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400">
                        <Clock className="h-3 w-3 shrink-0 text-zinc-400" />
                        <span className="truncate">
                          {formatDate(meta?.updatedAt)}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400">
                        <User className="h-3 w-3 shrink-0 text-zinc-400" />
                        {meta?.updatedBy ? (
                          <span className="truncate">
                            <strong className="text-zinc-900 dark:text-zinc-200">
                              {meta.updatedBy.name || "Super Admin"}
                            </strong>
                            {meta.updatedBy.email && (
                              <span className="text-zinc-400 ml-1">
                                ({meta.updatedBy.email})
                              </span>
                            )}
                          </span>
                        ) : (
                          <span className="italic text-zinc-400">
                            System baseline
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 2: Detailed Activity Trail for Settings (Paginated at 5 rows) */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                {selectedCategory === "all"
                  ? "All Settings Logs"
                  : `${CATEGORY_NAMES[selectedCategory]} Logs`}
              </h3>
              <div className="flex items-center gap-2">
                {selectedCategory !== "all" && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory("all");
                      setCurrentPage(1);
                    }}
                    className="text-xs text-blue-600 dark:text-blue-400 hover:underline font-medium"
                  >
                    View All Logs
                  </button>
                )}
                <span className="text-xs text-zinc-400">
                  {displayLogs.length}{" "}
                  {displayLogs.length === 1 ? "record" : "records"} (latest 50,
                  5 per page)
                </span>
              </div>
            </div>

            {loading ? (
              <div className="flex flex-col items-center justify-center py-10 gap-2">
                <RefreshCw className="h-6 w-6 animate-spin text-blue-600" />
                <p className="text-xs text-zinc-500">
                  Loading settings audit records...
                </p>
              </div>
            ) : error ? (
              <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/60 dark:bg-amber-950/20 p-4 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
                <div>
                  <p className="font-semibold">
                    Notice regarding audit records:
                  </p>
                  <p className="mt-0.5 text-amber-800 dark:text-amber-300">
                    Detailed system logs are scoped by the server. You can
                    always view the latest category modification dates and
                    administrators in the summary cards above.
                  </p>
                </div>
              </div>
            ) : displayLogs.length === 0 ? (
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-800/20 p-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
                <CheckCircle2 className="mx-auto h-7 w-7 text-zinc-400 mb-2" />
                <p className="font-medium text-zinc-700 dark:text-zinc-300">
                  {selectedCategory === "all"
                    ? "No explicit activity log records for settings modifications yet."
                    : `No activity log records found for ${CATEGORY_NAMES[selectedCategory]}.`}
                </p>
                <p className="mt-1">
                  The latest revision timestamps and admin editors are displayed
                  in the summary cards above.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden shadow-2xs">
                  {paginatedLogs.map((log) => (
                    <div
                      key={log.id}
                      className="p-3.5 hover:bg-zinc-50/80 dark:hover:bg-zinc-800/50 transition-colors flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="inline-flex items-center rounded-md bg-blue-50 dark:bg-blue-950 px-2 py-0.5 text-[11px] font-semibold text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900">
                            {log.action}
                          </span>
                          {log.category && (
                            <span className="inline-flex items-center rounded-md bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-700">
                              {CATEGORY_NAMES[log.category]}
                            </span>
                          )}
                          <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                            {log.details || "System Settings Updated"}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                          <span>
                            By:{" "}
                            <strong className="text-zinc-700 dark:text-zinc-300">
                              {log.userName || log.userEmail || "Super Admin"}
                            </strong>
                          </span>
                          {log.userRole && (
                            <span className="text-[10px] rounded bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.2 font-mono">
                              {log.userRole}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="text-right sm:shrink-0 text-xs text-zinc-400 dark:text-zinc-500">
                        {formatDate(log.createdAt)}
                      </div>
                    </div>
                  ))}
                </div>

                {/* 5-Row Pagination Control */}
                {displayLogs.length > 0 && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-zinc-50/70 dark:bg-zinc-850/50 border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs text-zinc-600 dark:text-zinc-400">
                    <span className="font-semibold text-zinc-700 dark:text-zinc-300 uppercase tracking-wide text-[11px]">
                      SHOWING {startRecordNum}–{endRecordNum} OF{" "}
                      {displayLogs.length} RECENT RECORDS (LATEST 50)
                    </span>

                    <div className="flex items-center gap-1.5 self-end sm:self-auto">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={currentPage <= 1}
                        onClick={() =>
                          setCurrentPage((p) => Math.max(1, p - 1))
                        }
                        className="h-7 px-2.5 text-xs gap-1 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 disabled:opacity-40"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                        <span>Previous</span>
                      </Button>

                      <span className="px-2 font-medium text-zinc-700 dark:text-zinc-300">
                        Page {currentPage} of {totalPages}
                      </span>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={currentPage >= totalPages}
                        onClick={() =>
                          setCurrentPage((p) => Math.min(totalPages, p + 1))
                        }
                        className="h-7 px-2.5 text-xs gap-1 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 disabled:opacity-40"
                      >
                        <span>Next</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-zinc-100 dark:border-zinc-800/80 px-6 py-3.5 bg-zinc-50/50 dark:bg-zinc-900 flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
            <span>Viewing latest 50 records.</span>
            <Link
              href="/activity-logs?resource=system"
              className="text-blue-600 dark:text-blue-400 hover:underline font-medium inline-flex items-center gap-1"
            >
              <span>View Full Audit Logs</span>
              <ExternalLink className="h-3 w-3" />
            </Link>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleClose}
            className="text-xs self-end sm:self-auto"
          >
            Close
          </Button>
        </div>
      </div>
    </div>
  );
};
