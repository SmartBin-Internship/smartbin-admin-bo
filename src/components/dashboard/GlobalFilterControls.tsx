"use client";

import { Calendar, MapPin, Radio, Check } from "lucide-react";
import { useMemo } from "react";
import { MapBin } from "../../services/dashboard.service";
import { GatewayRecord } from "../../services/gateway.service";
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
  selectedDistrict: string;
  onDistrictChange: (district: string) => void;
  selectedGateway: string;
  onGatewayChange: (gatewayId: string) => void;
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  bins: MapBin[];
  gateways: GatewayRecord[];
  isDistrictLocked?: boolean;
}

export default function GlobalFilterControls({
  dateRange,
  onDateRangeChange,
  selectedDistrict,
  onDistrictChange,
  selectedGateway,
  onGatewayChange,
  searchQuery,
  onSearchQueryChange,
  bins,
  gateways,
  isDistrictLocked = false,
}: GlobalFilterControlsProps) {
  // Extract unique municipal districts from bins, gateways and default list
  const districts = useMemo(() => {
    const set = new Set<string>();

    // Standard municipal districts
    const defaultDistricts = [
      "Daun Penh",
      "Chamkar Mon",
      "Tuol Kork",
      "Sen Sok",
      "BKK1",
      "Chroy Changvar",
      "Chbar Ampov",
    ];
    defaultDistricts.forEach((d) => set.add(d));

    // Dynamic districts from bins
    bins.forEach((b) => {
      if (b.district?.trim()) set.add(b.district.trim());
    });

    // Dynamic districts from gateways
    gateways.forEach((g) => {
      if (g.district?.trim()) set.add(g.district.trim());
    });

    return Array.from(set).sort();
  }, [bins, gateways]);

  // Filter gateways dynamically based on the selected district
  const availableGateways = useMemo(() => {
    if (selectedDistrict === "all") {
      return gateways;
    }
    const target = selectedDistrict.toLowerCase().trim();
    return gateways.filter((g) => {
      const gDist = (g.district || "").toLowerCase().trim();
      const gLoc = (g.locationName || "").toLowerCase().trim();
      const gName = (g.name || "").toLowerCase().trim();
      return (
        gDist === target ||
        gDist.includes(target) ||
        gLoc.includes(target) ||
        gName.includes(target)
      );
    });
  }, [gateways, selectedDistrict]);

  const dateOptions: { id: DateRangeOption; label: string; sub: string }[] = [
    { id: "today", label: "Today", sub: "24 Hours" },
    { id: "7d", label: "7 Days", sub: "Last Week" },
    { id: "30d", label: "30 Days", sub: "Last Month" },
  ];

  return (
    <div className="rounded-3xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-5">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        {/* LEFT: DISTRICT SELECTOR, GATEWAY SELECTOR & SEARCH */}
        <div className="flex flex-wrap items-center gap-3">
          {/* 1. Municipal District Dropdown */}
          <div className="relative flex-1 min-w-[190px] sm:w-52">
            <MapPin className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-zinc-500 dark:text-zinc-400" />
            <Select
              value={selectedDistrict}
              disabled={isDistrictLocked}
              onValueChange={(val) => {
                if (isDistrictLocked) return;
                onDistrictChange(val);
                // Reset gateway to "all" when changing district to prevent stale mismatches
                onGatewayChange("all");
              }}
            >
              <SelectTrigger
                className={`pl-9 font-medium ${
                  isDistrictLocked
                    ? "cursor-not-allowed bg-zinc-100 dark:bg-zinc-800 text-zinc-500"
                    : ""
                }`}
                title={
                  isDistrictLocked
                    ? `Jurisdiction locked to ${selectedDistrict}`
                    : undefined
                }
              >
                <SelectValue placeholder="All Districts" />
              </SelectTrigger>
              <SelectContent>
                {!isDistrictLocked && (
                  <SelectItem value="all">All Districts</SelectItem>
                )}
                {districts.map((district) => (
                  <SelectItem
                    key={district}
                    value={district}
                    disabled={isDistrictLocked && district !== selectedDistrict}
                  >
                    {district}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* 2. Gateway / Base Station Dropdown */}
          <div className="relative flex-1 min-w-[210px] sm:w-64">
            <Radio className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-zinc-500 dark:text-zinc-400" />
            <Select value={selectedGateway} onValueChange={onGatewayChange}>
              <SelectTrigger className="pl-9 font-medium">
                <SelectValue
                  placeholder={
                    selectedDistrict === "all"
                      ? "All Gateways"
                      : `All Gateways in ${selectedDistrict}`
                  }
                />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">
                  {selectedDistrict === "all" ? "All Gateways" : `All Gateways`}
                </SelectItem>
                {availableGateways.map((gw) => (
                  <SelectItem key={gw.id} value={gw.id}>
                    <span className="flex items-center gap-2">
                      <span
                        className={`h-2 w-2 rounded-full ${
                          gw.isOnline ? "bg-emerald-500" : "bg-zinc-400"
                        }`}
                      />
                      <span className="truncate">{gw.name}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* 3. Search Box */}
          <div className="flex-1 min-w-[200px] sm:w-60">
            <SearchBar
              value={searchQuery}
              onChange={onSearchQueryChange}
              placeholder="Search SmartBin or EUI..."
              size="md"
              ariaLabel="Search SmartBin"
            />
          </div>
        </div>

        {/* RIGHT: DATE RANGE PICKER */}
        <div className="flex items-center justify-between gap-3 xl:justify-end">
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
