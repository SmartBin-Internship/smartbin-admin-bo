"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  fetchActivityLogs,
  fetchActivityLogStats,
  fetchActivityLogById,
  exportActivityLogsFile,
  ActivityLogRecord,
  ActivityLogStats,
  ActivityStatus,
} from "@/services/activity-log.service";
import ActivityLogSummaryKpis from "./ActivityLogSummaryKpis";
import ActivityLogFilterBar from "./ActivityLogFilterBar";
import ActivityLogDataTable from "./ActivityLogDataTable";
import ActivityLogPagination from "./ActivityLogPagination";
import ActivityLogDetailsDrawer from "./ActivityLogDetailsDrawer";
import { AlertTriangle, X } from "lucide-react";
import {
  isHighImpactLog,
  isCreatedToday,
  getLocalTodayStartISO,
  getLocalTodayEndISO,
} from "./types";

export default function ActivityLogsPage() {
  // Data state
  const [logs, setLogs] = useState<ActivityLogRecord[]>([]);
  const [unfilteredTodayLogs, setUnfilteredTodayLogs] = useState<
    ActivityLogRecord[]
  >([]);
  const [stats, setStats] = useState<ActivityLogStats | null>(null);
  const [total, setTotal] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);

  // Loading & error states
  const [loading, setLoading] = useState<boolean>(true);
  const [statsLoading, setStatsLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [exporting, setExporting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [statsError, setStatsError] = useState<string | null>(null);

  // Request race-condition and drawer tracking refs
  const fetchSequenceRef = useRef<number>(0);
  const activeDrawerLogIdRef = useRef<string | null>(null);

  // Active drawer
  const [selectedLog, setSelectedLog] = useState<ActivityLogRecord | null>(
    null,
  );

  // Query & Filter states
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(20);
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [debouncedSearch, setDebouncedSearch] = useState<string>("");
  const [resourceFilter, setResourceFilter] = useState<string>("all");
  const [actionFilter, setActionFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | ActivityStatus>(
    "all",
  );
  const [districtFilter, setDistrictFilter] = useState<string>("");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");

  // Debounce search term changes by 350ms (clears immediately on empty string to avoid ghost searches)
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, []);

  const handleSearchChange = (val: string) => {
    setSearchTerm(val);
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
      searchTimeoutRef.current = null;
    }
    if (!val.trim()) {
      setDebouncedSearch("");
      setPage(1);
      return;
    }
    searchTimeoutRef.current = setTimeout(() => {
      setDebouncedSearch(val);
      setPage(1);
    }, 350);
  };

  // Check if any filters are active
  const hasActiveFilters = Boolean(
    searchTerm.trim() ||
    resourceFilter !== "all" ||
    actionFilter !== "all" ||
    statusFilter !== "all" ||
    districtFilter.trim() ||
    startDate ||
    endDate,
  );

  // Check if Today date filter is active (using local timezone)
  const isTodayFilterActive = Boolean(
    startDate &&
    endDate &&
    isCreatedToday(startDate) &&
    isCreatedToday(endDate),
  );

  const handleToggleTodayFilter = () => {
    if (isTodayFilterActive) {
      setStartDate("");
      setEndDate("");
    } else {
      setStartDate(getLocalTodayStartISO());
      setEndDate(getLocalTodayEndISO());
    }
    setPage(1);
  };

  // Fetch Activity Logs whenever filters or pagination change
  useEffect(() => {
    const seq = ++fetchSequenceRef.current;

    fetchActivityLogs({
      page,
      limit,
      search: debouncedSearch.trim() || undefined,
      resource: resourceFilter !== "all" ? resourceFilter : undefined,
      action: actionFilter !== "all" ? actionFilter : undefined,
      status: statusFilter !== "all" ? statusFilter : undefined,
      district: districtFilter.trim() || undefined,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      sortBy: "createdAt",
      sortOrder: "DESC",
    })
      .then((res) => {
        if (seq !== fetchSequenceRef.current) return;
        const rawItems = Array.isArray(res?.data) ? res.data : [];
        const todayItems = rawItems.filter((l) => isCreatedToday(l.createdAt));
        if (todayItems.length > 0) {
          setUnfilteredTodayLogs((prev) => {
            const map = new Map<string, ActivityLogRecord>();
            prev.forEach((item) => map.set(item.id, item));
            todayItems.forEach((item) => map.set(item.id, item));
            return Array.from(map.values());
          });
        }
        const logItems =
          actionFilter === "HIGH_IMPACT"
            ? rawItems.filter(isHighImpactLog)
            : rawItems;
        setLogs(logItems);
        setTotal(
          actionFilter === "HIGH_IMPACT" && rawItems.length !== logItems.length
            ? logItems.length
            : (res?.meta?.total ?? logItems.length),
        );
        setTotalPages(
          actionFilter === "HIGH_IMPACT" && rawItems.length !== logItems.length
            ? Math.ceil(logItems.length / limit) || 1
            : (res?.meta?.totalPages ??
                (Math.ceil(logItems.length / limit) || 1)),
        );
        setError(null);
      })
      .catch((err: unknown) => {
        if (seq !== fetchSequenceRef.current) return;
        const msg =
          err instanceof Error
            ? err.message
            : "Failed to load activity logs from server";
        setError(msg);
      })
      .finally(() => {
        if (seq === fetchSequenceRef.current) {
          setLoading(false);
        }
      });
  }, [
    page,
    limit,
    debouncedSearch,
    resourceFilter,
    actionFilter,
    statusFilter,
    districtFilter,
    startDate,
    endDate,
  ]);

  // Fetch Stats Summary on initial mount
  useEffect(() => {
    let cancelled = false;

    fetchActivityLogStats()
      .then((data) => {
        if (cancelled) return;
        setStats(data);
        setStatsError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const msg =
          err instanceof Error
            ? err.message
            : "Failed to load activity log stats";
        console.error("Failed to load activity log stats", err);
        setStatsError(msg);
        setStats(null);
      })
      .finally(() => {
        if (!cancelled) {
          setStatsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Handle Refresh with race condition guard and Promise.allSettled
  const handleRefresh = async () => {
    const seq = ++fetchSequenceRef.current;
    setRefreshing(true);
    setLoading(true);
    setStatsLoading(true);

    try {
      const [logsRes, statsRes] = await Promise.allSettled([
        fetchActivityLogs({
          page,
          limit,
          search: debouncedSearch.trim() || undefined,
          resource: resourceFilter !== "all" ? resourceFilter : undefined,
          action: actionFilter !== "all" ? actionFilter : undefined,
          status: statusFilter !== "all" ? statusFilter : undefined,
          district: districtFilter.trim() || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          sortBy: "createdAt",
          sortOrder: "DESC",
        }),
        fetchActivityLogStats(),
      ]);

      // Stats are global aggregates and can safely update regardless of in-flight filter changes
      if (statsRes.status === "fulfilled") {
        setStats(statsRes.value);
        setStatsError(null);
      } else {
        const msg =
          statsRes.reason instanceof Error
            ? statsRes.reason.message
            : "Failed to refresh activity log stats";
        setStatsError(msg);
        setStats(null);
      }

      // If newer filters were applied while refresh was in-flight, discard stale table data
      if (seq === fetchSequenceRef.current) {
        if (logsRes.status === "fulfilled") {
          const rawItems = Array.isArray(logsRes.value?.data)
            ? logsRes.value.data
            : [];
          const todayItems = rawItems.filter((l) =>
            isCreatedToday(l.createdAt),
          );
          if (todayItems.length > 0) {
            setUnfilteredTodayLogs((prev) => {
              const map = new Map<string, ActivityLogRecord>();
              prev.forEach((item) => map.set(item.id, item));
              todayItems.forEach((item) => map.set(item.id, item));
              return Array.from(map.values());
            });
          }
          const logItems =
            actionFilter === "HIGH_IMPACT"
              ? rawItems.filter(isHighImpactLog)
              : rawItems;
          setLogs(logItems);
          setTotal(
            actionFilter === "HIGH_IMPACT" &&
              rawItems.length !== logItems.length
              ? logItems.length
              : (logsRes.value?.meta?.total ?? logItems.length),
          );
          setTotalPages(
            actionFilter === "HIGH_IMPACT" &&
              rawItems.length !== logItems.length
              ? Math.ceil(logItems.length / limit) || 1
              : (logsRes.value?.meta?.totalPages ??
                  (Math.ceil(logItems.length / limit) || 1)),
          );
          setError(null);
        } else {
          const msg =
            logsRes.reason instanceof Error
              ? logsRes.reason.message
              : "Failed to refresh activity logs";
          setError(msg);
        }
      }
    } finally {
      // Always reset refreshing and statsLoading once this refresh completes,
      // preventing stuck disabled buttons and skeleton loaders even if filters changed!
      setRefreshing(false);
      setStatsLoading(false);
      if (seq === fetchSequenceRef.current) {
        setLoading(false);
      }
    }
  };

  // Reset all filters (clears pending search debounce timer to prevent ghost search)
  const handleResetFilters = () => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
      searchTimeoutRef.current = null;
    }
    setSearchTerm("");
    setDebouncedSearch("");
    setResourceFilter("all");
    setActionFilter("all");
    setStatusFilter("all");
    setDistrictFilter("");
    setStartDate("");
    setEndDate("");
    setPage(1);
  };

  // Handle Export
  const handleExport = async (format: "csv" | "json") => {
    setExporting(true);
    try {
      await exportActivityLogsFile({
        format,
        search: debouncedSearch.trim() || undefined,
        resource: resourceFilter !== "all" ? resourceFilter : undefined,
        action: actionFilter !== "all" ? actionFilter : undefined,
        status: statusFilter !== "all" ? statusFilter : undefined,
        district: districtFilter.trim() || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      alert(`Export failed: ${msg}`);
    } finally {
      setExporting(false);
    }
  };

  // Handle Log Click to open Details Drawer (guards against closed drawer reopening)
  const handleSelectLog = async (log: ActivityLogRecord) => {
    activeDrawerLogIdRef.current = log.id;
    setSelectedLog(log);
    try {
      const fullLog = await fetchActivityLogById(log.id);
      if (activeDrawerLogIdRef.current === log.id) {
        setSelectedLog(fullLog);
      }
    } catch {
      // Fallback to currently selected row data
    }
  };

  const handleCloseDrawer = () => {
    activeDrawerLogIdRef.current = null;
    setSelectedLog(null);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-zinc-900 text-slate-800 dark:text-zinc-100 flex flex-col">
      <main className="flex-1 p-6 space-y-6 overflow-y-auto">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              Activity Logs
            </h1>
            <p className="text-sm text-slate-500 dark:text-zinc-400">
              Immutable audit trail of system operations, administrative
              changes, and device telemetry events.
            </p>
          </div>
        </div>

        {/* Error Alert if any */}
        {error && (
          <div className="flex items-center justify-between p-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 rounded-xl text-xs text-rose-800 dark:text-rose-300 shadow-xs">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => setError(null)}
              className="text-rose-500 hover:text-rose-700 dark:hover:text-rose-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Stats Summary KPIs */}
        <ActivityLogSummaryKpis
          stats={stats}
          statsError={statsError}
          recentLogs={logs}
          todayLogs={unfilteredTodayLogs}
          loading={statsLoading}
          selectedStatusFilter={statusFilter}
          onSelectStatusFilter={(st) => {
            setStatusFilter(st);
            setPage(1);
          }}
          selectedActionFilter={actionFilter}
          onSelectActionFilter={(act) => {
            setActionFilter(act);
            setPage(1);
          }}
          isTodayActive={isTodayFilterActive}
          onToggleTodayFilter={handleToggleTodayFilter}
        />

        {/* Filter Bar */}
        <ActivityLogFilterBar
          searchTerm={searchTerm}
          onSearchChange={handleSearchChange}
          resourceFilter={resourceFilter}
          onResourceFilterChange={(r) => {
            setResourceFilter(r);
            setPage(1);
          }}
          actionFilter={actionFilter}
          onActionFilterChange={(a) => {
            setActionFilter(a);
            setPage(1);
          }}
          statusFilter={statusFilter}
          onStatusFilterChange={(st) => {
            setStatusFilter(st);
            setPage(1);
          }}
          districtFilter={districtFilter}
          onDistrictFilterChange={(d) => {
            setDistrictFilter(d);
            setPage(1);
          }}
          startDate={startDate}
          onStartDateChange={(sd) => {
            setStartDate(sd);
            setPage(1);
          }}
          endDate={endDate}
          onEndDateChange={(ed) => {
            setEndDate(ed);
            setPage(1);
          }}
          onResetFilters={handleResetFilters}
          onRefresh={handleRefresh}
          refreshing={refreshing}
          onExport={handleExport}
          exporting={exporting}
          hasActiveFilters={hasActiveFilters}
        />

        {/* Logs Data Table */}
        <ActivityLogDataTable
          logs={logs}
          loading={loading}
          selectedLogId={selectedLog?.id}
          onSelectLog={handleSelectLog}
          onClearFilters={hasActiveFilters ? handleResetFilters : undefined}
        />

        {/* Pagination Footer */}
        <ActivityLogPagination
          page={page}
          limit={limit}
          total={total}
          totalPages={totalPages}
          onPageChange={setPage}
          onLimitChange={(newLimit) => {
            setLimit(newLimit);
            setPage(1);
          }}
        />

        {/* Inspection Details Drawer */}
        <ActivityLogDetailsDrawer
          log={selectedLog}
          onClose={handleCloseDrawer}
        />
      </main>
    </div>
  );
}
