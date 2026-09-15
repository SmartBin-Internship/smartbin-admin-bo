"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import {
  ChevronDown,
  Check,
  MapPin,
  X,
  Plus,
  Shield,
  Edit3,
} from "lucide-react";
import { PHNOM_PENH_DISTRICTS } from "@/utils/district.utils";
import { cn } from "@/lib/utils";

export interface DistrictSelectDropdownProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  isSubAdmin?: boolean;
  subAdminDistrict?: string;
  placeholder?: string;
  className?: string;
  error?: boolean;
}

export function DistrictSelectDropdown({
  value,
  onChange,
  disabled = false,
  isSubAdmin = false,
  subAdminDistrict = "",
  placeholder = "Select District Jurisdiction (Phnom Penh)...",
  className,
  error = false,
}: DistrictSelectDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isCustomMode, setIsCustomMode] = useState(false);
  const [customInputText, setCustomInputText] = useState("");

  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const customInputRef = useRef<HTMLInputElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
        setIsCustomMode(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
    }
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, [isOpen]);

  // Focus search or custom input when opened
  useEffect(() => {
    if (isOpen) {
      if (isCustomMode) {
        customInputRef.current?.focus();
      } else {
        searchInputRef.current?.focus();
      }
    }
  }, [isOpen, isCustomMode]);

  // Filtered districts
  const filteredDistricts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return PHNOM_PENH_DISTRICTS;
    return PHNOM_PENH_DISTRICTS.filter((d) => d.toLowerCase().includes(q));
  }, [searchQuery]);

  const isStandardKhan = Boolean(
    value && (PHNOM_PENH_DISTRICTS as readonly string[]).includes(value),
  );
  const isCustomValue = Boolean(value && !isStandardKhan);

  // Sub-Admin Locked State
  if (isSubAdmin) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-100/80 px-3 py-2 text-xs font-semibold text-zinc-700 dark:border-zinc-800 dark:bg-zinc-800/80 dark:text-zinc-300 shadow-2xs">
        <Shield className="h-3.5 w-3.5 text-blue-500" />
        <span>{subAdminDistrict || value || "Assigned District"}</span>
        <span className="text-[10px] font-normal text-zinc-500 dark:text-zinc-400 ml-auto">
          (Sub-Admin Assigned Jurisdiction)
        </span>
      </div>
    );
  }

  const handleSelectKhan = (khan: string) => {
    onChange(khan);
    setIsOpen(false);
    setSearchQuery("");
    setIsCustomMode(false);
  };

  const handleApplyCustom = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (customInputText.trim()) {
      onChange(customInputText.trim());
    }
    setIsOpen(false);
    setIsCustomMode(false);
    setCustomInputText("");
    setSearchQuery("");
  };

  return (
    <div ref={containerRef} className={cn("relative w-full", className)}>
      {/* Hidden native select for full accessibility & test compatibility (e.g. fireEvent.change) */}
      <select
        role="combobox"
        aria-label="Municipal District Jurisdiction"
        value={isStandardKhan ? value : value ? "__custom__" : ""}
        onChange={(e) => {
          if (e.target.value === "__custom__") {
            setIsCustomMode(true);
            setIsOpen(true);
          } else {
            onChange(e.target.value);
            setIsCustomMode(false);
          }
        }}
        className="sr-only pointer-events-none opacity-0 h-0 w-0"
        tabIndex={-1}
      >
        <option value="">{placeholder}</option>
        {PHNOM_PENH_DISTRICTS.map((d) => (
          <option key={d} value={d}>
            {d}
          </option>
        ))}
        {isCustomValue && (
          <option value="__custom__">{value} (Custom / Other)</option>
        )}
        <option value="__custom__">+ Other / Custom District...</option>
      </select>

      {/* Visual Custom Dropdown Trigger */}
      <div
        onClick={() => {
          if (!disabled) {
            setIsOpen((prev) => !prev);
          }
        }}
        role="button"
        tabIndex={0}
        aria-expanded={isOpen}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            if (!disabled) setIsOpen((prev) => !prev);
          }
        }}
        className={cn(
          "flex h-9 w-full items-center justify-between gap-2 rounded-xl border bg-white px-3 text-xs font-semibold shadow-2xs transition-all cursor-pointer select-none",
          error
            ? "border-rose-400 ring-2 ring-rose-500/15 dark:border-rose-600"
            : isOpen
              ? "border-blue-500 ring-2 ring-blue-500/20 dark:border-blue-500"
              : "border-zinc-200 hover:border-zinc-300 dark:border-zinc-700/80 dark:hover:border-zinc-600",
          disabled
            ? "cursor-not-allowed bg-zinc-100 dark:bg-zinc-800 opacity-60"
            : "dark:bg-zinc-850 dark:text-zinc-100",
        )}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <MapPin
            className={cn(
              "h-3.5 w-3.5 shrink-0 transition-colors",
              value
                ? "text-blue-600 dark:text-blue-400"
                : "text-zinc-400 dark:text-zinc-500",
            )}
          />

          {value ? (
            <div className="flex items-center gap-1.5 min-w-0 truncate">
              <span className="truncate text-zinc-900 dark:text-zinc-100 font-bold">
                {value}
              </span>
              <span
                className={cn(
                  "shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-semibold",
                  isStandardKhan
                    ? "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
                    : "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
                )}
              >
                {isStandardKhan ? "Phnom Penh Khan" : "Custom District"}
              </span>
            </div>
          ) : (
            <span className="truncate text-zinc-400 dark:text-zinc-500 font-normal">
              {placeholder}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {value && !disabled && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange("");
                setIsCustomMode(false);
              }}
              className="rounded p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-700 dark:hover:text-zinc-200 transition-colors"
              title="Clear selection"
            >
              <X className="h-3 w-3" />
            </button>
          )}
          <ChevronDown
            className={cn(
              "h-3.5 w-3.5 text-zinc-400 transition-transform duration-200",
              isOpen && "rotate-180 text-blue-600 dark:text-blue-400",
            )}
          />
        </div>
      </div>

      {/* Floating Dropdown Popover */}
      {isOpen && (
        <div className="absolute left-0 right-0 top-full mt-1.5 z-50 rounded-2xl border border-zinc-200/90 bg-white p-2 shadow-xl animate-in fade-in-50 zoom-in-95 duration-150 dark:border-zinc-700/80 dark:bg-zinc-900">
          {isCustomMode ? (
            /* Custom district entry view */
            <form onSubmit={handleApplyCustom} className="space-y-2 p-1">
              <div className="flex items-center justify-between text-[11px] font-bold text-zinc-700 dark:text-zinc-300">
                <span className="flex items-center gap-1">
                  <Edit3 className="h-3 w-3 text-blue-500" />
                  Custom District or Khan
                </span>
                <button
                  type="button"
                  onClick={() => setIsCustomMode(false)}
                  className="text-[10px] text-blue-600 hover:underline dark:text-blue-400 cursor-pointer"
                >
                  Back to List
                </button>
              </div>
              <input
                ref={customInputRef}
                type="text"
                value={customInputText}
                onChange={(e) => setCustomInputText(e.target.value)}
                placeholder="Enter custom district name..."
                className="h-8 w-full rounded-xl border border-blue-500 bg-white px-2.5 text-xs font-semibold text-zinc-900 outline-none focus:border-blue-600 dark:border-blue-600 dark:bg-zinc-800 dark:text-zinc-100"
              />
              <div className="flex items-center justify-end gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => setIsCustomMode(false)}
                  className="rounded-lg px-2.5 py-1 text-[11px] font-semibold text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!customInputText.trim()}
                  className="rounded-lg bg-blue-600 px-3 py-1 text-[11px] font-semibold text-white shadow-2xs hover:bg-blue-700 disabled:opacity-50"
                >
                  Set District
                </button>
              </div>
            </form>
          ) : (
            /* Search & Khans list view */
            <div className="space-y-1.5">
              {/* Header */}
              <div className="flex items-center justify-between px-1.5 pt-1">
                <span className="text-[9px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                  Phnom Penh Khans ({filteredDistricts.length}/14)
                </span>
                {value && (
                  <span className="text-[9px] font-medium text-emerald-600 dark:text-emerald-400">
                    Selected: {value}
                  </span>
                )}
              </div>

              {/* District Items */}
              <div className="max-h-52 overflow-y-auto space-y-0.5 pr-0.5 scrollbar-thin">
                {filteredDistricts.map((khan) => {
                  const isSelected = value === khan;
                  return (
                    <button
                      key={khan}
                      type="button"
                      onClick={() => handleSelectKhan(khan)}
                      className={cn(
                        "flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition-all text-left cursor-pointer",
                        isSelected
                          ? "bg-blue-50 font-bold text-blue-700 dark:bg-blue-950/50 dark:text-blue-300"
                          : "font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-100",
                      )}
                    >
                      <span className="truncate">{khan}</span>
                      {isSelected && (
                        <Check className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                      )}
                    </button>
                  );
                })}

                {filteredDistricts.length === 0 && (
                  <div className="p-3 text-center text-xs text-zinc-400">
                    No Khan matches &ldquo;{searchQuery}&rdquo;
                  </div>
                )}
              </div>

              {/* Custom District Action Option */}
              <div className="border-t border-zinc-100 pt-1 dark:border-zinc-800">
                {searchQuery.trim() &&
                !filteredDistricts.some(
                  (d) => d.toLowerCase() === searchQuery.trim().toLowerCase(),
                ) ? (
                  <button
                    type="button"
                    onClick={() => {
                      onChange(searchQuery.trim());
                      setIsOpen(false);
                      setSearchQuery("");
                    }}
                    className="flex w-full items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/40 transition-colors cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">
                      Use &ldquo;{searchQuery.trim()}&rdquo; as Custom District
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setIsCustomMode(true);
                      setCustomInputText(isCustomValue ? value : "");
                    }}
                    className="flex w-full items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5 shrink-0 text-blue-500" />
                    <span>+ Other / Custom District...</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
