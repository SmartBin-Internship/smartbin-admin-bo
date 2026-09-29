"use client";

import React, { useState, useMemo, useEffect, useRef } from "react";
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
  ChevronsLeft,
  ChevronsRight,
  ChevronDown,
  MoreVertical,
  Eye,
  EyeOff,
  Check,
  Copy,
  Clock,
  Wifi,
  Cpu,
  CheckSquare,
  RotateCcw,
  User,
  Building2,
  Calendar,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ChronoSelect } from "@/components/ui/chrono-select";
import { format } from "date-fns";
import {
  AlertItem,
  AlertSourceType,
  AlertTimeRangePreset,
  formatAlertProblemText,
} from "@/services/alert.service";

interface PageSizeDropdownProps {
  pageSize: number | "all";
  totalItems: number;
  onPageSizeChange: (val: number | "all") => void;
}

function PageSizeDropdown({
  pageSize,
  totalItems,
  onPageSizeChange,
}: PageSizeDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const options: { value: number | "all"; label: string; subtext?: string }[] =
    [
      { value: 10, label: "10 per page", subtext: "10" },
      { value: 25, label: "25 per page", subtext: "25" },
      { value: 50, label: "50 per page", subtext: "50" },
      {
        value: "all",
        label: "Show all alerts",
        subtext: `${totalItems} total`,
      },
    ];

  const currentLabel =
    pageSize === "all" ? "Show all alerts" : `${pageSize} per page`;

  return (
    <div className="relative inline-block text-left" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`h-8.5 inline-flex items-center justify-between gap-2 rounded-xl border bg-white px-3 text-xs font-semibold text-zinc-800 transition-all duration-200 ease-out active:scale-95 hover:border-zinc-300 hover:shadow-2xs focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-zinc-700 cursor-pointer ${
          isOpen
            ? "border-zinc-400 shadow-xs ring-2 ring-zinc-900/5 dark:border-zinc-600 dark:ring-white/10"
            : "border-zinc-200"
        }`}
        aria-label="Select rows per page"
        aria-expanded={isOpen}
      >
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
            Rows:
          </span>
          <span className="font-semibold text-zinc-900 dark:text-zinc-100">
            {currentLabel}
          </span>
        </div>
        <ChevronDown
          className={`h-3.5 w-3.5 text-zinc-400 transition-transform duration-200 shrink-0 ${
            isOpen ? "rotate-180 text-zinc-900 dark:text-zinc-100" : ""
          }`}
        />
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full mt-1.5 z-50 w-52 origin-top-right rounded-2xl border border-zinc-200/80 bg-white/95 backdrop-blur-md p-1.5 shadow-xl animate-in fade-in-0 zoom-in-95 slide-in-from-top-2 duration-150 dark:border-zinc-800/90 dark:bg-zinc-900/95">
          <div className="px-2.5 pt-1.5 pb-2 text-[9px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 border-b border-zinc-100 dark:border-zinc-800/80 mb-1 flex items-center justify-between">
            <span>Display Rows</span>
            <span className="text-[9px] font-normal text-zinc-400">
              Total {totalItems}
            </span>
          </div>
          <div className="space-y-0.5">
            {options.map((opt) => {
              const isSelected = opt.value === pageSize;
              return (
                <button
                  key={String(opt.value)}
                  type="button"
                  onClick={() => {
                    onPageSizeChange(opt.value);
                    setIsOpen(false);
                  }}
                  className={`w-full flex items-center justify-between rounded-xl px-2.5 py-2 text-xs transition-all duration-150 ease-out active:scale-[0.98] text-left cursor-pointer ${
                    isSelected
                      ? "bg-zinc-100 font-semibold text-zinc-900 dark:bg-zinc-800 dark:text-zinc-50 shadow-2xs"
                      : "text-zinc-700 hover:bg-zinc-100/70 dark:text-zinc-300 dark:hover:bg-zinc-800/60"
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {isSelected ? (
                    <Check className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0 ml-1.5" />
                  ) : opt.subtext && opt.value !== "all" ? (
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400">
                      {opt.subtext}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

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
  onDismissAlert?: (alert: AlertItem) => void;
  canManage?: boolean;
  canManageAlert?: (alert: AlertItem) => boolean;
  onResetFilters?: () => void;
  timeRange?: AlertTimeRangePreset;
  onTimeRangeChange?: (val: AlertTimeRangePreset) => void;
  startDate?: string;
  endDate?: string;
  onCustomDateChange?: (start: string, end: string) => void;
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
  onDismissAlert,
  canManage = true,
  canManageAlert,
  onResetFilters,
  timeRange = "30d",
  onTimeRangeChange,
  startDate = "",
  endDate = "",
  onCustomDateChange,
}: AlertDataTableProps) {
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number | "all">(10);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isSelectionMode, setIsSelectionMode] = useState(false);

  const presets: { id: AlertTimeRangePreset; label: string }[] = [
    { id: "24h", label: "24H" },
    { id: "7d", label: "7D" },
    { id: "30d", label: "30D" },
    { id: "90d", label: "90D" },
    { id: "1y", label: "1Y" },
    { id: "custom", label: "Custom" },
  ];

  const [showCustomModal, setShowCustomModal] = useState(false);
  const [tempStart, setTempStart] = useState(startDate);
  const [tempEnd, setTempEnd] = useState(endDate);

  const [prevStartDate, setPrevStartDate] = useState(startDate);
  const [prevEndDate, setPrevEndDate] = useState(endDate);
  if (prevStartDate !== startDate || prevEndDate !== endDate) {
    setPrevStartDate(startDate);
    setPrevEndDate(endDate);
    setTempStart(startDate);
    setTempEnd(endDate);
  }

  const handleApplyCustomDates = () => {
    if (onCustomDateChange) {
      onCustomDateChange(tempStart, tempEnd);
    }
    if (onTimeRangeChange) {
      onTimeRangeChange("custom");
    }
    setShowCustomModal(false);
  };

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

  // Generate pagination page items with ellipsis
  const getPageNumbers = () => {
    const pages: (number | string)[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (validCurrentPage > 3) pages.push("...");
      const start = Math.max(2, validCurrentPage - 1);
      const end = Math.min(totalPages - 1, validCurrentPage + 1);
      for (let i = start; i <= end; i++) pages.push(i);
      if (validCurrentPage < totalPages - 2) pages.push("...");
      pages.push(totalPages);
    }
    return pages;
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

        {/* Right Section: Time Range Selector, Page Size Selector & Selection Mode Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Time Range Preset Buttons Segmented Control */}
          {onTimeRangeChange && (
            <div className="flex items-center bg-slate-100 dark:bg-zinc-800 p-0.5 sm:p-1 rounded-xl text-xs font-semibold border border-zinc-200/80 dark:border-zinc-700/60">
              {presets.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    if (p.id === "custom") {
                      setShowCustomModal(true);
                    } else {
                      onTimeRangeChange(p.id);
                    }
                  }}
                  className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg transition-all cursor-pointer ${
                    timeRange === p.id
                      ? "bg-blue-600 text-white shadow-sm font-bold"
                      : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          )}

          {/* Active Custom Date Badge if custom range is selected */}
          {timeRange === "custom" && (startDate || endDate) && (
            <button
              type="button"
              onClick={() => setShowCustomModal(true)}
              className="h-8.5 inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/80 px-2.5 text-xs font-semibold text-blue-700 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300 transition-colors hover:bg-blue-100 dark:hover:bg-blue-900/60 cursor-pointer"
              title="Click to edit custom date range"
            >
              <Calendar className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
              <span>
                {startDate || "Start"} → {endDate || "End"}
              </span>
            </button>
          )}

          {/* Page Size Selector */}
          <div className="hidden sm:block">
            <PageSizeDropdown
              pageSize={pageSize}
              totalItems={totalItems}
              onPageSizeChange={(val) => {
                setPageSize(val);
                setCurrentPage(1);
              }}
            />
          </div>

          {showCheckboxes ? (
            <>
              {onToggleSelectAll && (
                <button
                  type="button"
                  onClick={onToggleSelectAll}
                  className="h-8.5 inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3 text-xs font-semibold text-blue-700 hover:bg-blue-50 dark:border-blue-800 dark:bg-zinc-900 dark:text-blue-300 dark:hover:bg-blue-950/50 transition-all duration-150 active:scale-95 shadow-2xs cursor-pointer"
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
                className="h-8.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 transition-all duration-150 active:scale-95 shadow-2xs cursor-pointer"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setIsSelectionMode(true)}
              className="h-8.5 inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 transition-all duration-150 active:scale-95 shadow-2xs cursor-pointer"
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
                              className="rounded p-0.5 hover:bg-zinc-200 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 transition-colors shrink-0 cursor-pointer"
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
                      <div className="text-[11px] line-clamp-1 mt-0.5 leading-relaxed text-zinc-700 dark:text-zinc-300">
                        <span className="font-bold text-zinc-900 dark:text-zinc-100">
                          Problem:{" "}
                        </span>
                        <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                          {formatAlertProblemText(alert.description) ||
                            "Telemetry threshold crossed or anomaly reported."}
                        </span>
                      </div>
                      {alert.sourceType === "GATEWAY" &&
                        alert.status !== "RESOLVED" && (
                          <div className="flex items-center gap-1 text-[10px] text-blue-600 dark:text-blue-400 mt-0.5 font-medium">
                            <Radio className="w-3 h-3 text-blue-500 shrink-0" />
                            <span>Auto-resolves when gateway reconnects</span>
                          </div>
                        )}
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
                        const isManageable =
                          canManage &&
                          (canManageAlert ? canManageAlert(alert) : true);
                        if (stUpper === "NEW") {
                          return (
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-md border uppercase tracking-wider border-rose-200 text-rose-600 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-900/50 dark:text-rose-300">
                                NEW
                              </span>
                              {isManageable && (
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
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-md border uppercase tracking-wider border-amber-200 text-amber-600 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-900/50 dark:text-amber-300">
                                ACKNOWLEDGED
                              </span>
                              {isManageable && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onOpenResolveModal(alert);
                                  }}
                                  title="Click to resolve alert"
                                  className="p-1 rounded text-zinc-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 transition-colors cursor-pointer"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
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
                      <div className="flex items-center justify-end gap-1.5">
                        {/* Direct Resolve Button for active/unresolved alerts */}
                        {canManage &&
                          (canManageAlert ? canManageAlert(alert) : true) &&
                          alert.status !== "RESOLVED" && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenResolveModal(alert);
                              }}
                              className="h-8 px-2.5 rounded-lg text-xs font-semibold text-emerald-700 hover:text-emerald-800 dark:text-emerald-300 dark:hover:text-emerald-200 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/60 border border-emerald-200/80 dark:border-emerald-800/60 transition-colors cursor-pointer flex items-center gap-1.5"
                              title="Resolve this alert incident"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                              <span>Resolve</span>
                            </button>
                          )}

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectAlert(alert);
                          }}
                          className="h-8 px-2.5 rounded-lg text-xs font-semibold text-zinc-700 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 transition-colors cursor-pointer"
                        >
                          Details
                        </button>

                        {/* More Menu using Radix DropdownMenu */}
                        {canManage &&
                          (canManageAlert && !canManageAlert(alert) ? (
                            <span className="text-[10px] text-zinc-400 dark:text-zinc-500 font-medium px-2 py-1 rounded bg-zinc-100 dark:bg-zinc-800">
                              Read-Only
                            </span>
                          ) : (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <button
                                  type="button"
                                  onClick={(e) => e.stopPropagation()}
                                  className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer focus:outline-none"
                                  aria-label="More actions"
                                >
                                  <MoreVertical className="w-4 h-4" />
                                </button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent
                                align="end"
                                className="w-48 rounded-2xl border border-zinc-200/80 bg-white/95 backdrop-blur-md p-1.5 shadow-xl dark:border-zinc-800/90 dark:bg-zinc-900/95 animate-in fade-in-0 zoom-in-95 duration-150"
                              >
                                <DropdownMenuItem
                                  onSelect={() => {
                                    onSelectAlert(alert);
                                  }}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onSelectAlert(alert);
                                  }}
                                  className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                                >
                                  <Eye className="w-3.5 h-3.5 text-zinc-400" />
                                  <span>View Diagnostics</span>
                                </DropdownMenuItem>

                                {alert.status !== "RESOLVED" && (
                                  <DropdownMenuItem
                                    onSelect={() => {
                                      onOpenResolveModal(alert);
                                    }}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onOpenResolveModal(alert);
                                    }}
                                    className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                                    <span>Mark as Resolved</span>
                                  </DropdownMenuItem>
                                )}

                                {onDismissAlert && (
                                  <DropdownMenuItem
                                    onSelect={() => {
                                      onDismissAlert(alert);
                                    }}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onDismissAlert(alert);
                                    }}
                                    className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                                  >
                                    <EyeOff className="w-3.5 h-3.5 text-zinc-400" />
                                    <span>Dismiss from view</span>
                                  </DropdownMenuItem>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          ))}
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
        <div className="flex items-center gap-3 flex-wrap">
          <span>
            Showing{" "}
            <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
              {totalItems === 0 ? 0 : startIndex + 1}–{endIndex}
            </strong>{" "}
            of{" "}
            <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
              {totalItems}
            </strong>{" "}
            alerts
          </span>

          <span className="h-3.5 w-px bg-zinc-200 dark:border-zinc-800 hidden sm:inline-block" />
        </div>

        {pageSize !== "all" && totalPages > 1 && (
          <div className="flex items-center gap-1.5">
            {/* First page button */}
            <button
              type="button"
              onClick={() => setCurrentPage(1)}
              disabled={validCurrentPage === 1 || totalItems === 0}
              className="inline-flex h-8.5 w-8.5 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-600 shadow-2xs hover:bg-zinc-100 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 transition-all duration-150 cursor-pointer"
              title="First Page"
            >
              <ChevronsLeft className="w-4 h-4" />
            </button>

            {/* Previous page button */}
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={validCurrentPage === 1 || totalItems === 0}
              className="inline-flex h-8.5 w-8.5 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-600 shadow-2xs hover:bg-zinc-100 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 transition-all duration-150 cursor-pointer"
              title="Previous Page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            {/* Page number buttons */}
            <div className="flex items-center gap-1">
              {getPageNumbers().map((p, idx) => {
                if (typeof p === "string") {
                  return (
                    <span
                      key={`ellipsis-${idx}`}
                      className="px-1 text-xs text-zinc-400 dark:text-zinc-600 select-none"
                    >
                      ...
                    </span>
                  );
                }
                const isActive = p === validCurrentPage;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setCurrentPage(p)}
                    className={`inline-flex h-8.5 min-w-[34px] items-center justify-center rounded-xl px-2.5 text-xs font-semibold transition-all duration-150 active:scale-95 cursor-pointer ${
                      isActive
                        ? "bg-blue-600 text-white shadow-xs dark:bg-blue-600"
                        : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    }`}
                  >
                    {p}
                  </button>
                );
              })}
            </div>

            {/* Next page button */}
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={validCurrentPage === totalPages || totalItems === 0}
              className="inline-flex h-8.5 w-8.5 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-600 shadow-2xs hover:bg-zinc-100 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 transition-all duration-150 cursor-pointer"
              title="Next Page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            {/* Last page button */}
            <button
              type="button"
              onClick={() => setCurrentPage(totalPages)}
              disabled={validCurrentPage === totalPages || totalItems === 0}
              className="inline-flex h-8.5 w-8.5 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-600 shadow-2xs hover:bg-zinc-100 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 transition-all duration-150 cursor-pointer"
              title="Last Page"
            >
              <ChevronsRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* CUSTOM DATE RANGE MODAL */}
      {showCustomModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/50 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-6 max-w-sm w-full shadow-2xl space-y-4">
            <div className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-blue-600" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Select Custom Date Range
              </h3>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-500 dark:text-zinc-400 block mb-1">
                  Start Date
                </label>
                <ChronoSelect
                  value={tempStart ? new Date(tempStart) : undefined}
                  onChange={(d) =>
                    setTempStart(d ? format(d, "yyyy-MM-dd") : "")
                  }
                  placeholder="Select start date"
                  className="w-full bg-slate-50 dark:bg-zinc-950 border-slate-200 dark:border-zinc-800 rounded-xl text-xs h-10"
                  yearRange={[2020, 2030]}
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-500 dark:text-zinc-400 block mb-1">
                  End Date
                </label>
                <ChronoSelect
                  value={tempEnd ? new Date(tempEnd) : undefined}
                  onChange={(d) => setTempEnd(d ? format(d, "yyyy-MM-dd") : "")}
                  placeholder="Select end date"
                  className="w-full bg-slate-50 dark:bg-zinc-950 border-slate-200 dark:border-zinc-800 rounded-xl text-xs h-10"
                  yearRange={[2020, 2030]}
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCustomModal(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800 rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApplyCustomDates}
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-sm transition-colors cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                Apply Range
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
