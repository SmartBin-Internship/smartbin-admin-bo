"use client";

import { Calendar, MapPin, Check } from "lucide-react";
import { useMemo } from "react";
import { MapBin } from "../../services/dashboard.service";
import SearchBar from "../common/SearchBar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type DateRangeOption = "today" | "7d" | "30d";

interface GlobalFilterControlsProps {
  dateRange: DateRangeOption;
  onDateRangeChange: (range: DateRangeOption) => void;
  selectedRegion: string;
  onRegionChange: (region: string) => void;
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  bins: MapBin[];
}

export default function GlobalFilterControls({
  dateRange,
  onDateRangeChange,
  selectedRegion,
  onRegionChange,
  searchQuery,
  onSearchQueryChange,
  bins,
}: GlobalFilterControlsProps) {
  // Extract unique regions/station locations dynamically from map bins
  const regions = useMemo(() => {
    const set = new Set<string>();
    bins.forEach((b) => {
      if (b.locationName) {
        // Simple extraction of primary district/area if formatted as "Area, City" or "Area"
        const parts = b.locationName.split(",");
        const mainArea = parts[0].trim();
        if (mainArea) set.add(mainArea);
      }
    });

    // Default regions list in Phnom Penh if non-dynamic
    const defaultList = [
      "Daun Penh",
      "Chamkarmon",
      "Tuol Kork",
      "Sen Sok",
      "BKK1",
      "Chroy Changvar",
    ];
    defaultList.forEach((r) => set.add(r));

    return Array.from(set).sort();
  }, [bins]);

  const dateOptions: { id: DateRangeOption; label: string; sub: string }[] = [
    { id: "today", label: "Today", sub: "24 Hours" },
    { id: "7d", label: "7 Days", sub: "Last Week" },
    { id: "30d", label: "30 Days", sub: "Last Month" },
  ];

  return (
    <div className="rounded-3xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        {/* LEFT: FILTER LABEL & REGION / LOCATION DROPDOWN */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Region / Station Dropdown */}
          <div className="relative flex-1 min-w-[220px] sm:w-60">
            <MapPin className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-zinc-500 dark:text-zinc-400" />
            <Select value={selectedRegion} onValueChange={onRegionChange}>
              <SelectTrigger className="pl-9">
                <SelectValue placeholder="All Regions / Stations" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Regions / Stations</SelectItem>
                {regions.map((region) => (
                  <SelectItem key={region} value={region}>
                    {region} Station
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Search Box */}
          <div className="flex-1 min-w-[200px] sm:w-64">
            <SearchBar
              value={searchQuery}
              onChange={onSearchQueryChange}
              placeholder="Search SmartBin..."
              size="md"
              ariaLabel="Search SmartBin"
            />
          </div>
        </div>

        {/* RIGHT: DATE RANGE PICKER */}
        <div className="flex items-center justify-between gap-3 lg:justify-end">
          {/* Date Range Selector Segmented Control */}
          <div className="flex items-center gap-1 rounded-2xl border border-zinc-200 bg-zinc-100/80 p-1 dark:border-zinc-800 dark:bg-zinc-950/60">
            <div className="px-2 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 hidden sm:flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" />
              Range:
            </div>
            {dateOptions.map((option) => {
              const isActive = dateRange === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => onDateRangeChange(option.id)}
                  className={`flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all ${
                    isActive
                      ? "bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-white"
                      : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                  }`}
                >
                  {isActive && (
                    <Check className="h-3 w-3 text-zinc-700 dark:text-zinc-300" />
                  )}
                  <span>{option.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
