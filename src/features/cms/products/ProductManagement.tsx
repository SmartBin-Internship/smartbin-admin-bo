"use client";

import Link from "next/link";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Plus, X } from "lucide-react";

import ProductFilters from "./components/ProductFilters";
import ProductStats from "./components/ProductStats";
import ProductTable from "./components/ProductTable";
import ProductPreview from "./ProductPreview";
import DeleteConfirmDialog from "../shared/DeleteConfirmDialog";

import { productCapacities } from "./data/mockProducts";
import {
  CmsConflictError,
  checkProductPresence,
  deleteProductApi,
  listProductsApi,
  setProductStatusApi,
} from "@/services/cms.service";
import { PRODUCT_REQUIRED_FIELDS_ERROR, isProductComplete } from "./validation";
import {
  restoreContentSnapshots,
  updateContentProductReferences,
} from "../content/data/contentStore";

import type { CmsContent } from "../content/types/content.type";
import type {
  CmsProduct,
  ProductCapacity,
  ProductStatus,
} from "./types/product.types";

export default function ProductManagement() {
  const [products, setProducts] = useState<CmsProduct[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);
  const [preview, setPreview] = useState<CmsProduct | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  /**
   * Synchronous in-flight flags for the two confirm dialogs.
   *
   * `setIsDeleting(true)` only schedules a render, so two clicks landing in
   * the same React batch both get past a state-only check — the very thing
   * that check was meant to stop. A ref is written before the first `await`,
   * which is the only thing the second call can see in time.
   */
  const isDeletingRef = useRef(false);
  const isChangingStatusRef = useRef(false);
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

  const [capacity, setCapacity] = useState<ProductCapacity | "all">("all");

  const [status, setStatus] = useState<ProductStatus | "all">("all");

  const loadProducts = () => {
    return listProductsApi()
      .then((items) => {
        setProducts(items);
        setError(null);
      })
      .catch((err: unknown) => {
        setError(
          err instanceof Error ? err.message : "Failed to load products.",
        );
      })
      .finally(() => setIsHydrated(true));
  };

  useEffect(() => {
    void loadProducts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredProducts = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return products.filter((product) => {
      const matchesSearch =
        product.name.toLowerCase().includes(normalizedSearch) ||
        product.tagline.toLowerCase().includes(normalizedSearch) ||
        product.capacity.toLowerCase().includes(normalizedSearch);

      const matchesCapacity =
        capacity === "all" || product.capacity === capacity;

      const matchesStatus = status === "all" || product.status === status;

      return matchesSearch && matchesCapacity && matchesStatus;
    });
  }, [products, search, capacity, status]);

  const handleDelete = (id: string) => setDeleteId(id);

  const confirmDelete = async () => {
    // Guards against a double-click firing this twice: without it, a second
    // confirm can race the first — both snapshot the same content, and the
    // second's DELETE lands on a row the first already removed. The ref, not
    // `isDeleting`, is what actually closes that window (see its declaration).
    if (!deleteId || isDeletingRef.current) return;
    const productId = deleteId;

    // The version this row was loaded at travels with the DELETE, so the
    // backend refuses it if another admin has saved the product since —
    // without it, confirming from a stale list destroys their newer edit.
    const target = products.find((product) => product.id === productId);
    if (!target) {
      setError("That product is no longer in the list. Reload and try again.");
      setDeleteId(null);
      return;
    }

    isDeletingRef.current = true;
    setIsDeleting(true);

    // Set the moment the DELETE goes out, so the catch below can tell a
    // failure that happened before the request (nothing was deleted, restore
    // freely) from one that happened after it was sent (the row may already
    // be gone, so check before restoring anything).
    let deleteAttempted = false;
    let contentSnapshots: CmsContent[] = [];

    try {
      // Strip this product from every Home "New Arrival" (or other
      // `products`-typed) selection before deleting it — otherwise that
      // field is left holding a dead id, which looks "set" and so blocks
      // the newest-published-products fallback the public page relies on
      // when nothing was explicitly picked.
      //
      // The rollback set comes back from the strip itself rather than from a
      // snapshot taken beforehand: the two would be separate reads, so a
      // reference another admin added in between would be stripped here but
      // absent from the snapshot, and a failed delete below would then leave
      // it stripped for good while the product is still there.
      const contentUpdate = await updateContentProductReferences(productId);
      contentSnapshots = contentUpdate.stripped;
      if (!contentUpdate.ok) {
        throw new Error(
          "We could not update the content featuring this product. Please try again.",
        );
      }

      deleteAttempted = true;
      await deleteProductApi(productId, target.version);
    } catch (err: unknown) {
      // A DELETE the backend committed but whose response was lost fails here
      // exactly like one it refused. Restoring the snapshot on that path puts
      // the id of an already-deleted product back into Home's featured
      // selection — a live reference to nothing — so read the product back
      // and compensate only for one that is demonstrably still there.
      //
      // A `CmsConflictError` needs no read: a 409 is an answer, so the row is
      // still there and was not touched.
      const presence =
        !deleteAttempted || err instanceof CmsConflictError
          ? "present"
          : await checkProductPresence(productId);

      if (presence === "deleted") {
        // The delete landed after all. The stripped references are the
        // correct state; it is the list on screen that is out of date.
        setDeleteId(null);
        isDeletingRef.current = false;
        setIsDeleting(false);
        await loadProducts();
        setError(
          "The product was deleted, but the server never confirmed it. The list has been refreshed.",
        );
        return;
      }

      if (presence === "present") {
        await restoreContentSnapshots(contentSnapshots, productId, "product");
      }

      // A conflict means this row is stale, so retrying the dialog would fail
      // the same way forever. Close it and resync first, leaving the admin
      // looking at the edit that outranked their delete — the reload clears
      // `error`, so the message below has to be set after it.
      if (err instanceof CmsConflictError) {
        setDeleteId(null);
        await loadProducts();
      }
      const message =
        err instanceof Error ? err.message : "The product was not deleted.";
      setError(
        presence === "unknown"
          ? `${message} We could not reach the server to check whether the product was deleted, so any content featuring it was left without it. Reload the page before trying again.`
          : message,
      );
      isDeletingRef.current = false;
      setIsDeleting(false);
      return;
    }

    setError(null);
    setDeleteId(null);
    isDeletingRef.current = false;
    setIsDeleting(false);
    await loadProducts();
  };

  const confirmStatusChange = async () => {
    // Without this, a double-clicked confirm sends the same PATCH twice with
    // the same `version`: the first flips the status and bumps the version,
    // so the second comes back 409 and the admin is told their own change
    // conflicted with someone else's.
    if (!pendingStatus || isChangingStatusRef.current) return;
    const requested = pendingStatus;

    if (
      requested.status === "published" &&
      !isProductComplete(requested.product)
    ) {
      setError(PRODUCT_REQUIRED_FIELDS_ERROR);
      setPendingStatus(null);
      return;
    }

    isChangingStatusRef.current = true;

    try {
      await setProductStatusApi(
        requested.product.id,
        requested.status,
        requested.product.version,
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "We could not change the product status.",
      );
      setPendingStatus(null);
      return;
    } finally {
      isChangingStatusRef.current = false;
    }

    setError(null);
    setPendingStatus(null);
    await loadProducts();
  };

  const clearFilters = () => {
    setSearch("");
    setCapacity("all");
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
          capacity={capacity}
          status={status}
          capacities={productCapacities}
          onSearchChange={setSearch}
          onCapacityChange={setCapacity}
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

          {(search || capacity !== "all" || status !== "all") && (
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
          isConfirming={isDeleting}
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
