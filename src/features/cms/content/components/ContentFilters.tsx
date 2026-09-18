"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, Search } from "lucide-react";
import type { ContentStatus, PublishPage } from "../types/content.type";

interface FilterOption {
  value: string;
  label: string;
}

interface ContentFilterSelectProps {
  id: string;
  label: string;
  value: string;
  options: FilterOption[];
  onChange: (value: string) => void;
}

function ContentFilterSelect({
  id,
  label,
  value,
  options,
  onChange,
}: ContentFilterSelectProps) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(
    Math.max(
      0,
      options.findIndex((option) => option.value === value),
    ),
  );
  const typeaheadBufferRef = useRef("");
  const typeaheadTimeoutRef = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();
  const selectedOption =
    options.find((option) => option.value === value) ?? options[0];
  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [open]);

  const selectOption = (option: FilterOption) => {
    onChange(option.value);
    setActiveIndex(options.indexOf(option));
    setOpen(false);
  };

  useEffect(
    () => () => {
      if (typeaheadTimeoutRef.current !== null) {
        window.clearTimeout(typeaheadTimeoutRef.current);
      }
    },
    [],
  );

  const clearTypeaheadBuffer = () => {
    typeaheadBufferRef.current = "";
    if (typeaheadTimeoutRef.current !== null) {
      window.clearTimeout(typeaheadTimeoutRef.current);
      typeaheadTimeoutRef.current = null;
    }
  };

  const scheduleTypeaheadReset = () => {
    if (typeaheadTimeoutRef.current !== null) {
      window.clearTimeout(typeaheadTimeoutRef.current);
    }

    typeaheadTimeoutRef.current = window.setTimeout(() => {
      typeaheadBufferRef.current = "";
      typeaheadTimeoutRef.current = null;
    }, 700);
  };

  const handlePrintableKey = (
    event: React.KeyboardEvent<HTMLButtonElement>,
  ) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return false;
    if (event.key.length !== 1) return false;
    if (!/\S/.test(event.key)) return false;

    event.preventDefault();
    const buffer = `${typeaheadBufferRef.current}${event.key}`.toLowerCase();
    typeaheadBufferRef.current = buffer;
    scheduleTypeaheadReset();

    const startIndex = open ? activeIndex + 1 : selectedIndex + 1;
    const searchOrder = [
      ...options.slice(startIndex),
      ...options.slice(0, startIndex),
    ];
    const match = searchOrder.find((option) =>
      option.label.toLowerCase().startsWith(buffer),
    );

    if (match) {
      setActiveIndex(options.indexOf(match));
      if (!open) setOpen(true);
      return true;
    }

    if (buffer.length > 1) {
      const singleCharMatch = options.find((option) =>
        option.label.toLowerCase().startsWith(event.key.toLowerCase()),
      );
      if (singleCharMatch) {
        typeaheadBufferRef.current = event.key.toLowerCase();
        setActiveIndex(options.indexOf(singleCharMatch));
        if (!open) setOpen(true);
        return true;
      }
    }

    return true;
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "Tab" && open) {
      clearTypeaheadBuffer();
      setOpen(false);
      return;
    }

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      clearTypeaheadBuffer();
      const navigationIndex = open ? activeIndex : selectedIndex;
      setOpen(true);
      setActiveIndex(
        event.key === "ArrowDown"
          ? Math.min(navigationIndex + 1, options.length - 1)
          : Math.max(navigationIndex - 1, 0),
      );
      return;
    }

    if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      clearTypeaheadBuffer();
      setOpen(true);
      setActiveIndex(event.key === "Home" ? 0 : options.length - 1);
      return;
    }

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      clearTypeaheadBuffer();
      if (open) {
        selectOption(options[activeIndex]);
      } else {
        setActiveIndex(selectedIndex);
        setOpen(true);
      }
      return;
    }

    if (event.key === "Escape" && open) {
      event.preventDefault();
      clearTypeaheadBuffer();
      setOpen(false);
      return;
    }

    if (handlePrintableKey(event)) return;
  };

  return (
    <div
      ref={containerRef}
      className="relative"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setOpen(false);
        }
      }}
    >
      <span id={`${id}-label`} className="sr-only">
        {label}
      </span>
      <button
        id={id}
        type="button"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-activedescendant={
          open ? `${listboxId}-option-${activeIndex}` : undefined
        }
        onClick={() => {
          setActiveIndex(
            Math.max(
              0,
              options.findIndex((option) => option.value === value),
            ),
          );
          setOpen((isOpen) => !isOpen);
        }}
        onKeyDown={handleKeyDown}
        className="flex w-full items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-left text-sm text-slate-900 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/15"
      >
        <span>{selectedOption.label}</span>
        <ChevronDown
          aria-hidden="true"
          className={`h-4 w-4 shrink-0 text-slate-500 transition-transform dark:text-slate-400 ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div
          id={listboxId}
          role="listbox"
          aria-label={label}
          className="absolute left-0 right-0 top-[calc(100%+0.5rem)] z-30 max-h-60 overflow-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl shadow-slate-950/10 dark:border-slate-700 dark:bg-slate-900 dark:shadow-black/40"
        >
          {options.map((option, index) => {
            const selected = option.value === value;
            const active = index === activeIndex;

            return (
              <button
                key={option.value}
                id={`${listboxId}-option-${index}`}
                type="button"
                role="option"
                tabIndex={-1}
                aria-selected={selected}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => selectOption(option)}
                className={`flex w-full items-center rounded-lg px-3 py-2 text-left text-sm outline-none transition ${
                  active
                    ? "bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-50"
                    : "text-slate-700 dark:text-slate-300"
                } ${
                  selected
                    ? "font-semibold text-cyan-700 dark:text-cyan-300"
                    : "font-normal"
                } focus-visible:ring-2 focus-visible:ring-cyan-500/40`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface ContentFiltersProps {
  search: string;
  page: PublishPage | "all";
  status: ContentStatus | "all";
  onSearchChange: (value: string) => void;
  onPageChange: (value: PublishPage | "all") => void;
  onStatusChange: (value: ContentStatus | "all") => void;
}

export default function ContentFilters({
  search,
  page,
  status,
  onSearchChange,
  onPageChange,
  onStatusChange,
}: ContentFiltersProps) {
  return (
    <div className="grid gap-3 rounded-[1.5rem] border border-slate-200 bg-white/90 p-4 shadow-sm sm:grid-cols-2 md:grid-cols-[minmax(0,1fr)_200px_180px] dark:border-slate-800 dark:bg-slate-900/70">
      <div className="relative sm:col-span-2 md:col-span-1">
        <label htmlFor="content-search" className="sr-only">
          Search content
        </label>
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500"
        />
        <input
          id="content-search"
          type="search"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search by title or section"
          className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/15"
        />
      </div>
      <ContentFilterSelect
        id="content-page-filter"
        label="Filter by page"
        value={page}
        onChange={(value) => onPageChange(value as PublishPage | "all")}
        options={[
          { value: "all", label: "All Pages" },
          { value: "home", label: "Home" },
          { value: "about", label: "About" },
          { value: "contact", label: "Contact" },
          { value: "products", label: "Products" },
        ]}
      />
      <ContentFilterSelect
        id="content-status-filter"
        label="Filter by status"
        value={status}
        onChange={(value) => onStatusChange(value as ContentStatus | "all")}
        options={[
          { value: "all", label: "All Statuses" },
          { value: "published", label: "Published" },
          { value: "draft", label: "Draft" },
          { value: "unpublished", label: "Unpublished" },
        ]}
      />
    </div>
  );
}
