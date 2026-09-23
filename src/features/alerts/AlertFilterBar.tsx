"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  RotateCw,
  RotateCcw,
  Eye,
  CheckCircle2,
  ChevronDown,
  Check,
  SlidersHorizontal,
  Tag,
  Radio,
  Trash2,
  Database,
  Cpu,
  Server,
  Wifi,
  AlertCircle,
  AlertTriangle,
  Info,
  Clock,
  Layers,
} from "lucide-react";
import SearchBar from "@/components/common/SearchBar";
import {
  AlertSeverity,
  AlertStatus,
  AlertSourceType,
} from "@/services/alert.service";

interface CustomDropdownOption {
  id: string;
  label: string;
  icon?: React.ElementType;
  dotColor?: string;
  isPulsing?: boolean;
}

interface CustomDropdownProps {
  headerTitle: string;
  selectedValue: string;
  options: CustomDropdownOption[];
  onSelect: (value: string) => void;
  triggerIcon?: React.ElementType;
}

function CustomFilterDropdown({
  headerTitle,
  selectedValue,
  options,
  onSelect,
  triggerIcon: TriggerIcon = SlidersHorizontal,
}: CustomDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const selectedOption =
    options.find(
      (o) => o.id.toLowerCase() === String(selectedValue || "").toLowerCase(),
    ) || options[0];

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

  return (
    <div className="relative inline-block" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`h-8.5 inline-flex items-center justify-between gap-2 rounded-xl border bg-white px-3 text-xs font-semibold text-zinc-800 transition-all duration-200 ease-out active:scale-95 hover:border-zinc-300 hover:shadow-2xs focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-zinc-700 cursor-pointer ${
          isOpen
            ? "border-zinc-400 shadow-xs ring-2 ring-zinc-900/5 dark:border-zinc-600 dark:ring-white/10"
            : "border-zinc-200"
        }`}
      >
        <div className="flex items-center gap-1.5 truncate">
          {selectedOption?.dotColor ? (
            <span className="relative flex h-2 w-2 shrink-0">
              {selectedOption.isPulsing && (
                <span
                  className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${selectedOption.dotColor}`}
                />
              )}
              <span
                className={`relative inline-flex rounded-full h-2 w-2 ${selectedOption.dotColor}`}
              />
            </span>
          ) : (
            <TriggerIcon className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400 shrink-0" />
          )}
          <span className="truncate max-w-[110px] sm:max-w-[130px]">
            {selectedOption ? selectedOption.label : "Select"}
          </span>
        </div>
        <ChevronDown
          className={`h-3.5 w-3.5 text-zinc-400 transition-transform duration-200 shrink-0 ${
            isOpen ? "rotate-180 text-zinc-900 dark:text-zinc-100" : ""
          }`}
        />
      </button>

      {isOpen && (
        <div className="absolute left-0 top-full mt-1.5 z-50 w-52 sm:w-56 origin-top-left rounded-2xl border border-zinc-200/80 bg-white/95 backdrop-blur-md p-2 shadow-xl animate-in fade-in-0 zoom-in-95 slide-in-from-top-2 duration-150 dark:border-zinc-800/90 dark:bg-zinc-900/95">
          <div className="px-2 pt-1 pb-1.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-50 border-b border-zinc-100 dark:border-zinc-800/80 mb-1 flex items-center justify-between">
            <span>{headerTitle}</span>
            <span className="text-[9px] font-normal text-zinc-400">
              ({options.length})
            </span>
          </div>
          <div className="max-h-56 overflow-y-auto space-y-0.5 pr-0.5">
            {options.map((opt) => {
              const isSelected =
                opt.id.toLowerCase() ===
                String(selectedValue || "").toLowerCase();
              const ItemIcon = opt.icon || SlidersHorizontal;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    onSelect(opt.id);
                    setIsOpen(false);
                  }}
                  className={`w-full flex items-center justify-between rounded-xl px-2.5 py-1.5 text-xs transition-all duration-150 ease-out active:scale-[0.98] text-left cursor-pointer ${
                    isSelected
                      ? "bg-zinc-100 font-semibold text-zinc-900 dark:bg-zinc-800 dark:text-zinc-50 shadow-2xs"
                      : "text-zinc-700 hover:bg-zinc-100/70 dark:text-zinc-300 dark:hover:bg-zinc-800/60"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {opt.dotColor ? (
                      <span
                        className={`h-2 w-2 rounded-full shrink-0 ${opt.dotColor}`}
                      />
                    ) : (
                      <ItemIcon
                        className={`h-3.5 w-3.5 shrink-0 ${
                          isSelected
                            ? "text-zinc-900 dark:text-zinc-100"
                            : "text-zinc-400 dark:text-zinc-50"
                        }`}
                      />
                    )}
                    <span className="truncate">{opt.label}</span>
                  </div>
                  {isSelected && (
                    <Check className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0 ml-1.5" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

interface AlertFilterBarProps {
  // Search
  searchTerm: string;
  onSearchChange: (val: string) => void;

  // Severity Filter
  severityFilter: AlertSeverity | "all";
  onSeverityFilterChange: (val: AlertSeverity | "all") => void;

  // Status Filter
  statusFilter: AlertStatus | "all";
  onStatusFilterChange: (val: AlertStatus | "all") => void;

  // Source Type Filter
  sourceTypeFilter: AlertSourceType | "all";
  onSourceTypeFilterChange: (val: AlertSourceType | "all") => void;

  // Counts for tabs (optional)
  counts?: {
    all: number;
    critical: number;
    warning: number;
    info: number;
  };

  // Actions
  onRefresh: () => void;
  refreshing?: boolean;
  onResetFilters?: () => void;

  // Dismissal restoration
  dismissedCount?: number;
  onRestoreDismissed?: () => void;

  // Batch selections
  selectedCount?: number;
  onBatchAcknowledge?: () => void;
  onBatchResolve?: () => void;
  onClearSelection?: () => void;
  canManage?: boolean;
}

export default function AlertFilterBar({
  searchTerm,
  onSearchChange,
  severityFilter,
  onSeverityFilterChange,
  statusFilter,
  onStatusFilterChange,
  sourceTypeFilter,
  onSourceTypeFilterChange,
  onRefresh,
  refreshing = false,
  onResetFilters,
  dismissedCount = 0,
  onRestoreDismissed,
  selectedCount = 0,
  onBatchAcknowledge,
  onBatchResolve,
  onClearSelection,
  canManage = true,
}: AlertFilterBarProps) {
  const hasActiveFilters =
    searchTerm !== "" ||
    severityFilter !== "all" ||
    statusFilter !== "all" ||
    sourceTypeFilter !== "all";

  const handleReset = () => {
    onSearchChange("");
    onSeverityFilterChange("all");
    onStatusFilterChange("all");
    onSourceTypeFilterChange("all");
    if (onResetFilters) {
      onResetFilters();
    }
  };

  const severityOptions: CustomDropdownOption[] = [
    { id: "all", label: "All Severities", icon: SlidersHorizontal },
    {
      id: "CRITICAL",
      label: "Critical",
      icon: AlertCircle,
      dotColor: "bg-rose-500",
      isPulsing: true,
    },
    {
      id: "WARNING",
      label: "Warning",
      icon: AlertTriangle,
      dotColor: "bg-amber-500",
    },
    { id: "INFO", label: "Info", icon: Info, dotColor: "bg-blue-500" },
  ];

  const statusOptions: CustomDropdownOption[] = [
    { id: "all", label: "All Statuses", icon: SlidersHorizontal },
    {
      id: "ACTIVE",
      label: "Active / Unresolved",
      icon: AlertTriangle,
      dotColor: "bg-amber-500",
      isPulsing: true,
    },
    {
      id: "NEW",
      label: "New Alerts",
      icon: AlertCircle,
      dotColor: "bg-rose-500",
    },
    {
      id: "ACK",
      label: "Acknowledged",
      icon: Clock,
      dotColor: "bg-blue-500",
    },
    {
      id: "RESOLVED",
      label: "Resolved",
      icon: CheckCircle2,
      dotColor: "bg-emerald-500",
    },
  ];

  const sourceTypeOptions: CustomDropdownOption[] = [
    { id: "all", label: "All Sources", icon: SlidersHorizontal },
    { id: "GATEWAY", label: "Gateways", icon: Radio },
    { id: "SMARTBIN", label: "SmartBins", icon: Trash2 },
    { id: "DATABASE", label: "Database", icon: Database },
    { id: "INTEGRATION", label: "ChirpStack / API", icon: Cpu },
    { id: "SERVER", label: "Servers", icon: Server },
    { id: "NETWORK", label: "Network", icon: Wifi },
  ];

  return (
    <div className="flex flex-col gap-2.5 rounded-2xl border border-zinc-200 bg-white p-2.5 sm:p-3 shadow-xs dark:border-zinc-800 dark:bg-zinc-950">
      <div className="flex flex-col gap-2.5 xl:flex-row xl:items-center xl:justify-between">
        {/* Left Group: Severity, Status, Source Dropdowns + Reset + Refresh + Report Incident */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          {/* Severity Custom Dropdown */}
          <CustomFilterDropdown
            headerTitle="FILTER BY SEVERITY"
            selectedValue={severityFilter}
            options={severityOptions}
            onSelect={(val) =>
              onSeverityFilterChange(val as AlertSeverity | "all")
            }
            triggerIcon={AlertCircle}
          />

          {/* Status Custom Dropdown */}
          <CustomFilterDropdown
            headerTitle="FILTER BY STATUS"
            selectedValue={statusFilter}
            options={statusOptions}
            onSelect={(val) => onStatusFilterChange(val as AlertStatus | "all")}
            triggerIcon={Tag}
          />

          {/* Source Type Custom Dropdown */}
          <CustomFilterDropdown
            headerTitle="FILTER BY SOURCE"
            selectedValue={sourceTypeFilter}
            options={sourceTypeOptions}
            onSelect={(val) =>
              onSourceTypeFilterChange(val as AlertSourceType | "all")
            }
            triggerIcon={Layers}
          />

          {/* Reset Filters button */}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleReset}
              className="h-8.5 inline-flex items-center gap-1.5 rounded-xl border border-dashed border-zinc-300 bg-transparent px-2.5 text-xs font-semibold text-zinc-600 transition-colors hover:border-zinc-400 hover:text-zinc-900 dark:border-zinc-700 dark:text-zinc-400 dark:hover:border-zinc-600 dark:hover:text-zinc-200 cursor-pointer"
              title="Reset all filters"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          )}

          {/* Restore Dismissed Alerts button */}
          {Boolean(
            dismissedCount && dismissedCount > 0 && onRestoreDismissed,
          ) && (
            <button
              type="button"
              onClick={onRestoreDismissed}
              className="h-8.5 inline-flex items-center gap-1.5 rounded-xl border border-amber-300/80 bg-amber-50/80 px-2.5 text-xs font-semibold text-amber-700 transition-colors hover:border-amber-400 hover:bg-amber-100/80 dark:border-amber-700/60 dark:bg-amber-950/30 dark:text-amber-300 dark:hover:bg-amber-900/40 cursor-pointer"
              title="Restore all dismissed alerts back into view"
            >
              <Eye className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
              <span>Restore Dismissed ({dismissedCount})</span>
            </button>
          )}

          {/* Refresh Action Button */}
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="h-8.5 inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-700 shadow-2xs hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-700 dark:hover:bg-zinc-800/80 disabled:opacity-60 cursor-pointer transition-all"
            title="Refresh alerts"
          >
            <RotateCw
              className={`h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400 ${
                refreshing
                  ? "animate-spin text-blue-600 dark:text-blue-400"
                  : ""
              }`}
            />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>

        {/* Right Group: SearchBar matching SmartBin layout */}
        <div className="w-full sm:w-64 lg:w-72 shrink-0">
          <SearchBar
            value={searchTerm}
            onChange={onSearchChange}
            placeholder="Search by title, device source, location..."
            size="sm"
            ariaLabel="Search system alerts"
          />
        </div>
      </div>

      {/* Floating / Sticky Batch Action Bar when rows are selected */}
      {selectedCount > 0 && (
        <div className="flex items-center justify-between bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800/80 px-4 py-2.5 rounded-xl animate-in fade-in slide-in-from-top-1 duration-200">
          <div className="flex items-center gap-2">
            <span className="flex h-2 w-2 rounded-full bg-blue-600 dark:bg-blue-400"></span>
            <span className="text-xs font-bold text-blue-900 dark:text-blue-200">
              {selectedCount} {selectedCount === 1 ? "alert" : "alerts"}{" "}
              selected
            </span>
          </div>

          <div className="flex items-center gap-2">
            {canManage && onBatchAcknowledge && (
              <button
                type="button"
                onClick={onBatchAcknowledge}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Acknowledge All</span>
              </button>
            )}

            {canManage && onBatchResolve && (
              <button
                type="button"
                onClick={onBatchResolve}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-xs"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Resolve Selected</span>
              </button>
            )}

            {onClearSelection && (
              <button
                type="button"
                onClick={onClearSelection}
                className="px-2.5 py-1.5 text-xs font-semibold text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white rounded-lg transition-colors cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
