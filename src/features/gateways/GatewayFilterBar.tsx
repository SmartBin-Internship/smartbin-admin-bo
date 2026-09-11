"use client";

import React from "react";
import {
  Search,
  X,
  RefreshCw,
  Plus,
  Table as TableIcon,
  LayoutGrid,
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { PHNOM_PENH_DISTRICTS } from "@/utils/district.utils";
import { Shield, AlertTriangle } from "lucide-react";

export type ViewMode = "table" | "grid";

interface GatewayFilterBarProps {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  statusFilter: "all" | "online" | "offline";
  onStatusFilterChange: (status: "all" | "online" | "offline") => void;
  districtFilter?: string;
  onDistrictFilterChange?: (district: string) => void;
  isSubAdmin?: boolean;
  userDistrict?: string;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  onRefresh: () => void;
  onOpenCreateModal: () => void;
  refreshing: boolean;
  canCreateGateway: boolean;
}

export default function GatewayFilterBar({
  searchTerm,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  districtFilter = "all",
  onDistrictFilterChange,
  isSubAdmin = false,
  userDistrict = "",
  viewMode,
  onViewModeChange,
  onRefresh,
  onOpenCreateModal,
  refreshing,
  canCreateGateway,
}: GatewayFilterBarProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between bg-white dark:bg-zinc-900/60 p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 shadow-xs">
      {/* Left side: Search & Filter dropdowns */}
      <div className="flex flex-1 flex-wrap items-center gap-2.5">
        {/* Search Input */}
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            placeholder="Search by name, EUI, or location..."
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            className="h-9 w-full rounded-lg border border-zinc-200 bg-zinc-50/50 pl-9 pr-8 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-blue-500 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-blue-400 dark:focus:bg-zinc-900 transition-all"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
              title="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Status Filter */}
        <div className="w-36">
          <Select
            value={statusFilter}
            onValueChange={(val) =>
              onStatusFilterChange(val as "all" | "online" | "offline")
            }
          >
            <SelectTrigger className="h-9 rounded-lg border-zinc-200 bg-zinc-50/50 text-xs font-medium text-zinc-700 shadow-2xs hover:bg-zinc-100/70 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-900 dark:focus:border-blue-400">
              <SelectValue placeholder="All Statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">
                <div className="flex items-center gap-2">
                  <span>All Statuses</span>
                </div>
              </SelectItem>
              <SelectItem value="online">
                <div className="flex items-center gap-2">
                  <span>Online Only</span>
                </div>
              </SelectItem>
              <SelectItem value="offline">
                <div className="flex items-center gap-2">
                  <span>Offline Only</span>
                </div>
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* District Jurisdiction Filter (Super-Admin) or Badge (Sub-Admin) */}
        {isSubAdmin ? (
          <div
            className={`flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold shadow-2xs ${
              userDistrict
                ? "border-purple-200/80 bg-purple-50/80 text-purple-700 dark:border-purple-800/50 dark:bg-purple-950/40 dark:text-purple-300"
                : "border-amber-200/90 bg-amber-50/90 text-amber-800 dark:border-amber-800/50 dark:bg-amber-950/40 dark:text-amber-300"
            }`}
          >
            {userDistrict ? (
              <Shield className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
            )}
            <span className="truncate max-w-[150px]">
              {userDistrict || "No District Assigned"}
            </span>
          </div>
        ) : (
          <div className="w-44">
            <Select
              value={districtFilter}
              onValueChange={(val) => onDistrictFilterChange?.(val)}
            >
              <SelectTrigger className="h-9 rounded-lg border-zinc-200 bg-zinc-50/50 text-xs font-medium text-zinc-700 shadow-2xs hover:bg-zinc-100/70 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-900 dark:focus:border-blue-400">
                <SelectValue placeholder="All Districts" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">
                  <span>All Districts (Phnom Penh)</span>
                </SelectItem>
                {PHNOM_PENH_DISTRICTS.map((d) => (
                  <SelectItem key={d} value={d}>
                    <span>{d}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {/* Right side: View Switcher, Refresh, and Create Gateway */}
      <div className="flex items-center gap-2 self-end sm:self-auto">
        {/* View Mode Toggle */}
        <div className="flex items-center rounded-lg border border-zinc-200 dark:border-zinc-800 p-0.5 bg-zinc-100/60 dark:bg-zinc-950">
          <button
            type="button"
            onClick={() => onViewModeChange("table")}
            className={`p-1.5 rounded-md text-xs font-medium transition-all ${
              viewMode === "table"
                ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs"
                : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200"
            }`}
            title="Table View"
          >
            <TableIcon className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange("grid")}
            className={`p-1.5 rounded-md text-xs font-medium transition-all ${
              viewMode === "grid"
                ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs"
                : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200"
            }`}
            title="Grid View"
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
        </div>

        {/* Refresh button */}
        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 shadow-xs hover:bg-zinc-50 active:bg-zinc-100 disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:active:bg-zinc-700 transition-colors"
          title="Refresh gateways"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 text-zinc-500 ${
              refreshing ? "animate-spin text-blue-600 dark:text-blue-400" : ""
            }`}
          />
          <span className="hidden sm:inline">Refresh</span>
        </button>

        {/* Register Gateway button */}
        {canCreateGateway && (
          <button
            type="button"
            onClick={onOpenCreateModal}
            className="flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 text-xs font-semibold text-white shadow-sm shadow-blue-600/20 hover:bg-blue-500 active:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 transition-all cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Register Gateway</span>
          </button>
        )}
      </div>
    </div>
  );
}
