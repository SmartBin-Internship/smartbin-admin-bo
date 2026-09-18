"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Package, Trash2 } from "lucide-react";
import { listProductsApi } from "@/services/cms.service";
import type { CmsProduct } from "../../products/types/product.types";

/**
 * Editor for a "products" field: an ordered list of product ids (stored via
 * `serializeGallery`/`parseGallery`, same as image galleries). The picker
 * modal always returns the full chosen set, so `onOpenPicker` replaces the
 * selection rather than appending to it.
 */
export default function ProductsField({
  label,
  help,
  refs,
  onOpenPicker,
  onChange,
}: {
  label: string;
  help?: string;
  refs: string[];
  onOpenPicker: () => void;
  onChange: (updater: (refs: string[]) => string[]) => void;
}) {
  const [catalog, setCatalog] = useState<Record<string, CmsProduct>>({});

  useEffect(() => {
    let cancelled = false;
    listProductsApi()
      .then((items) => {
        if (cancelled) return;
        setCatalog(Object.fromEntries(items.map((item) => [item.id, item])));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const move = (index: number, delta: number) =>
    onChange((list) => {
      const target = index + delta;
      if (target < 0 || target >= list.length) return list;
      const next = [...list];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  return (
    <div>
      <span className="mb-2 flex flex-wrap items-center gap-2 text-sm font-medium text-slate-900 dark:text-slate-100">
        {label}
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
          {refs.length} {refs.length === 1 ? "product" : "products"}
        </span>
      </span>

      {refs.length > 0 && (
        <div className="mb-3 space-y-2">
          {refs.map((id, index) => {
            const product = catalog[id];
            return (
              <div
                key={`${id}-${index}`}
                className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-950"
              >
                <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-900">
                  {product?.images[0] ? (
                    <Image
                      src={product.images[0]}
                      alt={product.name}
                      fill
                      unoptimized
                      className="object-contain p-1"
                    />
                  ) : (
                    <Package className="h-5 w-5 text-slate-400" />
                  )}
                </div>
                <p className="min-w-0 flex-1 truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                  {product?.name ?? "Product no longer available"}
                </p>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    aria-label={`Move ${product?.name ?? "product"} earlier`}
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                    className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-40 dark:text-slate-400 dark:hover:bg-slate-800"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${product?.name ?? "product"} later`}
                    disabled={index === refs.length - 1}
                    onClick={() => move(index, 1)}
                    className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-40 dark:text-slate-400 dark:hover:bg-slate-800"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${product?.name ?? "product"}`}
                    onClick={() =>
                      onChange((list) => list.filter((_, i) => i !== index))
                    }
                    className="rounded-md p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-950/30"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <button
        type="button"
        onClick={onOpenPicker}
        className="inline-flex items-center gap-2 rounded-lg border border-dashed border-slate-300 px-4 py-2.5 text-sm font-medium text-cyan-700 transition hover:border-cyan-400 hover:bg-cyan-50 dark:border-slate-700 dark:text-cyan-300 dark:hover:border-cyan-500 dark:hover:bg-cyan-950/25"
      >
        {refs.length > 0 ? "Change products" : "Choose products"}
      </button>

      {help && (
        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
          {help}
        </p>
      )}
    </div>
  );
}
