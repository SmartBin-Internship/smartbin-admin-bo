"use client";

/* eslint-disable @typescript-eslint/no-explicit-any -- The owner API currently exposes smartBinCount as a backward-compatible field outside its declared response type. */

import React, {
  useState,
  useMemo,
  useRef,
  useEffect,
  useCallback,
} from "react";
import {
  Search,
  ChevronDown,
  Sparkles,
  Check,
  Building2,
  Inbox,
  X,
} from "lucide-react";
import { OwnerRecord } from "@/services/owner.service";

interface OwnerSelectComboboxProps {
  owners: OwnerRecord[];
  selectedOwnerId: string;
  onSelect: (ownerId: string) => void;
  onBlur?: () => void;
  hasError?: boolean;
  disabled?: boolean;
  placeholder?: string;
}

// Deterministic avatar gradient
function getAvatarGradient(name: string): string {
  const gradients = [
    "from-blue-600 to-indigo-600 text-white",
    "from-emerald-600 to-teal-600 text-white",
    "from-violet-600 to-purple-600 text-white",
    "from-amber-500 to-orange-600 text-white",
    "from-rose-500 to-pink-600 text-white",
    "from-cyan-600 to-blue-600 text-white",
  ];
  let hash = 0;
  for (let i = 0; i < (name || "").length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % gradients.length;
  return gradients[index];
}

export default function OwnerSelectCombobox({
  owners,
  selectedOwnerId,
  onSelect,
  onBlur,
  hasError = false,
  disabled = false,
  placeholder = "Search and select owner organization...",
}: OwnerSelectComboboxProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const selectedOwner = useMemo(
    () => owners.find((o) => o.id === selectedOwnerId),
    [owners, selectedOwnerId],
  );

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        if (isOpen) {
          setIsOpen(false);
          setSearch("");
          onBlur?.();
        }
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen, onBlur]);

  // Filter owners by search query
  const { recommendedOwners, otherOwners, flatList } = useMemo(() => {
    const q = search.trim().toLowerCase();

    const matched = owners.filter((owner) => {
      if (!q) return true;
      const nameMatch = owner.name?.toLowerCase().includes(q);
      const emailMatch = owner.email?.toLowerCase().includes(q);
      const phoneMatch = owner.phone?.toLowerCase().includes(q);
      const locMatch = owner.location?.toLowerCase().includes(q);
      return Boolean(nameMatch || emailMatch || phoneMatch || locMatch);
    });

    const recommended: OwnerRecord[] = [];
    const other: OwnerRecord[] = [];

    matched.forEach((owner) => {
      const binCount =
        owner.assignedBinsCount ?? (owner as any).smartBinCount ?? 0;
      if (binCount === 0) {
        recommended.push(owner);
      } else {
        other.push(owner);
      }
    });

    return {
      recommendedOwners: recommended,
      otherOwners: other,
      flatList: [...recommended, ...other],
    };
  }, [owners, search]);

  const handleSelectOwner = useCallback(
    (ownerId: string) => {
      onSelect(ownerId);
      setIsOpen(false);
      setSearch("");
    },
    [onSelect],
  );

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onSelect("");
    setSearch("");
    setIsOpen(true);
    inputRef.current?.focus();
  };

  const handleInputFocus = () => {
    if (!disabled) {
      setIsOpen(true);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen) {
      if (e.key === "ArrowDown" || e.key === "Enter") {
        e.preventDefault();
        setIsOpen(true);
      }
      return;
    }

    if (e.key === "Escape") {
      e.preventDefault();
      setIsOpen(false);
      setSearch("");
      inputRef.current?.blur();
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        prev < flatList.length - 1 ? prev + 1 : 0,
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        prev > 0 ? prev - 1 : flatList.length - 1,
      );
    } else if (
      e.key === "Enter" &&
      highlightedIndex >= 0 &&
      flatList[highlightedIndex]
    ) {
      e.preventDefault();
      handleSelectOwner(flatList[highlightedIndex].id);
    }
  };

  // Scroll active item into view
  useEffect(() => {
    if (highlightedIndex >= 0 && listRef.current) {
      const activeEl = listRef.current.querySelector(
        `[data-index="${highlightedIndex}"]`,
      );
      if (activeEl) {
        activeEl.scrollIntoView({ block: "nearest" });
      }
    }
  }, [highlightedIndex]);

  const selectedBinCount = selectedOwner
    ? (selectedOwner.assignedBinsCount ??
      (selectedOwner as any).smartBinCount ??
      0)
    : 0;

  return (
    <div
      ref={containerRef}
      className="relative w-full"
      onKeyDown={handleKeyDown}
    >
      {/* Direct Unified Search & Select Input */}
      <div
        className={`group relative flex w-full items-center rounded-xl border transition-all duration-150 ${
          disabled
            ? "cursor-not-allowed bg-zinc-100 opacity-60 dark:bg-zinc-800/50"
            : "bg-white dark:bg-zinc-900"
        } ${
          hasError
            ? "border-rose-500 ring-2 ring-rose-500/20 dark:border-rose-500"
            : isOpen
              ? "border-blue-600 ring-2 ring-blue-600/20 dark:border-blue-400 dark:ring-blue-400/20"
              : "border-zinc-200 hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700"
        }`}
      >
        {/* Left Icon or Avatar */}
        <div className="flex items-center pl-3 pr-1 shrink-0 pointer-events-none">
          {selectedOwner && !isOpen ? (
            <div
              className={`flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br text-[10px] font-bold shadow-2xs ${getAvatarGradient(
                selectedOwner.name,
              )}`}
            >
              {selectedOwner.name.charAt(0).toUpperCase()}
            </div>
          ) : (
            <Search className="h-4 w-4 text-zinc-400 dark:text-zinc-500" />
          )}
        </div>

        {/* Input Field */}
        <input
          ref={inputRef}
          type="text"
          disabled={disabled}
          value={isOpen ? search : selectedOwner ? selectedOwner.name : ""}
          onChange={(e) => {
            setSearch(e.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          onFocus={handleInputFocus}
          placeholder={
            selectedOwner && !isOpen ? selectedOwner.name : placeholder
          }
          className="flex-1 min-w-0 bg-transparent py-2.5 px-2 text-xs font-medium text-zinc-900 placeholder:text-zinc-400 outline-none dark:text-zinc-100 dark:placeholder:text-zinc-500"
        />

        {/* Selected Info Pill when closed */}
        {selectedOwner && !isOpen && (
          <div className="hidden sm:flex items-center gap-1.5 pr-2 shrink-0 pointer-events-none">
            {selectedBinCount === 0 ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/60">
                <Sparkles className="h-2.5 w-2.5 text-emerald-600 dark:text-emerald-400" />
                0 Bins (New)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-md bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                {selectedBinCount} {selectedBinCount === 1 ? "bin" : "bins"}
              </span>
            )}
            {selectedOwner.location && (
              <span className="text-[10px] text-zinc-400 dark:text-zinc-500 truncate max-w-[90px]">
                · {selectedOwner.location}
              </span>
            )}
          </div>
        )}

        {/* Action Buttons (Clear / Toggle Chevron) */}
        <div className="flex items-center gap-1 pr-2.5 shrink-0">
          {(selectedOwner || search) && !disabled && (
            <button
              type="button"
              onClick={handleClear}
              className="rounded-full p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 transition-colors"
              title="Clear selection"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            onClick={() => {
              if (!disabled) {
                if (isOpen) {
                  setIsOpen(false);
                  setSearch("");
                } else {
                  setIsOpen(true);
                  inputRef.current?.focus();
                }
              }
            }}
            className="rounded-md p-1 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
          >
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-200 ${
                isOpen ? "rotate-180 text-blue-600 dark:text-blue-400" : ""
              }`}
            />
          </button>
        </div>
      </div>

      {/* Dropdown Menu directly underneath */}
      {isOpen && (
        <div
          ref={listRef}
          className="absolute left-0 right-0 z-50 mt-1 max-h-72 w-full overflow-y-auto rounded-2xl border border-zinc-200/90 bg-white/98 backdrop-blur-md p-1.5 shadow-2xl ring-1 ring-black/5 dark:border-zinc-800 dark:bg-zinc-950/98 dark:ring-white/10 animate-in fade-in zoom-in-95 duration-150"
        >
          {/* RECOMMENDED SECTION (0 Bins) */}
          {recommendedOwners.length > 0 && (
            <div className="mb-1.5">
              <div className="flex items-center justify-between px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="h-3 w-3 text-emerald-500" />
                  <span>⭐ Recommended (0 Bins Assigned)</span>
                </div>
                <span className="rounded-full bg-emerald-100 px-1.5 py-0.2 text-[9px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                  {recommendedOwners.length}
                </span>
              </div>

              <div className="space-y-0.5 mt-0.5">
                {recommendedOwners.map((owner) => {
                  const isSelected = owner.id === selectedOwnerId;
                  const flatIndex = flatList.findIndex(
                    (o) => o.id === owner.id,
                  );
                  const isHighlighted = highlightedIndex === flatIndex;

                  return (
                    <button
                      key={owner.id}
                      data-index={flatIndex}
                      type="button"
                      onClick={() => handleSelectOwner(owner.id)}
                      className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left transition-all ${
                        isSelected
                          ? "bg-blue-50 text-blue-900 dark:bg-blue-950/60 dark:text-blue-100 font-semibold"
                          : isHighlighted
                            ? "bg-emerald-50/80 dark:bg-emerald-950/40 text-zinc-900 dark:text-zinc-100"
                            : "hover:bg-emerald-50/50 dark:hover:bg-emerald-950/20 text-zinc-800 dark:text-zinc-200"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <div
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br text-xs font-bold shadow-2xs ${getAvatarGradient(
                            owner.name,
                          )}`}
                        >
                          {owner.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate text-xs font-bold text-zinc-900 dark:text-zinc-100">
                              {owner.name}
                            </p>
                            <span className="shrink-0 rounded bg-emerald-100 px-1.5 py-0.2 text-[9px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/60">
                              0 Bins
                            </span>
                          </div>
                          <p className="truncate text-[11px] text-zinc-400 dark:text-zinc-500 mt-0.5">
                            {owner.email}
                            {owner.location && ` · ${owner.location}`}
                          </p>
                        </div>
                      </div>
                      {isSelected && (
                        <Check className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400 ml-2" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* OTHER OWNERS SECTION */}
          {otherOwners.length > 0 && (
            <div>
              {recommendedOwners.length > 0 && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 border-t border-zinc-100 dark:border-zinc-800/60 mt-1 pt-1.5">
                  <Building2 className="h-3 w-3" />
                  <span>Other Owners</span>
                  <span className="ml-auto text-[10px] font-normal">
                    {otherOwners.length}
                  </span>
                </div>
              )}

              <div className="space-y-0.5 mt-0.5">
                {otherOwners.map((owner) => {
                  const isSelected = owner.id === selectedOwnerId;
                  const binCount =
                    owner.assignedBinsCount ??
                    (owner as any).smartBinCount ??
                    0;
                  const flatIndex = flatList.findIndex(
                    (o) => o.id === owner.id,
                  );
                  const isHighlighted = highlightedIndex === flatIndex;

                  return (
                    <button
                      key={owner.id}
                      data-index={flatIndex}
                      type="button"
                      onClick={() => handleSelectOwner(owner.id)}
                      className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left transition-all ${
                        isSelected
                          ? "bg-blue-50 text-blue-900 dark:bg-blue-950/60 dark:text-blue-100 font-semibold"
                          : isHighlighted
                            ? "bg-zinc-100 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                            : "hover:bg-zinc-50 dark:hover:bg-zinc-900/60 text-zinc-800 dark:text-zinc-200"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-xs font-bold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 border border-zinc-200/80 dark:border-zinc-700/60">
                          {owner.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate text-xs font-medium text-zinc-900 dark:text-zinc-100">
                              {owner.name}
                            </p>
                            <span className="shrink-0 rounded bg-zinc-100 px-1.5 py-0.2 text-[9px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                              {binCount} {binCount === 1 ? "bin" : "bins"}
                            </span>
                          </div>
                          <p className="truncate text-[11px] text-zinc-400 dark:text-zinc-500 mt-0.5">
                            {owner.email}
                            {owner.location && ` · ${owner.location}`}
                          </p>
                        </div>
                      </div>
                      {isSelected && (
                        <Check className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400 ml-2" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Empty Search State */}
          {flatList.length === 0 && (
            <div className="py-6 px-3 text-center">
              <Inbox className="mx-auto h-6 w-6 text-zinc-300 dark:text-zinc-600" />
              <p className="mt-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                No owners match &quot;{search}&quot;
              </p>
              <p className="text-[11px] text-zinc-400 dark:text-zinc-500 mt-0.5">
                Try searching by different name, email, or location
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
