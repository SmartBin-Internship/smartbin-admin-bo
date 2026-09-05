"use client";

import { useState } from "react";
import {
  Download,
  Calendar,
  Filter,
  RefreshCw,
  FileSpreadsheet,
  FileText,
  ChevronDown,
  LayoutDashboard,
  Trash2,
  Users,
  ShieldCheck,
  Check,
} from "lucide-react";
import { AnalyticsTab, DateRangePreset } from "../types";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ChronoSelect } from "@/components/ui/chrono-select";
import { format } from "date-fns";

interface AnalyticsFilterBarProps {
  activeTab: AnalyticsTab;
  onTabChange: (tab: AnalyticsTab) => void;
  selectedRange: DateRangePreset;
  onRangeChange: (range: DateRangePreset) => void;
  selectedDistrict: string;
  onDistrictChange: (district: string) => void;
  startDate: string;
  endDate: string;
  onCustomDateChange: (start: string, end: string) => void;
  onRefresh: () => void;
  onExportCsv: () => void;
  onExportPdf: () => void;
  isExporting?: boolean;
  isLoading?: boolean;
  isDistrictLocked?: boolean;
}

const DISTRICT_OPTIONS = [
  { value: "all", label: "All Districts / Sectors" },
  { value: "Daun Penh", label: "Daun Penh, Phnom Penh" },
  { value: "Chamkarmon", label: "Chamkarmon (BKK1), Phnom Penh" },
  { value: "Toul Kork", label: "Toul Kork, Phnom Penh" },
  { value: "Svay Dangkum", label: "Svay Dangkum, Siem Reap" },
  { value: "Mittapheap", label: "Mittapheap, Preah Sihanouk" },
];

export default function AnalyticsFilterBar({
  activeTab,
  onTabChange,
  selectedRange,
  onRangeChange,
  selectedDistrict,
  onDistrictChange,
  startDate,
  endDate,
  onCustomDateChange,
  onRefresh,
  onExportCsv,
  onExportPdf,
  isExporting = false,
  isLoading = false,
  isDistrictLocked = false,
}: AnalyticsFilterBarProps) {
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [tempStart, setTempStart] = useState(startDate);
  const [tempEnd, setTempEnd] = useState(endDate);

  const tabs: {
    id: AnalyticsTab;
    label: string;
    icon: typeof LayoutDashboard;
  }[] = [
    { id: "platform-stats", label: "Platform Overview", icon: LayoutDashboard },
    { id: "device-usage", label: "SmartBin & Gateway Usage", icon: Trash2 },
    { id: "owners", label: "Owner Statistics", icon: Users },
    {
      id: "performance",
      label: "Platform Performance & SLA",
      icon: ShieldCheck,
    },
  ];

  const presets: { id: DateRangePreset; label: string }[] = [
    { id: "24h", label: "24H" },
    { id: "7d", label: "7D" },
    { id: "30d", label: "30D" },
    { id: "90d", label: "90D" },
    { id: "1y", label: "1Y" },
    { id: "custom", label: "Custom" },
  ];

  const handleApplyCustomDates = () => {
    if (tempStart && tempEnd) {
      onCustomDateChange(tempStart, tempEnd);
      setShowCustomModal(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* TOP ROW: Title & Quick Date / Export Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Analytics & Reports
          </h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400">
            Insights into waste collection performance, bin telemetry, and
            collection efficiency.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Preset Buttons */}
          <div className="flex items-center bg-slate-200/70 dark:bg-zinc-800 p-1 rounded-xl text-xs font-semibold">
            {presets.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  if (p.id === "custom") {
                    setShowCustomModal(true);
                  } else {
                    onRangeChange(p.id);
                  }
                }}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  selectedRange === p.id
                    ? "bg-blue-600 text-white shadow-sm font-bold"
                    : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* District Selector Filter */}
          <div className="w-[200px] sm:w-[220px]">
            <Select
              value={selectedDistrict}
              disabled={isDistrictLocked}
              onValueChange={(val) => {
                if (isDistrictLocked) return;
                onDistrictChange(val);
              }}
            >
              <SelectTrigger
                className={`h-10 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-200 text-xs font-semibold rounded-xl shadow-xs focus:ring-2 focus:ring-blue-500/20 ${
                  isDistrictLocked
                    ? "cursor-not-allowed bg-zinc-100 dark:bg-zinc-800 opacity-80"
                    : ""
                }`}
                title={
                  isDistrictLocked
                    ? `Jurisdiction locked to ${selectedDistrict}`
                    : undefined
                }
              >
                <div className="flex items-center gap-2 truncate">
                  <Filter className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 shrink-0" />
                  <SelectValue placeholder="All Districts / Sectors" />
                </div>
              </SelectTrigger>
              <SelectContent className="rounded-xl border-slate-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md">
                {!isDistrictLocked && (
                  <SelectItem value="all" className="text-xs">
                    All Districts / Sectors
                  </SelectItem>
                )}
                {DISTRICT_OPTIONS.filter((d) => d.value !== "all").map((d) => (
                  <SelectItem
                    key={d.value}
                    value={d.value}
                    disabled={isDistrictLocked && d.value !== selectedDistrict}
                    className="text-xs"
                  >
                    {d.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Refresh Button */}
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            title="Refresh analytics data"
            className="flex items-center justify-center h-10 w-10 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white rounded-xl transition-colors shadow-sm disabled:opacity-50"
          >
            <RefreshCw
              className={`w-4 h-4 ${isLoading ? "animate-spin text-blue-600" : ""}`}
            />
          </button>

          {/* Export CSV / PDF Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                disabled={isExporting || isLoading}
                className="gap-2 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-xs font-semibold px-4 h-10 rounded-xl transition-colors shadow-sm disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                <span>
                  {isExporting
                    ? "Exporting..."
                    : isLoading
                      ? "Loading..."
                      : "Export CSV/PDF"}
                </span>
                <ChevronDown className="w-3.5 h-3.5 opacity-80" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="w-56 p-1.5 rounded-2xl border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 shadow-xl"
            >
              <DropdownMenuItem
                disabled={isExporting || isLoading}
                onClick={onExportCsv}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold cursor-pointer text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-900 disabled:opacity-50 disabled:pointer-events-none"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div>
                  <p className="text-slate-900 dark:text-white font-medium">
                    Export CSV Report
                  </p>
                  <p className="text-[10px] text-slate-400 dark:text-zinc-500 font-normal">
                    Raw multi-section tabular data
                  </p>
                </div>
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={isExporting || isLoading}
                onClick={onExportPdf}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold cursor-pointer text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-900 disabled:opacity-50 disabled:pointer-events-none"
              >
                <FileText className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                <div>
                  <p className="text-slate-900 dark:text-white font-medium">
                    Export PDF Document
                  </p>
                  <p className="text-[10px] text-slate-400 dark:text-zinc-500 font-normal">
                    Printable executive summary
                  </p>
                </div>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* TABS NAVIGATION */}
      <div className="flex items-center gap-1 border-b border-slate-200 dark:border-zinc-800 overflow-x-auto pb-1 scrollbar-none">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-t-xl transition-all whitespace-nowrap border-b-2 ${
                isActive
                  ? "border-blue-600 text-blue-600 dark:border-blue-500 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-950/20"
                  : "border-transparent text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200 hover:bg-slate-100/50 dark:hover:bg-zinc-900/50"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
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
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onRangeChange("custom");
                  handleApplyCustomDates();
                }}
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-sm transition-colors"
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
