"use client";

import React, { useState } from "react";
import {
  Search,
  X,
  RefreshCw,
  Download,
  Filter,
  RotateCcw,
  Calendar,
  FileSpreadsheet,
  FileCode,
  ChevronDown,
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ActivityStatus } from "@/services/activity-log.service";
import {
  ACTION_CONFIG,
  RESOURCE_CONFIG,
  toLocalDateInputValue,
  fromLocalDateInputStart,
  fromLocalDateInputEnd,
  getLocalTodayStartISO,
  getLocalTodayEndISO,
} from "./types";

interface ActivityLogFilterBarProps {
  searchTerm: string;
  onSearchChange: (val: string) => void;
  resourceFilter: string;
  onResourceFilterChange: (val: string) => void;
  actionFilter: string;
  onActionFilterChange: (val: string) => void;
  statusFilter: "all" | ActivityStatus;
  onStatusFilterChange: (val: "all" | ActivityStatus) => void;
  districtFilter: string;
  onDistrictFilterChange: (val: string) => void;
  startDate: string;
  onStartDateChange: (val: string) => void;
  endDate: string;
  onEndDateChange: (val: string) => void;
  onResetFilters: () => void;
  onRefresh: () => void;
  refreshing: boolean;
  onExport: (format: "csv" | "json") => void;
  exporting: boolean;
  hasActiveFilters: boolean;
}

