"use client";

import Image from "next/image";
import { Copy, Eye, RefreshCw, Trash2 } from "lucide-react";
import type { MediaItem } from "../types/media.types";

interface MediaCardProps {
  media: MediaItem;
  onPreview: (media: MediaItem) => void;
  onCopyUrl: (media: MediaItem) => void;
  onReplace: (media: MediaItem) => void;
  onDelete: (media: MediaItem) => void;
  disableDestructiveActions?: boolean;
}

function formatBytes(bytes: number) {
  if (bytes === 0) return "Included asset";
  if (bytes < 1024 * 1024) return `${Math.ceil(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function MediaCard({
  media,
  onPreview,
  onCopyUrl,
  onReplace,
  onDelete,
  disableDestructiveActions = false,
}: MediaCardProps) {
  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <button
        type="button"
        onClick={() => onPreview(media)}
        className="group relative block aspect-[16/10] w-full bg-slate-100 text-left dark:bg-slate-950"
        aria-label={`Preview ${media.name}`}
      >
        <Image
          src={media.url}
          alt={media.name}
          fill
          unoptimized
          className="object-cover transition duration-300 group-hover:scale-105"
        />
        <span className="absolute inset-0 flex items-center justify-center bg-slate-950/0 text-white opacity-0 transition group-hover:bg-slate-950/35 group-hover:opacity-100">
          <Eye className="h-6 w-6" />
        </span>
      </button>

      <div className="space-y-3 p-4">
        <div className="min-w-0">
          <h2
            className="truncate text-sm font-semibold text-slate-900 dark:text-white"
            title={media.name}
          >
            {media.name}
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {formatBytes(media.size)} / Uploaded {media.uploadedAt}
          </p>
        </div>

        <p
          className="truncate text-xs text-slate-600 dark:text-slate-400"
          title={media.usedBy.map((item) => item.label).join(", ")}
        >
          {media.usedBy.length === 0
            ? "Not used yet"
            : `Used in ${media.usedBy.length} item${media.usedBy.length === 1 ? "" : "s"}: ${media.usedBy
                .slice(0, 2)
                .map((item) => item.label)
                .join(", ")}${media.usedBy.length > 2 ? "..." : ""}`}
        </p>

        <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <button
            type="button"
            onClick={() => onCopyUrl(media)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-700 hover:text-cyan-900 dark:text-cyan-400"
          >
            <Copy className="h-3.5 w-3.5" /> Copy URL
          </button>
          <button
            type="button"
            onClick={() => onReplace(media)}
            disabled={disableDestructiveActions}
            title={
              disableDestructiveActions
                ? "Product data could not be loaded, so it's unsafe to replace this image right now."
                : undefined
            }
            className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-700 hover:text-cyan-900 disabled:cursor-not-allowed disabled:text-slate-400 disabled:hover:text-slate-400 dark:text-cyan-400 dark:disabled:text-slate-600 dark:disabled:hover:text-slate-600"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Replace
          </button>
          <button
            type="button"
            onClick={() => onDelete(media)}
            disabled={disableDestructiveActions}
            title={
              disableDestructiveActions
                ? "Product data could not be loaded, so it's unsafe to delete this image right now."
                : undefined
            }
            className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 disabled:cursor-not-allowed disabled:text-slate-400 disabled:hover:text-slate-400 dark:text-rose-400 dark:disabled:text-slate-600 dark:disabled:hover:text-slate-600"
          >
            <Trash2 className="h-3.5 w-3.5" /> Delete
          </button>
        </div>
      </div>
    </article>
  );
}
