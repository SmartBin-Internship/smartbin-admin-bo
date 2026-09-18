"use client";

import Image from "next/image";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Search, X } from "lucide-react";
import { hydrateMediaCache } from "../data/mediaStore";
import type { MediaItem } from "../types/media.types";

export interface MediaPickerProps {
  open: boolean;
  selectedId?: string;
  /** Allow choosing several images in one go. */
  multiple?: boolean;
  onClose: () => void;
  onSelect: (media: MediaItem) => void;
  /** Called instead of onSelect when `multiple` is set. */
  onSelectMany?: (media: MediaItem[]) => void;
}

export default function MediaPicker({
  open,
  selectedId,
  multiple = false,
  onClose,
  onSelect,
  onSelectMany,
}: MediaPickerProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const titleId = useId();
  const [search, setSearch] = useState("");
  const [selectedOverride, setSelectedOverride] = useState<MediaItem | null>(
    null,
  );
  const [selectedMany, setSelectedMany] = useState<MediaItem[]>([]);
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setIsLoading(true);
      setLoadError(null);
      hydrateMediaCache()
        .then((items) => {
          if (!cancelled) setMedia(items);
        })
        .catch((error: unknown) => {
          if (!cancelled) {
            setLoadError(
              error instanceof Error
                ? error.message
                : "Could not load the media library.",
            );
          }
        })
        .finally(() => {
          if (!cancelled) setIsLoading(false);
        });
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open]);

  const selected =
    selectedOverride ?? media.find((item) => item.id === selectedId) ?? null;

  const isChosen = (item: MediaItem) =>
    multiple
      ? selectedMany.some((entry) => entry.id === item.id)
      : selected?.id === item.id;

  const toggleItem = (item: MediaItem) => {
    if (!multiple) {
      setSelectedOverride(item);
      return;
    }
    setSelectedMany((current) =>
      current.some((entry) => entry.id === item.id)
        ? current.filter((entry) => entry.id !== item.id)
        : [...current, item],
    );
  };

  const confirmSelection = () => {
    if (multiple) {
      if (selectedMany.length === 0) return;
      resetPickerState();
      (onSelectMany ?? ((items) => items.forEach(onSelect)))(selectedMany);
      return;
    }
    if (!selected) return;
    resetPickerState();
    onSelect(selected);
  };

  const resetPickerState = () => {
    setSelectedOverride(null);
    setSelectedMany([]);
    setSearch("");
  };

  const handleClose = () => {
    resetPickerState();
    onClose();
  };

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;

    previouslyFocusedRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        resetPickerState();
        onCloseRef.current();
        return;
      }

      if (event.key !== "Tab") return;

      const focusableElements =
        dialogRef.current?.querySelectorAll<HTMLElement>(
          'button:not(:disabled):not([hidden]):not([aria-hidden="true"]), input:not(:disabled):not([hidden]):not([aria-hidden="true"]), [href]:not([hidden]):not([aria-hidden="true"]), select:not(:disabled):not([hidden]):not([aria-hidden="true"]), textarea:not(:disabled):not([hidden]):not([aria-hidden="true"]), [tabindex]:not([tabindex="-1"]):not([hidden]):not([aria-hidden="true"])',
        );
      if (!focusableElements?.length) return;

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];
      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault();
        lastElement.focus();
      } else if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previouslyFocusedRef.current?.focus();
      previouslyFocusedRef.current = null;
    };
  }, [open]);

  const filteredMedia = useMemo(() => {
    const query = search.trim().toLowerCase();
    return media.filter((item) => item.name.toLowerCase().includes(query));
  }, [media, search]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      role="presentation"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-950"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h2
              id={titleId}
              className="text-lg font-semibold text-slate-900 dark:text-white"
            >
              {multiple ? "Select images" : "Select image"}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {multiple
                ? "Click each image you want to add from the shared Media Library."
                : "Choose an image from the shared Media Library."}
            </p>
          </div>
          <button
            type="button"
            ref={closeButtonRef}
            onClick={handleClose}
            aria-label="Close media picker"
            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/40 dark:text-slate-400 dark:hover:bg-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid min-h-0 flex-1 gap-5 overflow-y-auto p-5 lg:grid-cols-[1fr_16rem]">
          <div className="space-y-4">
            <label className="relative block">
              <span className="sr-only">Search media library</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search images"
                className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </label>
            {isLoading ? (
              <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-slate-700">
                Loading media library…
              </p>
            ) : loadError ? (
              <p className="rounded-xl border border-dashed border-rose-300 p-8 text-center text-sm text-rose-600 dark:border-rose-800 dark:text-rose-300">
                {loadError}
              </p>
            ) : filteredMedia.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-slate-700">
                No images found. Upload some on the Media Library page first.
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {filteredMedia.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleItem(item)}
                    className={`group relative overflow-hidden rounded-xl border text-left ${isChosen(item) ? "border-cyan-500 ring-2 ring-cyan-500/20" : "border-slate-200 dark:border-slate-800"}`}
                  >
                    <div className="relative aspect-[4/3] bg-slate-100 dark:bg-slate-900">
                      <Image
                        src={item.url}
                        alt={item.name}
                        fill
                        unoptimized
                        className="object-cover"
                      />
                    </div>
                    <div className="truncate px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                      {item.name}
                    </div>
                    {isChosen(item) && (
                      <span className="absolute right-2 top-2 rounded-full bg-cyan-600 p-1 text-white">
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          <aside className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900/70">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {multiple ? "Selected images" : "Selected image"}
            </p>
            {multiple ? (
              selectedMany.length > 0 ? (
                <>
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    {selectedMany.map((item) => (
                      <div
                        key={item.id}
                        className="relative aspect-square overflow-hidden rounded-lg bg-slate-200 dark:bg-slate-950"
                      >
                        <Image
                          src={item.url}
                          alt={item.name}
                          fill
                          unoptimized
                          className="object-cover"
                        />
                      </div>
                    ))}
                  </div>
                  <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
                    {selectedMany.length} image
                    {selectedMany.length === 1 ? "" : "s"} selected
                  </p>
                </>
              ) : (
                <div className="flex min-h-40 items-center justify-center text-center text-sm text-slate-500 dark:text-slate-400">
                  Click images to add them.
                </div>
              )
            ) : selected ? (
              <>
                <div className="relative mt-3 aspect-square overflow-hidden rounded-xl bg-slate-200 dark:bg-slate-950">
                  <Image
                    src={selected.url}
                    alt={selected.name}
                    fill
                    unoptimized
                    className="object-contain"
                  />
                </div>
                <p className="mt-3 truncate text-sm font-semibold text-slate-900 dark:text-white">
                  {selected.name}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Used in {selected.usedBy.length} item
                  {selected.usedBy.length === 1 ? "" : "s"}
                </p>
              </>
            ) : (
              <div className="flex min-h-40 items-center justify-center text-center text-sm text-slate-500 dark:text-slate-400">
                Select an image to preview it.
              </div>
            )}
          </aside>
        </div>

        <div className="flex justify-end gap-3 border-t border-slate-200 px-5 py-4 dark:border-slate-800">
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-900"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={multiple ? selectedMany.length === 0 : !selected}
            onClick={confirmSelection}
            className="rounded-lg bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-cyan-700 disabled:cursor-not-allowed disabled:bg-cyan-300"
          >
            {multiple
              ? `Add ${selectedMany.length || ""} image${selectedMany.length === 1 ? "" : "s"}`.trim()
              : "Select Image"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
