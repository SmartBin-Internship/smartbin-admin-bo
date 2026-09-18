import Image from "next/image";
import Link from "next/link";
import { Download, Eye, Pencil, Trash2, Upload } from "lucide-react";

import type { CmsProduct, ProductStatus } from "../types/product.types";
import { resolveMediaReference } from "../../media/data/mediaStore";
import { formatCmsUpdatedAt } from "@/services/cms.service";

interface ProductTableProps {
  products: CmsProduct[];
  onDelete: (id: string) => void;
  onPreview: (product: CmsProduct) => void;
  onStatusChange: (product: CmsProduct, status: ProductStatus) => void;
}

const statusStyles: Record<ProductStatus, string> = {
  published: "bg-green-100 text-green-700",
  draft: "bg-gray-100 text-gray-700",
  unpublished: "bg-amber-100 text-amber-800",
};

export default function ProductTable({
  products,
  onDelete,
  onPreview,
  onStatusChange,
}: ProductTableProps) {
  if (products.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-gray-200 bg-white p-10 text-center dark:border-zinc-800 dark:bg-zinc-950">
        <h3 className="font-semibold text-gray-900 dark:text-zinc-100">
          No products found
        </h3>

        <p className="mt-2 text-sm text-gray-500 dark:text-zinc-400">
          Create a SmartBin product or adjust your search and filters.
        </p>
        <Link
          href="/cms/products/create"
          className="mt-5 inline-flex rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
        >
          Add Product
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-3 md:hidden">
        {products.map((product) => {
          const mainImage = product.images[0]
            ? resolveMediaReference(product.images[0])
            : null;

          return (
            <article
              key={product.id}
              className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-950"
            >
              <div className="flex gap-3">
                <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-gray-100 dark:bg-zinc-800">
                  {mainImage ? (
                    <Image
                      src={mainImage}
                      alt={product.name}
                      fill
                      unoptimized
                      sizes="64px"
                      className="object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-[10px] text-gray-400 dark:text-zinc-500">
                      No image
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="truncate font-semibold text-gray-900 dark:text-zinc-100">
                      {product.name}
                    </h3>
                    <span
                      className={`shrink-0 rounded-full px-2 py-1 text-[11px] font-medium ${statusStyles[product.status]}`}
                    >
                      {product.status.charAt(0).toUpperCase() +
                        product.status.slice(1)}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs text-gray-500 dark:text-zinc-400">
                    {product.capacity}
                  </p>
                </div>
              </div>

              <p className="mt-4 line-clamp-2 text-sm text-gray-600 dark:text-zinc-400">
                {product.tagline || product.description}
              </p>

              <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3 text-xs text-gray-500 dark:border-zinc-800 dark:text-zinc-500">
                <span>Updated {formatCmsUpdatedAt(product.updatedAt)}</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onPreview(product)}
                    className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
                    aria-label={`Preview product: ${product.name}`}
                  >
                    <Eye className="h-4 w-4" />
                  </button>
                  <Link
                    href={`/cms/products/${product.id}/edit`}
                    className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-blue-600 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-blue-400"
                    aria-label={`Edit product: ${product.name}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </Link>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onStatusChange(
                      product,
                      product.status === "published"
                        ? "unpublished"
                        : "published",
                    )
                  }
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-emerald-700 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-emerald-400"
                  aria-label={
                    product.status === "published"
                      ? `Unpublish product: ${product.name}`
                      : `Publish product: ${product.name}`
                  }
                >
                  {product.status === "published" ? (
                    <Download className="h-4 w-4" />
                  ) : (
                    <Upload className="h-4 w-4" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(product.id)}
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-rose-600 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-rose-400"
                  aria-label={`Delete product: ${product.name}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <div className="hidden overflow-x-auto rounded-xl border border-gray-200 bg-white dark:border-zinc-800 dark:bg-zinc-950 md:block">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-gray-200 bg-gray-50 dark:border-zinc-800 dark:bg-zinc-900/70">
            <tr>
              <th className="px-4 py-3 text-gray-600 dark:text-zinc-300">
                Product
              </th>
              <th className="px-4 py-3 text-gray-600 dark:text-zinc-300">
                Capacity
              </th>
              <th className="px-4 py-3 text-gray-600 dark:text-zinc-300">
                Status
              </th>
              <th className="px-4 py-3 text-gray-600 dark:text-zinc-300">
                Last Updated
              </th>
              <th className="w-[1%] whitespace-nowrap px-4 py-3 text-right text-gray-600 dark:text-zinc-300">
                Action
              </th>
            </tr>
          </thead>

          <tbody>
            {products.map((product) => {
              const mainImage = product.images[0]
                ? resolveMediaReference(product.images[0])
                : null;

              return (
                <tr
                  key={product.id}
                  className="border-b border-gray-200 last:border-0 dark:border-zinc-800"
                >
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-3">
                      <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-gray-100 dark:bg-zinc-800">
                        {mainImage ? (
                          <Image
                            src={mainImage}
                            alt={product.name}
                            fill
                            unoptimized
                            sizes="56px"
                            className="object-cover"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-xs text-gray-400 dark:text-zinc-500">
                            No image
                          </div>
                        )}
                      </div>

                      <div>
                        <p className="font-medium text-gray-900 dark:text-zinc-100">
                          {product.name}
                        </p>
                        <p className="mt-1 max-w-xs truncate text-xs text-gray-500 dark:text-zinc-400">
                          {product.tagline || product.description}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="px-4 py-4 text-gray-700 dark:text-zinc-300">
                    {product.capacity}
                  </td>

                  <td className="px-4 py-4">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${statusStyles[product.status]}`}
                    >
                      {product.status.charAt(0).toUpperCase() +
                        product.status.slice(1)}
                    </span>
                  </td>

                  <td className="px-4 py-4 text-gray-500 dark:text-zinc-400">
                    {formatCmsUpdatedAt(product.updatedAt)}
                  </td>

                  <td className="w-[1%] whitespace-nowrap px-6 py-4">
                    <div className="flex justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => onPreview(product)}
                        className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
                        aria-label={`Preview product: ${product.name}`}
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <Link
                        href={`/cms/products/${product.id}/edit`}
                        className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-blue-600 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-blue-400"
                        aria-label={`Edit product: ${product.name}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </Link>
                      <button
                        type="button"
                        onClick={() =>
                          onStatusChange(
                            product,
                            product.status === "published"
                              ? "unpublished"
                              : "published",
                          )
                        }
                        className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-emerald-700 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-emerald-400"
                        aria-label={
                          product.status === "published"
                            ? `Unpublish product: ${product.name}`
                            : `Publish product: ${product.name}`
                        }
                      >
                        {product.status === "published" ? (
                          <Download className="h-4 w-4" />
                        ) : (
                          <Upload className="h-4 w-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(product.id)}
                        className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-rose-600 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-rose-400"
                        aria-label={`Delete product: ${product.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
