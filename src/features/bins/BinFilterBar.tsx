"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  LayoutList,
  LayoutGrid,
  RotateCcw,
  Building2,
  MapPin,
  SlidersHorizontal,
  ChevronDown,
  Check,
  UserX,
  Tag,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Wrench,
  WifiOff,
} from "lucide-react";
import SearchBar from "@/components/common/SearchBar";
import { OwnerRecord } from "@/services/owner.service";
export type ViewMode = "table" | "card" | "map";

interface CustomDropdownOption {
  id: string;
  label: string;
  icon?: React.ElementType;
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
    options.find((o) => o.id === selectedValue) || options[0];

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
        className={`h-8.5 inline-flex items-center justify-between gap-2 rounded-xl border bg-white px-3 text-xs font-semibold text-zinc-800 transition-all duration-200 ease-out active:scale-95 hover:border-zinc-300 hover:shadow-2xs focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-zinc-700 ${
          isOpen
            ? "border-zinc-400 shadow-xs ring-2 ring-zinc-900/5 dark:border-zinc-600 dark:ring-white/10"
            : "border-zinc-200"
        }`}
      >
        <div className="flex items-center gap-1.5 truncate">
          <TriggerIcon className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400 shrink-0" />
          <span className="truncate max-w-[130px] sm:max-w-[170px]">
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
        <div className="absolute left-0 top-full mt-1.5 z-50 w-56 sm:w-64 origin-top-left rounded-2xl border border-zinc-200/80 bg-white/95 backdrop-blur-md p-2 shadow-xl animate-in fade-in-0 zoom-in-95 slide-in-from-top-2 duration-150 dark:border-zinc-800/90 dark:bg-zinc-900/95">
          <div className="px-2 pt-1 pb-1.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 border-b border-zinc-100 dark:border-zinc-800/80 mb-1 flex items-center justify-between">
            <span>{headerTitle}</span>
            <span className="text-[9px] font-normal text-zinc-400">
              ({options.length})
            </span>
          </div>
          <div className="max-h-56 overflow-y-auto space-y-0.5 pr-0.5">
            {options.map((opt) => {
              const isSelected = selectedValue === opt.id;
              const ItemIcon = opt.icon || SlidersHorizontal;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    onSelect(opt.id);
                    setIsOpen(false);
                  }}
                  className={`w-full flex items-center justify-between rounded-xl px-2.5 py-1.5 text-xs transition-all duration-150 ease-out active:scale-[0.98] text-left ${
                    isSelected
                      ? "bg-zinc-100 font-semibold text-zinc-900 dark:bg-zinc-800 dark:text-zinc-50 shadow-2xs"
                      : "text-zinc-700 hover:bg-zinc-100/70 dark:text-zinc-300 dark:hover:bg-zinc-800/60"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <ItemIcon
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isSelected
                          ? "text-zinc-900 dark:text-zinc-100"
                          : "text-zinc-400 dark:text-zinc-500"
                      }`}
                    />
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

interface BinFilterBarProps {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  statusFilter: string;
  onStatusFilterChange: (value: string) => void;
  locationFilter: string;
  onLocationFilterChange: (value: string) => void;
  ownerFilter: string;
  onOwnerFilterChange: (value: string) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  locations: string[];
  owners?: OwnerRecord[];
  onResetFilters?: () => void;
  totalFilteredCount?: number;
  totalCount?: number;
}

export default function BinFilterBar({
  searchTerm,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  locationFilter,
  onLocationFilterChange,
  ownerFilter,
  onOwnerFilterChange,
  viewMode,
  onViewModeChange,
  locations,
  owners = [],
  onResetFilters,
  totalFilteredCount,
  totalCount,
}: BinFilterBarProps) {
  const hasActiveFilters =
    searchTerm !== "" ||
    statusFilter !== "all" ||
    locationFilter !== "all" ||
    ownerFilter !== "all";
  const locationOptions: CustomDropdownOption[] = [
    { id: "all", label: "All Districts", icon: SlidersHorizontal },
    ...locations.map((loc) => ({
      id: loc,
      label:
        loc === "Unassigned"
          ? "Unassigned District"
          : loc.startsWith("Khan ")
            ? loc
            : `Khan ${loc}`,
      icon: MapPin,
    })),
  ];

  const ownerOptions: CustomDropdownOption[] = [
    { id: "all", label: "All Owners", icon: SlidersHorizontal },
    { id: "unassigned", label: "Unassigned", icon: UserX },
    ...owners.map((o) => ({
      id: o.id,
      label: o.name,
      icon: Building2,
    })),
  ];

  const statusOptions: CustomDropdownOption[] = [
    { id: "all", label: "All Statuses", icon: SlidersHorizontal },
    { id: "available", label: "Available (Online)", icon: CheckCircle2 },
    { id: "warning", label: "Warning (70-89%)", icon: AlertTriangle },
    { id: "full", label: "Critical / Full (≥90%)", icon: AlertCircle },
    { id: "maintenance", label: "Maintenance", icon: Wrench },
    { id: "offline", label: "Offline", icon: WifiOff },
  ];

  return (
    <div className="flex flex-col gap-2.5 rounded-2xl border border-zinc-200 bg-white p-2.5 sm:p-3 shadow-xs dark:border-zinc-800 dark:bg-zinc-950">
      <div className="flex flex-col gap-2.5 xl:flex-row xl:items-center xl:justify-between">
        {/* Left Group: Location Filter, Owner Filter, Status Filter, Reset & View Switcher */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          {/* District Custom Dropdown */}
          <CustomFilterDropdown
            headerTitle="FILTER BY DISTRICT"
            selectedValue={locationFilter}
            options={locationOptions}
            onSelect={onLocationFilterChange}
            triggerIcon={MapPin}
          />

          {/* Owner Custom Dropdown */}
          <CustomFilterDropdown
            headerTitle="FILTER BY OWNER"
            selectedValue={ownerFilter}
            options={ownerOptions}
            onSelect={onOwnerFilterChange}
            triggerIcon={Building2}
          />

          {/* Status Custom Dropdown */}
          <CustomFilterDropdown
            headerTitle="FILTER BY STATUS"
            selectedValue={statusFilter}
            options={statusOptions}
            onSelect={onStatusFilterChange}
            triggerIcon={Tag}
          />

          {/* Reset Filters button */}
          {hasActiveFilters && onResetFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="h-8.5 inline-flex items-center gap-1.5 rounded-xl border border-dashed border-zinc-300 bg-transparent px-2.5 text-xs font-medium text-zinc-600 transition-colors hover:border-zinc-400 hover:text-zinc-900 dark:border-zinc-700 dark:text-zinc-400 dark:hover:border-zinc-600 dark:hover:text-zinc-200"
              title="Reset all filters"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>
                Reset
                {totalCount !== undefined
                  ? ` (${totalFilteredCount ?? 0}/${totalCount})`
                  : ""}
              </span>
            </button>
          )}

          {/* View Switcher Toggle */}
          <div className="inline-flex items-center rounded-xl bg-zinc-100/80 p-0.5 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 shrink-0">
            <button
              type="button"
              onClick={() => onViewModeChange("table")}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-all duration-150 active:scale-95 ${
                viewMode === "table"
                  ? "bg-white text-zinc-900 shadow-2xs dark:bg-zinc-800 dark:text-zinc-50"
                  : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              }`}
              title="Table View"
            >
              <LayoutList className="h-3.5 w-3.5" />
              <span>Table</span>
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange("card")}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-all duration-150 active:scale-95 ${
                viewMode === "card"
                  ? "bg-white text-zinc-900 shadow-2xs dark:bg-zinc-800 dark:text-zinc-50"
                  : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              }`}
              title="Cards View"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>Cards</span>
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange("map")}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-all duration-150 active:scale-95 ${
                viewMode === "map"
                  ? "bg-white text-blue-600 shadow-2xs dark:bg-zinc-800 dark:text-blue-400"
                  : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              }`}
              title="Interactive Map View"
            >
              <MapPin className="h-3.5 w-3.5" />
              <span>Map</span>
            </button>
          </div>
        </div>

        {/* Right Group: Search Input Bar */}
        <div className="w-full sm:w-64 lg:w-72 shrink-0">
          <SearchBar
            value={searchTerm}
            onChange={onSearchChange}
            placeholder="Search serial EUI, location, owner..."
            size="sm"
            ariaLabel="Search smart bins"
          />
        </div>
      </div>
    </div>
  );
}
