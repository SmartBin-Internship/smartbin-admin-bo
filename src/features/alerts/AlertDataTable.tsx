"use client";

import React, { useState, useMemo, useEffect } from "react";
import {
  AlertCircle,
  Radio,
  Trash2,
  Database,
  Server,
  Activity,
  MapPin,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  MoreVertical,
  Trash,
  Eye,
  Check,
  Copy,
  Clock,
  Wifi,
  Cpu,
  CheckSquare,
  RotateCcw,
  User,
  Building2,
} from "lucide-react";
import { AlertItem, AlertSourceType } from "@/services/alert.service";

interface AlertDataTableProps {
  alerts: AlertItem[];
  loading?: boolean;
  selectedAlertId?: string | null;
  selectedIds?: string[];
  onToggleSelect?: (id: string) => void;
  onToggleSelectAll?: () => void;
  onSelectAlert: (alert: AlertItem) => void;
  onAcknowledgeAlert: (alert: AlertItem) => void;
  onOpenResolveModal: (alert: AlertItem) => void;
  onDeleteAlert: (alert: AlertItem) => void;
  canManage?: boolean;
  onResetFilters?: () => void;
}

export default function AlertDataTable({
  alerts,
  loading = false,
  selectedAlertId,
  selectedIds = [],
  onToggleSelect,
  onToggleSelectAll,
  onSelectAlert,
  onAcknowledgeAlert,
  onOpenResolveModal,
  onDeleteAlert,
  canManage = true,
  onResetFilters,
}: AlertDataTableProps) {
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number | "all">(10);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [menuPosition, setMenuPosition] = useState<{
    top: number;
    left: number;
  } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isSelectionMode, setIsSelectionMode] = useState(false);

  // Close dropdown on scroll or resize
  useEffect(() => {
    if (!openMenuId) return;

    const handleScrollOrResize = () => {
      setOpenMenuId(null);
    };

    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("resize", handleScrollOrResize);
    return () => {
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, [openMenuId]);

  // Safely guard alerts prop
  const safeAlerts = useMemo(
    () => (Array.isArray(alerts) ? alerts : []),
    [alerts],
  );

  // Pagination calculations
  const itemsPerPage =
    pageSize === "all" ? Math.max(1, safeAlerts.length) : pageSize;
  const totalItems = safeAlerts.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
  const validCurrentPage = Math.min(Math.max(1, currentPage), totalPages);

  const startIndex = (validCurrentPage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, totalItems);
  const currentAlerts =
    pageSize === "all" ? safeAlerts : safeAlerts.slice(startIndex, endIndex);

  // Only show checkboxes when explicitly entering selection mode or when items are selected
  const showCheckboxes = isSelectionMode || selectedIds.length > 0;
  const isAllSelected =
    currentAlerts.length > 0 &&
    currentAlerts.every((a) => selectedIds.includes(a.id));
  const isSomeSelected =
    currentAlerts.some((a) => selectedIds.includes(a.id)) && !isAllSelected;

  const handleCopySubSource = (
    text: string,
    id: string,
    e: React.MouseEvent,
  ) => {
    e.stopPropagation();
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const getSourceIcon = (type: AlertSourceType) => {
    switch (type) {
      case "GATEWAY":
        return (
          <Radio className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
        );
      case "SMARTBIN":
        return (
          <Trash2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
        );
      case "DATABASE":
        return (
          <Database className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
        );
      case "SERVER":
        return (
          <Server className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
        );
      case "INTEGRATION":
        return (
          <Cpu className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
        );
      case "NETWORK":
        return (
          <Wifi className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
        );
      default:
        return (
          <Activity className="w-3.5 h-3.5 text-zinc-600 dark:text-zinc-400" />
        );
    }
  };

  const getSourceBgColor = (type: AlertSourceType) => {
    switch (type) {
      case "GATEWAY":
        return "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/60";
      case "SMARTBIN":
        return "bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400 border border-blue-200/60 dark:border-blue-800/60";
      case "DATABASE":
        return "bg-purple-50 text-purple-600 dark:bg-purple-950/60 dark:text-purple-400 border border-purple-200/60 dark:border-purple-800/60";
      case "SERVER":
        return "bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-800/60";
      case "INTEGRATION":
        return "bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400 border border-amber-200/60 dark:border-amber-800/60";
      case "NETWORK":
        return "bg-cyan-50 text-cyan-600 dark:bg-cyan-950/60 dark:text-cyan-400 border border-cyan-200/60 dark:border-cyan-800/60";
      default:
        return "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-700";
    }
  };

  return (
    <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-xs transition-colors">
      {/* Top Header Summary & Quick Status Tabs */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b transition-colors duration-200 ${
          showCheckboxes
            ? "bg-blue-50/60 dark:bg-blue-950/30 border-blue-200/80 dark:border-blue-800/50"
            : "bg-white dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800"
        }`}
      >
        {/* Left Section: Status Tabs / Summary */}
        <div className="flex flex-wrap items-center gap-2">
          {showCheckboxes ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-blue-700 dark:bg-blue-900/60 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/60">
              {selectedIds.length} of {totalItems} alerts selected
            </span>
          ) : (
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400 mr-1">
                Showing{" "}
                <strong className="text-zinc-900 dark:text-zinc-100">
                  {totalItems === 0 ? 0 : startIndex + 1}–{endIndex}
                </strong>{" "}
                of{" "}
                <strong className="text-zinc-900 dark:text-zinc-100">
                  {totalItems}
                </strong>{" "}
                alerts
              </span>
            </div>
          )}
        </div>

        {/* Right Section: Page Size Selector & Selection Mode Controls */}
        <div className="flex items-center gap-2">
          {/* Page Size Selector */}
          <div className="hidden sm:flex items-center gap-1 text-xs text-zinc-500 dark:text-zinc-400">
            <span className="text-[11px] font-medium">Rows:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                const val =
                  e.target.value === "all" ? "all" : Number(e.target.value);
                setPageSize(val);
                setCurrentPage(1);
              }}
              className="rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900 px-2 py-1 text-xs font-semibold text-zinc-700 dark:text-zinc-300 shadow-2xs focus:outline-none cursor-pointer"
            >
              <option value={10}>10 per page</option>
              <option value={25}>25 per page</option>
              <option value={50}>50 per page</option>
              <option value="all">Show all alerts</option>
            </select>
          </div>

          {showCheckboxes ? (
            <>
              {onToggleSelectAll && (
                <button
                  type="button"
                  onClick={onToggleSelectAll}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50 dark:border-blue-800 dark:bg-zinc-900 dark:text-blue-300 dark:hover:bg-blue-950/50 transition-all duration-150 active:scale-95 shadow-2xs cursor-pointer"
                >
                  <CheckSquare className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  <span>{isAllSelected ? "Deselect All" : "Select All"}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setIsSelectionMode(false);
                }}
                className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 transition-all duration-150 active:scale-95 shadow-2xs cursor-pointer"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setIsSelectionMode(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 transition-all duration-150 active:scale-95 shadow-2xs cursor-pointer"
            >
              <CheckSquare className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              <span>Select</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Table */}
      <div className="overflow-x-auto scrollbar-thin">
        <table className="w-full text-left text-xs border-collapse">
          {/* Table Header exactly matching the style in the screenshot */}
          <thead className="bg-zinc-50/80 dark:bg-zinc-900/60 border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-bold text-zinc-400 dark:text-zinc-400 uppercase tracking-wider select-none">
            <tr>
              {/* Checkbox column only in selection mode */}
              {showCheckboxes && (
                <th scope="col" className="py-3 pl-4 pr-2 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={isAllSelected}
                    ref={(input) => {
                      if (input) input.indeterminate = isSomeSelected;
                    }}
                    onChange={onToggleSelectAll}
                    disabled={currentAlerts.length === 0}
                    className="rounded border-zinc-300 dark:border-zinc-700 text-blue-600 focus:ring-blue-500 h-4 w-4 cursor-pointer transition-transform active:scale-90"
                    aria-label="Select all current alerts"
                  />
                </th>
              )}
              <th scope="col" className="py-3 px-4 font-bold">
                SEVERITY
              </th>
              <th scope="col" className="py-3 px-4 font-bold">
                SOURCE / DEVICE
              </th>
              <th scope="col" className="py-3 px-4 font-bold">
                ISSUE & LOCATION
              </th>
              <th scope="col" className="py-3 px-4 font-bold">
                OWNER & STATION
              </th>
              <th scope="col" className="py-3 px-4 font-bold">
                TIMESTAMP
              </th>
              <th scope="col" className="py-3 px-4 font-bold">
                STATUS
              </th>
              <th scope="col" className="py-3 pr-6 pl-4 font-bold text-right">
                ACTIONS
              </th>
            </tr>
          </thead>

          {/* Table Body */}
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70 text-zinc-700 dark:text-zinc-200">
            {loading ? (
              // Loading Skeleton Rows
              Array.from({ length: 6 }).map((_, i) => (
                <tr key={i} className="animate-pulse">
                  {showCheckboxes && (
                    <td className="py-4 px-4 text-center">
                      <div className="w-4 h-4 bg-zinc-200 dark:bg-zinc-800 rounded mx-auto" />
                    </td>
                  )}
                  <td className="py-4 px-4">
                    <div className="h-5 w-20 bg-zinc-200 dark:bg-zinc-800 rounded-full" />
                  </td>
                  <td className="py-4 px-4">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-zinc-200 dark:bg-zinc-800 shrink-0" />
                      <div>
                        <div className="h-3.5 w-28 bg-zinc-200 dark:bg-zinc-800 rounded mb-1.5" />
                        <div className="h-2.5 w-16 bg-zinc-100 dark:bg-zinc-800/60 rounded" />
                      </div>
                    </div>
                  </td>
                  <td className="py-4 px-4">
                    <div className="h-3.5 w-44 bg-zinc-200 dark:bg-zinc-800 rounded mb-1.5" />
                    <div className="h-2.5 w-32 bg-zinc-100 dark:bg-zinc-800/60 rounded" />
                  </td>
                  <td className="py-4 px-4">
                    <div className="h-6 w-24 bg-zinc-200 dark:bg-zinc-800 rounded-full" />
                  </td>
                  <td className="py-4 px-4">
                    <div className="h-3.5 w-16 bg-zinc-200 dark:bg-zinc-800 rounded" />
                  </td>
                  <td className="py-4 px-4">
                    <div className="h-5 w-16 bg-zinc-200 dark:bg-zinc-800 rounded-md" />
                  </td>
                  <td className="py-4 pr-6 pl-4 text-right">
                    <div className="h-6 w-16 bg-zinc-200 dark:bg-zinc-800 rounded ml-auto" />
                  </td>
                </tr>
              ))
            ) : currentAlerts.length === 0 ? (
              // Empty State
              <tr>
                <td
                  colSpan={showCheckboxes ? 8 : 7}
                  className="py-16 px-6 text-center"
                >
                  <div className="max-w-sm mx-auto flex flex-col items-center">
                    <div className="w-12 h-12 rounded-2xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center text-zinc-400 mb-3 shadow-2xs">
                      <AlertCircle className="w-6 h-6" />
                    </div>
                    <p className="text-base font-bold text-zinc-900 dark:text-white">
                      No system alerts found
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 max-w-xs leading-relaxed">
                      There are currently no alerts or operational warnings
                      matching your selected filters.
                    </p>
                    {onResetFilters && (
                      <button
                        type="button"
                        onClick={onResetFilters}
                        className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-zinc-800 active:scale-95 transition-all dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Reset All Filters</span>
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              // Alert Rows
              currentAlerts.map((alert) => {
                const isSelectedRow = selectedIds.includes(alert.id);
                const isFocused = selectedAlertId === alert.id;

                return (
                  <tr
                    key={alert.id}
                    onClick={(e) => {
                      if (
                        showCheckboxes &&
                        !(e.target as HTMLElement).closest(
                          "button, input, a, [role='button']",
                        ) &&
                        onToggleSelect
                      ) {
                        onToggleSelect(alert.id);
                        return;
                      }

                      if (
                        !(e.target as HTMLElement).closest(
                          "button, input, a, [role='button']",
                        )
                      ) {
                        onSelectAlert(alert);
                      }
                    }}
                    className={`group transition-colors duration-150 cursor-pointer ${
                      isFocused
                        ? "bg-blue-50/70 dark:bg-blue-950/30"
                        : isSelectedRow
                          ? "bg-blue-50/40 dark:bg-blue-950/20"
                          : "hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40"
                    }`}
                  >
                    {/* Checkbox column only in selection mode */}
                    {showCheckboxes && (
                      <td className="py-3 pl-4 pr-2 text-center">
                        <input
                          type="checkbox"
                          checked={isSelectedRow}
                          onChange={(e) => {
                            e.stopPropagation();
                            if (onToggleSelect) onToggleSelect(alert.id);
                          }}
                          className="rounded border-zinc-300 dark:border-zinc-700 text-blue-600 focus:ring-blue-500 h-4 w-4 cursor-pointer transition-transform active:scale-90"
                          aria-label={`Select alert ${alert.title}`}
                        />
                      </td>
                    )}

                    {/* Severity */}
                    <td className="py-3 px-4 whitespace-nowrap">
                      {(() => {
                        const sevUpper = String(
                          alert.severity || "WARNING",
                        ).toUpperCase();
                        const isCrit = sevUpper === "CRITICAL";
                        const isWarn = sevUpper === "WARNING";

                        return (
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold tracking-wide ${
                              isCrit
                                ? "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-900/50"
                                : isWarn
                                  ? "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-900/50"
                                  : "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-900/50"
                            }`}
                          >
                            <span
                              className={`w-2 h-2 rounded-full ${
                                isCrit
                                  ? "bg-rose-500 animate-pulse"
                                  : isWarn
                                    ? "bg-amber-500"
                                    : "bg-blue-500"
                              }`}
                            />
                            {sevUpper}
                          </span>
                        );
                      })()}
                    </td>

                    {/* Source / Device */}
                    <td className="py-3 px-4 max-w-[220px]">
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`flex h-8 w-8 items-center justify-center rounded-lg shrink-0 shadow-2xs ${getSourceBgColor(
                            alert.sourceType || "SMARTBIN",
                          )}`}
                        >
                          {getSourceIcon(alert.sourceType || "SMARTBIN")}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="font-bold text-xs text-zinc-900 dark:text-zinc-50 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate">
                            {alert.source || "SmartBin Telemetry Node"}
                          </div>
                          <div className="flex items-center gap-1 text-zinc-400 dark:text-zinc-500 mt-0.5">
                            <span className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400 truncate">
                              {alert.subSource || `DEV-${alert.id.slice(0, 8)}`}
                            </span>
                            <button
                              type="button"
                              onClick={(e) =>
                                handleCopySubSource(
                                  alert.subSource || alert.id,
                                  alert.id,
                                  e,
                                )
                              }
                              className="rounded p-0.5 hover:bg-zinc-200 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 transition-colors shrink-0"
                              title="Copy identifier"
                            >
                              {copiedId === alert.id ? (
                                <Check className="h-2.5 w-2.5 text-emerald-500" />
                              ) : (
                                <Copy className="h-2.5 w-2.5" />
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Issue Description & Location */}
                    <td className="py-3 px-4 max-w-xs">
                      <div className="font-semibold text-xs text-zinc-900 dark:text-zinc-100 truncate">
                        {alert.title || "System Alert Incident"}
                      </div>
                      <div className="text-[11px] text-zinc-500 dark:text-zinc-400 line-clamp-1 mt-0.5">
                        {alert.description ||
                          "Telemetry threshold crossed or anomaly reported."}
                      </div>
                      {(alert.locationName || alert.source) && (
                        <div className="flex items-center gap-1 text-[10px] text-zinc-400 dark:text-zinc-500 mt-0.5 truncate">
                          <MapPin className="w-3 h-3 text-zinc-400 shrink-0" />
                          <span className="truncate">
                            {alert.locationName || "Phnom Penh"}
                          </span>
                        </div>
                      )}
                    </td>
                    {/* Owner & Station */}
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="text-xs">
                        <div className="flex items-center gap-1.5 font-semibold text-zinc-900 dark:text-zinc-100">
                          <User className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                          <span className="truncate max-w-[150px]">
                            {alert.ownerName || "Unassigned"}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                          <Building2 className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                          <span className="truncate max-w-[150px]">
                            {alert.stationName || "Main Station"}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Timestamp */}
                    <td className="py-3 px-4 whitespace-nowrap text-zinc-500 dark:text-zinc-400 text-xs">
                      <div
                        className="flex items-center gap-1"
                        title={
                          alert.createdAt
                            ? new Date(alert.createdAt).toLocaleString()
                            : ""
                        }
                      >
                        <Clock className="h-3 w-3 text-zinc-400 shrink-0" />
                        <span>{alert.timestamp || "Just now"}</span>
                      </div>
                    </td>

                    {/* Status */}
                    <td className="py-3 px-4 whitespace-nowrap">
                      {(() => {
                        const stUpper = String(
                          alert.status || "NEW",
                        ).toUpperCase();
                        if (stUpper === "NEW") {
                          return (
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-md border uppercase tracking-wider border-rose-200 text-rose-600 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-900/50 dark:text-rose-300">
                                NEW
                              </span>
                              {canManage && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onAcknowledgeAlert(alert);
                                  }}
                                  title="Click to acknowledge alert"
                                  className="p-1 rounded text-zinc-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          );
                        } else if (stUpper === "ACK") {
                          return (
                            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-md border uppercase tracking-wider border-amber-200 text-amber-600 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-900/50 dark:text-amber-300">
                              ACKNOWLEDGED
                            </span>
                          );
                        } else {
                          return (
                            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-md border uppercase tracking-wider border-emerald-200 text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 dark:border-emerald-900/50 dark:text-emerald-300">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                              RESOLVED
                            </span>
                          );
                        }
                      })()}
                    </td>

                    {/* Actions */}
                    <td className="py-3 pr-6 pl-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1 relative">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectAlert(alert);
                          }}
                          className="px-2.5 py-1 rounded-lg text-xs font-semibold text-zinc-600 dark:text-zinc-300 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 transition-colors cursor-pointer"
                        >
                          Details
                        </button>

                        {/* More Menu Toggle */}
                        {canManage && (
                          <div className="relative">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (openMenuId === alert.id) {
                                  setOpenMenuId(null);
                                } else {
                                  const bounds =
                                    e.currentTarget.getBoundingClientRect();
                                  const menuHeight = 135;
                                  const spaceBelow =
                                    window.innerHeight - bounds.bottom;
                                  const showAbove =
                                    spaceBelow < menuHeight &&
                                    bounds.top > menuHeight;

                                  setMenuPosition({
                                    top: showAbove
                                      ? bounds.top - menuHeight - 4
                                      : bounds.bottom + 4,
                                    left: Math.max(16, bounds.right - 176),
                                  });
                                  setOpenMenuId(alert.id);
                                }
                              }}
                              className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                              aria-label="More actions"
                            >
                              <MoreVertical className="w-3.5 h-3.5" />
                            </button>

                            {/* Dropdown Menu */}
                            {openMenuId === alert.id && menuPosition && (
                              <>
                                <div
                                  className="fixed inset-0 z-40"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setOpenMenuId(null);
                                  }}
                                />
                                <div
                                  style={{
                                    top: menuPosition.top,
                                    left: menuPosition.left,
                                  }}
                                  className="fixed z-50 w-44 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-xl py-1 text-left animate-in fade-in zoom-in-95 duration-100"
                                >
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setOpenMenuId(null);
                                      onSelectAlert(alert);
                                    }}
                                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                                  >
                                    <Eye className="w-3.5 h-3.5 text-zinc-400" />
                                    <span>View Diagnostics</span>
                                  </button>

                                  {alert.status !== "RESOLVED" && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setOpenMenuId(null);
                                        onOpenResolveModal(alert);
                                      }}
                                      className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer"
                                    >
                                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                                      <span>Mark as Resolved</span>
                                    </button>
                                  )}

                                  <div className="my-1 border-t border-zinc-100 dark:border-zinc-800" />

                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setOpenMenuId(null);
                                      onDeleteAlert(alert);
                                    }}
                                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                                  >
                                    <Trash className="w-3.5 h-3.5 text-rose-500" />
                                    <span>Dismiss Alert</span>
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Table Footer / Pagination */}
      <div className="p-4 border-t border-zinc-100 dark:border-zinc-800/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-500 dark:text-zinc-400">
        <div>
          <span>
            Showing {totalItems === 0 ? 0 : startIndex + 1}–{endIndex} of{" "}
            {totalItems} alerts
          </span>
        </div>

        {pageSize !== "all" && totalPages > 1 && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={validCurrentPage === 1 || totalItems === 0}
              className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              aria-label="Previous page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            {Array.from({ length: totalPages }).map((_, idx) => {
              const pageNumber = idx + 1;
              return (
                <button
                  key={pageNumber}
                  type="button"
                  onClick={() => setCurrentPage(pageNumber)}
                  className={`px-3 py-1 rounded-lg font-semibold text-xs transition-colors cursor-pointer ${
                    validCurrentPage === pageNumber
                      ? "bg-blue-600 text-white shadow-xs"
                      : "border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900 text-zinc-700 dark:text-zinc-300"
                  }`}
                >
                  {pageNumber}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={validCurrentPage === totalPages || totalItems === 0}
              className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              aria-label="Next page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
