"use client";

import React, { useRef } from "react";
import { Search, X } from "lucide-react";

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  size?: "sm" | "md" | "lg";
  shortcutHint?: string;
  autoFocus?: boolean;
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  inputRef?: React.Ref<HTMLInputElement>;
  ariaLabel?: string;
}

export default function SearchBar({
  value,
  onChange,
  placeholder = "Search...",
  className = "",
  size = "md",
  shortcutHint,
  autoFocus = false,
  onKeyDown,
  inputRef,
  ariaLabel = "Search input",
}: SearchBarProps) {
  const internalRef = useRef<HTMLInputElement>(null);
  const refToUse =
    (inputRef as React.RefObject<HTMLInputElement>) || internalRef;

  const handleClear = () => {
    onChange("");
    if (refToUse && "current" in refToUse && refToUse.current) {
      refToUse.current.focus();
    }
  };

  const handleKeyDownInternal = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape" && value) {
      e.preventDefault();
      onChange("");
    }
    if (onKeyDown) {
      onKeyDown(e);
    }
  };

  // Size styling variants
  const sizeStyles = {
    sm: "h-9 text-xs pl-8 pr-8 rounded-lg",
    md: "h-10 text-xs sm:text-sm pl-9 pr-9 rounded-xl",
    lg: "h-12 text-sm pl-11 pr-11 rounded-2xl",
  };

  const iconSizes = {
    sm: "h-3.5 w-3.5 left-2.5",
    md: "h-4 w-4 left-3",
    lg: "h-5 w-5 left-3.5",
  };

  const clearIconSizes = {
    sm: "h-3.5 w-3.5 right-2.5",
    md: "h-4 w-4 right-2.5",
    lg: "h-5 w-5 right-3.5",
  };

  return (
    <div className={`relative flex items-center group w-full ${className}`}>
      {/* Search Icon */}
      <Search
        className={`pointer-events-none absolute top-1/2 -translate-y-1/2 transition-all duration-300 ${iconSizes[size]} text-zinc-400 group-hover:scale-110 group-hover:-rotate-6 group-hover:text-zinc-900 group-focus-within:scale-110 group-focus-within:text-blue-600 dark:text-zinc-500 dark:group-hover:text-white dark:group-focus-within:text-blue-400`}
      />

      {/* Classic Input Field */}
      <input
        ref={refToUse}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDownInternal}
        placeholder={placeholder}
        autoFocus={autoFocus}
        aria-label={ariaLabel}
        className={`w-full border font-medium outline-none transition-all duration-300 ease-out shadow-xs bg-zinc-50 border-zinc-200 text-zinc-900 placeholder:text-zinc-400 hover:bg-white hover:border-zinc-400 hover:-translate-y-0.5 hover:shadow-md focus:bg-white focus:border-zinc-900 focus:-translate-y-0.5 focus:shadow-lg focus:ring-2 focus:ring-zinc-900/10 dark:bg-zinc-900 dark:border-zinc-700/80 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:hover:bg-zinc-900 dark:hover:border-zinc-500 dark:hover:shadow-zinc-950/60 dark:focus:bg-zinc-900 dark:focus:border-white dark:focus:ring-2 dark:focus:ring-white/20 ${sizeStyles[size]}`}
      />

      {/* Clear 'X' Button or Keyboard Shortcut Hint */}
      <div
        className={`absolute top-1/2 -translate-y-1/2 flex items-center gap-1.5 ${clearIconSizes[size]}`}
      >
        {value ? (
          <button
            type="button"
            onClick={handleClear}
            className="rounded-full p-0.5 text-zinc-400 hover:text-zinc-900 hover:scale-110 hover:bg-zinc-200 dark:text-zinc-500 dark:hover:text-white dark:hover:bg-zinc-700 transition-all duration-200"
            title="Clear search (Esc)"
            aria-label="Clear search text"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : shortcutHint ? (
          <kbd className="hidden sm:inline-flex items-center gap-0.5 rounded border px-1.5 py-0.5 text-[10px] font-semibold transition-all duration-300 border-zinc-200 bg-zinc-100 text-zinc-500 group-hover:scale-105 group-hover:border-zinc-400 group-hover:bg-zinc-200 group-hover:text-zinc-800 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400 dark:group-hover:border-zinc-500 dark:group-hover:bg-zinc-700 dark:group-hover:text-zinc-200">
            {shortcutHint}
          </kbd>
        ) : null}
      </div>
    </div>
  );
}