export default function ActivityLogFilterBar({
  searchTerm,
  onSearchChange,
  resourceFilter,
  onResourceFilterChange,
  actionFilter,
  onActionFilterChange,
  statusFilter,
  onStatusFilterChange,
  districtFilter,
  onDistrictFilterChange,
  startDate,
  onStartDateChange,
  endDate,
  onEndDateChange,
  onResetFilters,
  onRefresh,
  refreshing,
  onExport,
  exporting,
  hasActiveFilters,
}: ActivityLogFilterBarProps) {
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  return (
    <div className="space-y-3">
      {/* Primary Bar: Search, Quick Filters & Main Action Buttons */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white dark:bg-zinc-950 p-4 rounded-xl border border-slate-200 dark:border-zinc-800 shadow-xs">
        {/* Left Side: Search & Primary Selects */}
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          {/* Search Box */}
          <div className="relative flex-1 min-w-[240px] max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by actor, action, resource, details, or ID..."
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-blue-400 dark:focus:bg-zinc-950 transition-all"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 cursor-pointer"
                title="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Module / Resource Filter */}
          <div className="w-40">
            <Select
              value={resourceFilter}
              onValueChange={onResourceFilterChange}
            >
              <SelectTrigger className="h-9 rounded-xl border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-700 shadow-2xs hover:bg-slate-100/70 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 dark:focus:border-blue-400">
                <SelectValue placeholder="All Modules" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Modules</SelectItem>
                {Object.entries(RESOURCE_CONFIG).map(([key, config]) => (
                  <SelectItem key={key} value={key}>
                    {config.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Action Type Filter */}
          <div className="w-36">
            <Select value={actionFilter} onValueChange={onActionFilterChange}>
              <SelectTrigger className="h-9 rounded-xl border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-700 shadow-2xs hover:bg-slate-100/70 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 dark:focus:border-blue-400">
                <SelectValue placeholder="All Actions" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Actions</SelectItem>
                <SelectItem value="HIGH_IMPACT">High-Impact Actions</SelectItem>
                {Object.entries(ACTION_CONFIG).map(([key, config]) => (
                  <SelectItem key={key} value={key}>
                    {config.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Status Filter */}
          <div className="w-32">
            <Select
              value={statusFilter}
              onValueChange={(val) =>
                onStatusFilterChange(val as "all" | ActivityStatus)
              }
            >
              <SelectTrigger className="h-9 rounded-xl border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-700 shadow-2xs hover:bg-slate-100/70 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 dark:focus:border-blue-400">
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="SUCCESS">Success Only</SelectItem>
                <SelectItem value="FAILED">Failed Only</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Advanced Filters Toggle */}
          <button
            type="button"
            onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
            className={`flex items-center gap-1.5 h-9 px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
              showAdvancedFilters || startDate || endDate || districtFilter
                ? "bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-950/40 dark:border-blue-800 dark:text-blue-400"
                : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50 dark:bg-zinc-900 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>Dates & Jurisdiction</span>
            <ChevronDown
              className={`w-3 h-3 transition-transform ${
                showAdvancedFilters ? "rotate-180" : ""
              }`}
            />
          </button>

          {/* Reset Filters */}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="flex items-center gap-1.5 h-9 px-3 rounded-xl border border-dashed border-slate-300 dark:border-zinc-700 text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 hover:border-slate-400 text-xs font-medium transition-colors cursor-pointer"
              title="Reset all filters"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>

        {/* Right Side: Refresh & Export */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="flex items-center justify-center h-9 w-9 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer disabled:opacity-50"
            title="Refresh logs"
          >
            <RefreshCw
              className={`w-4 h-4 ${refreshing ? "animate-spin text-blue-600" : ""}`}
            />
          </button>

          {/* Export Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                disabled={exporting}
                className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 h-9 rounded-xl transition-colors shadow-xs cursor-pointer disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                <span>{exporting ? "Exporting..." : "Export Audit Log"}</span>
                <ChevronDown className="w-3 h-3 ml-0.5 opacity-80" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem
                onClick={() => onExport("csv")}
                className="flex items-center gap-2 text-xs py-2 cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                <span>Download as CSV</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => onExport("json")}
                className="flex items-center gap-2 text-xs py-2 cursor-pointer"
              >
                <FileCode className="w-4 h-4 text-blue-600" />
                <span>Download as JSON</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Expandable Advanced Filters Row: District & Date Range */}
      {showAdvancedFilters && (
        <div className="flex flex-wrap items-center gap-3 bg-slate-50/80 dark:bg-zinc-900/60 p-3.5 rounded-xl border border-slate-200 dark:border-zinc-800 text-xs">
          {/* District Filter */}
          <div className="flex items-center gap-2">
            <span className="text-slate-500 dark:text-zinc-400 font-medium">
              District:
            </span>
            <input
              type="text"
              placeholder="e.g. Daun Penh, Chamkarmon..."
              value={districtFilter}
              onChange={(e) => onDistrictFilterChange(e.target.value)}
              className="h-8 w-44 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-hidden dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
            />
          </div>

          {/* Date Range: Start Date */}
          <div className="flex items-center gap-2">
            <span className="text-slate-500 dark:text-zinc-400 font-medium flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-slate-400" /> From:
            </span>
            <input
              type="date"
              value={toLocalDateInputValue(startDate)}
              onChange={(e) =>
                onStartDateChange(fromLocalDateInputStart(e.target.value))
              }
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-hidden dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
            />
          </div>

          {/* Date Range: End Date */}
          <div className="flex items-center gap-2">
            <span className="text-slate-500 dark:text-zinc-400 font-medium flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-slate-400" /> To:
            </span>
            <input
              type="date"
              value={toLocalDateInputValue(endDate)}
              onChange={(e) =>
                onEndDateChange(fromLocalDateInputEnd(e.target.value))
              }
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-hidden dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
            />
          </div>

          {/* Quick Date Shortcuts */}
          <div className="flex items-center gap-1 ml-auto">
            <button
              type="button"
              onClick={() => {
                onStartDateChange(getLocalTodayStartISO());
                onEndDateChange(getLocalTodayEndISO());
              }}
              className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-300 hover:bg-slate-100 cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => {
                const now = new Date();
                const past7 = new Date(
                  now.getFullYear(),
                  now.getMonth(),
                  now.getDate() - 7,
                  0,
                  0,
                  0,
                  0,
                );
                onStartDateChange(past7.toISOString());
                onEndDateChange(getLocalTodayEndISO());
              }}
              className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-300 hover:bg-slate-100 cursor-pointer"
            >
              Last 7 Days
            </button>
            <button
              type="button"
              onClick={() => {
                const now = new Date();
                const past30 = new Date(
                  now.getFullYear(),
                  now.getMonth(),
                  now.getDate() - 30,
                  0,
                  0,
                  0,
                  0,
                );
                onStartDateChange(past30.toISOString());
                onEndDateChange(getLocalTodayEndISO());
              }}
              className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-300 hover:bg-slate-100 cursor-pointer"
            >
              Last 30 Days
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
