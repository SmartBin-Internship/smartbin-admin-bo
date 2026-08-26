"use client";

import Link from "next/link";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Plus, X } from "lucide-react";

import ProductFilters from "./components/ProductFilters";
import ProductStats from "./components/ProductStats";
import ProductTable from "./components/ProductTable";
import ProductPreview from "./ProductPreview";
import DeleteConfirmDialog from "../shared/DeleteConfirmDialog";

import { mockProducts, productCategories } from "./data/mockProducts";
import {
  getProductItems,
  MEDIA_REFERENCE_REMOVED_EVENT,
  updateProductItems,
} from "./data/productStore";
import {
  getMediaItems,
  MEDIA_STORAGE_KEY,
  removeProductMediaUsage,
  saveMediaItems,
} from "../media/data/mediaStore";
import { PRODUCT_REQUIRED_FIELDS_ERROR, isProductComplete } from "./validation";

import type {
  CmsProduct,
  ProductCategory,
  ProductStatus,
} from "./types/product.types";

export default function ProductManagement() {
  const [products, setProducts] = useState<CmsProduct[]>(mockProducts);
  const [isHydrated, setIsHydrated] = useState(false);
  const [preview, setPreview] = useState<CmsProduct | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [pendingStatus, setPendingStatus] = useState<{
    product: CmsProduct;
    status: ProductStatus;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const previewDialogRef = useRef<HTMLDivElement>(null);
  const previewCloseButtonRef = useRef<HTMLButtonElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);
  const previewTitleId = useId();

  const [search, setSearch] = useState("");

  const [category, setCategory] = useState<ProductCategory | "all">("all");

  const [status, setStatus] = useState<ProductStatus | "all">("all");

  useEffect(() => {
    const hydrate = window.setTimeout(() => {
      setProducts(getProductItems());
      setIsHydrated(true);
    }, 0);

    return () => window.clearTimeout(hydrate);
  }, []);

  useEffect(() => {
    const refreshProducts = () => setProducts(getProductItems());
    const handleStorageChange = (event: StorageEvent) => {
      if (
        event.key === "smartbin-cms-products" ||
        event.key === MEDIA_STORAGE_KEY
      ) {
        refreshProducts();
      }
    };

    window.addEventListener("storage", handleStorageChange);
    window.addEventListener(MEDIA_REFERENCE_REMOVED_EVENT, refreshProducts);

    return () => {
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener(
        MEDIA_REFERENCE_REMOVED_EVENT,
        refreshProducts,
      );
    };
  }, []);

  const filteredProducts = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return products.filter((product) => {
      const matchesSearch =
        product.name.toLowerCase().includes(normalizedSearch) ||
        product.tagline.toLowerCase().includes(normalizedSearch) ||
        product.category.toLowerCase().includes(normalizedSearch);

      const matchesCategory =
        category === "all" || product.category === category;

      const matchesStatus = status === "all" || product.status === status;

      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [products, search, category, status]);

  /*
   * MOCK DELETE ONLY.
   *
   * Later this becomes an API request.
   */
  const handleDelete = (id: string) => setDeleteId(id);

  const confirmDelete = async () => {
    if (!deleteId) return;

    const mediaSnapshot = getMediaItems();

    if (!(await removeProductMediaUsage(deleteId))) {
      setError(
        "We could not update the Media Library. The product was not deleted.",
      );
      return;
    }

    const committedProducts = await updateProductItems((latestProducts) =>
      latestProducts.filter((product) => product.id !== deleteId),
    );
    if (!committedProducts) {
      saveMediaItems(mediaSnapshot);
      setError(
        "We could not save that change because browser storage is unavailable.",
      );
      return;
    }
    setError(null);
    setProducts(committedProducts);
    setDeleteId(null);
  };

  const confirmStatusChange = async () => {
    if (!pendingStatus) return;
    const requestedStatus = pendingStatus;
    let validationError: string | null = null;
    const committedProducts = await updateProductItems((latestProducts) => {
      const latestProduct = latestProducts.find(
        (product) => product.id === requestedStatus.product.id,
      );

      if (!latestProduct) {
        validationError =
          "This product could not be found. It may have been deleted in another tab.";
        return latestProducts;
      }

      if (
        requestedStatus.status === "published" &&
        !isProductComplete(latestProduct)
      ) {
        validationError = PRODUCT_REQUIRED_FIELDS_ERROR;
        return latestProducts;
      }

      return latestProducts.map((product) =>
        product.id === latestProduct.id
          ? {
              ...latestProduct,
              status: requestedStatus.status,
              updatedAt: new Date().toISOString().slice(0, 10),
            }
          : product,
      );
    });

    if (validationError) {
      setError(validationError);
      setPendingStatus(null);
      return;
    }

    if (!committedProducts) {
      setError(
        "We could not save that change because browser storage is unavailable.",
      );
      return;
    }

    setError(null);
    setProducts(committedProducts);
    setPendingStatus(null);
  };

  const clearFilters = () => {
    setSearch("");
    setCategory("all");
    setStatus("all");
  };

  useEffect(() => {
    if (!preview) return;

    previouslyFocusedRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    previewCloseButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setPreview(null);
        return;
      }

      if (event.key !== "Tab") return;

      const focusableElements =
        previewDialogRef.current?.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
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
  }, [preview]);

  if (!isHydrated) {
    return (
      <div className="relative min-h-[calc(100vh-2rem)] overflow-hidden rounded-[2rem] border border-slate-200 bg-white/80 p-5 shadow-[0_20px_80px_-40px_rgba(15,23,42,0.35)] backdrop-blur-sm transition-colors dark:border-slate-800 dark:bg-slate-950/80 dark:shadow-[0_25px_80px_-35px_rgba(0,0,0,0.75)] md:p-6">
        <div className="relative space-y-6">
          <div className="h-24 rounded-3xl border border-slate-200 bg-slate-100/80 dark:border-slate-800 dark:bg-slate-900/70" />
          <div className="h-20 rounded-2xl border border-slate-200 bg-slate-100/80 dark:border-slate-800 dark:bg-slate-900/70" />
          <div className="h-72 rounded-3xl border border-slate-200 bg-slate-100/80 dark:border-slate-800 dark:bg-slate-900/70" />
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-[calc(100vh-2rem)] overflow-hidden rounded-[2rem] border border-slate-200 bg-white/80 p-5 shadow-[0_20px_80px_-40px_rgba(15,23,42,0.35)] backdrop-blur-sm transition-colors dark:border-slate-800 dark:bg-slate-950/80 dark:shadow-[0_25px_80px_-35px_rgba(0,0,0,0.75)] md:p-6">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(16,185,129,0.12),transparent_28%),radial-gradient(circle_at_bottom_right,rgba(59,130,246,0.10),transparent_26%)] dark:bg-[radial-gradient(circle_at_top_left,rgba(15,23,42,0.92),transparent_34%),radial-gradient(circle_at_bottom_right,rgba(30,41,59,0.8),transparent_30%)]" />

      <div className="relative space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Product Management
            </h1>

            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Manage SmartBin products displayed on the public website.
            </p>
          </div>

          <Link
            href="/cms/products/create"
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-blue-600/20 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-zinc-950"
          >
            <Plus className="h-4 w-4" /> Add Product
          </Link>
        </div>

        {/* Statistics */}
        <ProductStats products={products} />

        {/* Filters */}
        <ProductFilters
          search={search}
          category={category}
          status={status}
          categories={productCategories}
          onSearchChange={setSearch}
          onCategoryChange={setCategory}
          onStatusChange={setStatus}
        />

        {/* Results info */}
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-300">
            {error}
          </div>
        )}
        <div className="flex items-center justify-between text-sm text-gray-500">
          <p className="text-slate-600 dark:text-slate-300">
            Showing {filteredProducts.length} of {products.length} products
          </p>

          {(search || category !== "all" || status !== "all") && (
            <button
              type="button"
              onClick={clearFilters}
              className="font-medium text-emerald-700 transition hover:text-emerald-800 dark:text-emerald-400 dark:hover:text-emerald-300"
            >
              Clear filters
            </button>
          )}
        </div>

        {/* Table */}
        <ProductTable
          products={filteredProducts}
          onDelete={handleDelete}
          onPreview={setPreview}
          onStatusChange={(product, status) =>
            setPendingStatus({ product, status })
          }
        />
        <DeleteConfirmDialog
          open={deleteId !== null}
          title="Delete this product?"
          description="Are you sure you want to delete this product? This action cannot be undone."
          onCancel={() => setDeleteId(null)}
          onConfirm={() => void confirmDelete()}
        />
        <DeleteConfirmDialog
          open={pendingStatus !== null}
          title={
            pendingStatus?.status === "published"
              ? "Publish this product?"
              : "Unpublish this product?"
          }
          description={
            pendingStatus?.status === "published"
              ? "This product will become visible on the public website."
              : "This product will no longer be visible on the public website."
          }
          confirmLabel={
            pendingStatus?.status === "published" ? "Publish" : "Unpublish"
          }
          onCancel={() => setPendingStatus(null)}
          onConfirm={confirmStatusChange}
        />
        {preview && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/40 p-4 backdrop-blur-sm dark:bg-black/70"
            onClick={() => setPreview(null)}
            role="presentation"
          >
            <div
              ref={previewDialogRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby={previewTitleId}
              className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-gray-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-950"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="mb-4 flex items-center justify-between">
                <h2
                  id={previewTitleId}
                  className="text-lg font-semibold text-gray-900 dark:text-zinc-50"
                >
                  Product Preview
                </h2>
                <button
                  type="button"
                  ref={previewCloseButtonRef}
                  onClick={() => setPreview(null)}
                  aria-label="Close product preview"
                  className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <ProductPreview product={preview} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
