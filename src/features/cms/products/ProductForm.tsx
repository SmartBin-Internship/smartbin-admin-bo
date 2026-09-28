"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  ArrowLeft,
  ArrowRight,
  ImagePlus,
  Link2,
  Loader2,
  Plus,
  Star,
  Trash2,
  Upload,
} from "lucide-react";

import ProductPreview from "./ProductPreview";

import { productCapacities } from "./data/mockProducts";
import {
  CmsConflictError,
  createProductApi,
  getProductApi,
  updateProductApi,
} from "@/services/cms.service";
import {
  toMediaItem,
  uploadMediaApi,
  uploadMediaFromUrlApi,
  type UploadedMedia,
} from "@/services/media.service";
import { PRODUCT_REQUIRED_FIELDS_ERROR, isProductComplete } from "./validation";
import DeleteConfirmDialog from "../shared/DeleteConfirmDialog";
import MediaPicker from "../media/components/MediaPicker";
import { updateMediaItems } from "../media/data/mediaStore";
import type { MediaItem } from "../media/types/media.types";

import type {
  CmsProduct,
  ProductSpecification,
  ProductStatus,
} from "./types/product.types";

interface ProductFormProps {
  mode: "create" | "edit";

  productId?: string;
}

const emptyProduct: CmsProduct = {
  id: "",
  name: "",
  capacity: "50L",
  tagline: "",
  description: "",
  price: "",
  badge: "",
  releaseDate: "",
  images: [],
  benefits: [],
  features: [],
  specifications: [],
  applications: [],
  status: "draft",
  updatedAt: "",
  // A create carries no version; an edit replaces this with the loaded one.
  version: 0,
};

const MAX_IMAGES = 5;

// Must match the backend's MinIO upload limit (see MAX_FILE_SIZE_BYTES in
// smartbin-be's minio.service.ts) — same as the Media Library page.
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
const MAX_FILE_MB = (MAX_FILE_SIZE_BYTES / (1024 * 1024)).toFixed(0);

/** Shared control styling — matches the About / Home / Contact editors. */
const FIELD_CLASS =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/15";

const SECONDARY_BUTTON_CLASS =
  "inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-cyan-700 transition hover:bg-cyan-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-cyan-300 dark:hover:bg-cyan-950/25";

const STATUS_BADGE: Record<
  ProductStatus,
  { label: string; className: string }
> = {
  draft: {
    label: "Draft",
    className:
      "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  },
  published: {
    label: "Published",
    className:
      "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  },
  unpublished: {
    label: "Unpublished",
    className:
      "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  },
};

/** Drop blank rows the editor left behind before previewing or saving. */
function cleanList(items: string[]): string[] {
  return items.map((item) => item.trim()).filter(Boolean);
}

/** The fields a save would write, used to tell whether anything changed. */
function snapshotOf(product: CmsProduct): string {
  return JSON.stringify({
    name: product.name,
    capacity: product.capacity,
    tagline: product.tagline,
    description: product.description,
    price: product.price,
    badge: product.badge,
    releaseDate: product.releaseDate,
    images: product.images,
    features: cleanList(product.features),
    benefits: cleanList(product.benefits),
    applications: cleanList(product.applications),
    specifications: product.specifications
      .filter((spec) => spec.label.trim() || spec.value.trim())
      .map((spec) => [spec.label, spec.value]),
  });
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Put a freshly stored MinIO object into the browser-local media cache, so the
 * Media Library and `MediaPicker` show it straight away. Best effort — the
 * upload itself already landed.
 */
async function cacheUploadedMedia(uploaded: UploadedMedia): Promise<void> {
  const item = toMediaItem({
    ...uploaded,
    lastModified: new Date().toISOString(),
  });
  await updateMediaItems((cached) => [
    item,
    ...cached.filter((cachedItem) => cachedItem.id !== item.id),
  ]).catch(() => false);
}

export default function ProductForm({ mode, productId }: ProductFormProps) {
  const router = useRouter();

  const [form, setForm] = useState<CmsProduct>({ ...emptyProduct });
  /** What the form held when it was loaded (or last saved) — drives "unsaved changes". */
  const [baseline, setBaseline] = useState(() => snapshotOf(emptyProduct));

  const [error, setError] = useState<string | null>(null);
  const [isHydrated, setIsHydrated] = useState(mode === "create");
  const [isMissingProduct, setIsMissingProduct] = useState(false);
  const [conflicted, setConflicted] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  /** Synchronous in-flight flag — see `handleSave` for why the state isn't enough. */
  const isSavingRef = useRef(false);
  /**
   * A status change that takes a live product off the site, awaiting
   * confirmation — "Save draft" or "Unpublish" on a published product.
   */
  const [confirmOffline, setConfirmOffline] = useState<
    "draft" | "unpublished" | null
  >(null);

  const [isMediaPickerOpen, setIsMediaPickerOpen] = useState(false);
  /** Number of device / URL uploads still in flight. */
  const [pendingUploads, setPendingUploads] = useState(0);
  /**
   * Synchronous mirror of `pendingUploads`. Two events delivered before React
   * re-renders both read the same stale state, so slots are reserved here
   * before any request goes out — otherwise both could upload to MinIO and the
   * extra object would sit in the Media Library, unattached.
   */
  const reservedSlotsRef = useRef(0);
  /** A URL import is in flight; blocks a second submit from the same render. */
  const urlImportInFlightRef = useRef(false);
  const [isImportingUrl, setIsImportingUrl] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (mode === "create" || !productId) return;

    let cancelled = false;
    getProductApi(productId)
      .then((product) => {
        if (cancelled) return;
        setForm(product);
        setBaseline(snapshotOf(product));
        setIsMissingProduct(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setForm({ ...emptyProduct });
        setIsMissingProduct(true);
        setError(
          err instanceof Error
            ? err.message
            : "This product could not be found.",
        );
      })
      .finally(() => {
        if (!cancelled) setIsHydrated(true);
      });

    return () => {
      cancelled = true;
    };
  }, [mode, productId]);

  const isDirty = snapshotOf(form) !== baseline;

  // Warn before a tab close / reload would throw away unsaved edits.
  useEffect(() => {
    if (!isDirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  const update = <K extends keyof CmsProduct>(key: K, value: CmsProduct[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  /* --------------------------------------------------------------- images */

  const slotsLeft = MAX_IMAGES - form.images.length - pendingUploads;

  /** Slots free right now, counting uploads started earlier in this render. */
  const freeSlots = () =>
    MAX_IMAGES - form.images.length - reservedSlotsRef.current;

  const reserveSlots = (count: number) => {
    reservedSlotsRef.current += count;
    setPendingUploads((current) => current + count);
  };

  const releaseSlot = () => {
    reservedSlotsRef.current -= 1;
    setPendingUploads((current) => current - 1);
  };

  /** Append MinIO URLs, skipping duplicates and anything past the limit. */
  const appendImages = (urls: string[]) => {
    setForm((current) => {
      const next = [...current.images];
      for (const url of urls) {
        if (!next.includes(url) && next.length < MAX_IMAGES) next.push(url);
      }
      return { ...current, images: next };
    });
  };

  /**
   * Upload files from the admin's device. They go through the same
   * `POST /media` as the Media Library page, so each one lands in MinIO (and in
   * the Media Library) and the product stores its public MinIO URL.
   */
  const handleFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const problems: string[] = [];
    const accepted = files.filter((file) => {
      if (!file.type.startsWith("image/")) {
        problems.push(`${file.name} is not an image.`);
        return false;
      }
      if (file.size > MAX_FILE_SIZE_BYTES) {
        problems.push(`${file.name} is larger than ${MAX_FILE_MB} MB.`);
        return false;
      }
      return true;
    });

    const toUpload = accepted.slice(0, Math.max(freeSlots(), 0));
    if (accepted.length > toUpload.length) {
      problems.push(`A product can have at most ${MAX_IMAGES} images.`);
    }

    setImageError(problems.length ? problems.join(" ") : null);
    if (toUpload.length === 0) return;

    reserveSlots(toUpload.length);

    // Upload one at a time so the images keep the order they were picked in.
    for (const file of toUpload) {
      try {
        const uploaded = await uploadMediaApi(file);
        appendImages([uploaded.url]);
        await cacheUploadedMedia(uploaded);
      } catch (uploadError) {
        setImageError(
          uploadError instanceof Error && uploadError.message
            ? `${file.name}: ${uploadError.message}`
            : `Could not upload ${file.name}. Please try again.`,
        );
      } finally {
        releaseSlot();
      }
    }
  };

  /**
   * Import an image from a web address. The backend fetches it and stores a
   * copy in MinIO (`POST /media/from-url`), so the product never hot-links a
   * third-party site that could change or remove the file.
   */
  const handleAddFromUrl = async () => {
    const url = imageUrl.trim();
    if (!url || urlImportInFlightRef.current) return;

    if (!isHttpUrl(url)) {
      setImageError(
        "Enter a full image address starting with http:// or https://.",
      );
      return;
    }
    if (freeSlots() <= 0) {
      setImageError(`A product can have at most ${MAX_IMAGES} images.`);
      return;
    }

    urlImportInFlightRef.current = true;
    setIsImportingUrl(true);
    setImageError(null);
    reserveSlots(1);
    try {
      const uploaded = await uploadMediaFromUrlApi(url);
      appendImages([uploaded.url]);
      setImageUrl("");
      await cacheUploadedMedia(uploaded);
    } catch (uploadError) {
      setImageError(
        uploadError instanceof Error && uploadError.message
          ? uploadError.message
          : "Could not add the image from that address.",
      );
    } finally {
      releaseSlot();
      urlImportInFlightRef.current = false;
      setIsImportingUrl(false);
    }
  };

  const handleMediaSelectMany = (items: MediaItem[]) => {
    setIsMediaPickerOpen(false);
    const fresh = items
      .map((item) => item.url)
      .filter((url) => !form.images.includes(url));
    if (fresh.length < items.length) {
      setImageError("Images already attached to this product were skipped.");
    } else if (fresh.length > slotsLeft) {
      setImageError(
        `Only the first ${Math.max(slotsLeft, 0)} images were added — a product can have at most ${MAX_IMAGES}.`,
      );
    } else {
      setImageError(null);
    }
    appendImages(fresh.slice(0, Math.max(slotsLeft, 0)));
  };

  const removeImage = (index: number) =>
    update(
      "images",
      form.images.filter((_, imageIndex) => imageIndex !== index),
    );

  /** Move an image one slot left/right. Slot 0 is the main product image. */
  const moveImage = (index: number, to: number) => {
    if (to < 0 || to >= form.images.length) return;
    const images = [...form.images];
    const [moved] = images.splice(index, 1);
    images.splice(to, 0, moved);
    update("images", images);
  };

  const makeMainImage = (index: number) => {
    const images = [...form.images];
    const [selected] = images.splice(index, 1);
    images.unshift(selected);
    update("images", images);
  };

  /* ------------------------------------------------------- specifications */

  const addSpecification = () => {
    const specification: ProductSpecification = {
      id: crypto.randomUUID(),
      label: "",
      value: "",
    };
    update("specifications", [...form.specifications, specification]);
  };

  const updateSpecification = (
    id: string,
    field: "label" | "value",
    value: string,
  ) =>
    update(
      "specifications",
      form.specifications.map((specification) =>
        specification.id === id
          ? { ...specification, [field]: value }
          : specification,
      ),
    );

  const removeSpecification = (id: string) =>
    update(
      "specifications",
      form.specifications.filter((specification) => specification.id !== id),
    );

  /* ----------------------------------------------------------------- save */

  /** The product as it will be previewed and saved — blank rows dropped. */
  const previewProduct: CmsProduct = {
    ...form,
    features: cleanList(form.features),
    benefits: cleanList(form.benefits),
    applications: cleanList(form.applications),
    specifications: form.specifications.filter(
      (spec) => spec.label.trim() || spec.value.trim(),
    ),
  };

  const isNew = mode === "create";
  const isPublished = !isNew && form.status === "published";
  const isUploading = pendingUploads > 0;
  const saveBlocked = isSaving || isMissingProduct || conflicted || isUploading;

  const checklist = [
    { label: "Name", done: Boolean(form.name.trim()) },
    { label: "Tagline", done: Boolean(form.tagline.trim()) },
    { label: "Description", done: Boolean(form.description.trim()) },
    { label: "Price", done: Boolean(form.price.trim()) },
    { label: "An image", done: form.images.length > 0 },
  ];
  const readyToPublish = isProductComplete(previewProduct);

  /**
   * Persist the product through `/cms/products` with the given status —
   * "Save draft", "Save and publish" (also used to push edits to a product
   * that is already live) and "Unpublish" all come through here, and all of
   * them save the current edits along with the status.
   *
   * `isSavingRef` — not the `isSaving` state the button's `disabled` reads —
   * is what stops a double click. `setIsSaving(true)` only schedules a render,
   * so two clicks landing in the same React batch would both fall through to
   * `createProductApi` and create two products: the POST carries no
   * idempotency key, so the backend cannot recognise the second as a repeat.
   * A ref is written synchronously, which closes that window. It is cleared
   * again on failure so the admin can retry, but deliberately *not* on
   * success — the screen is navigating away, and re-enabling the button
   * before it does would reopen the same gap.
   */
  const handleSave = async (status: ProductStatus) => {
    if (isSavingRef.current) return;

    if (isMissingProduct) {
      setError("This product could not be found.");
      return;
    }

    if (conflicted) {
      setError(
        "Someone else changed this product while you were editing it. Reload the page to see their version, then reapply your changes.",
      );
      return;
    }

    if (!form.name.trim()) {
      setError("Give the product a name before saving.");
      return;
    }

    if (status === "published" && !readyToPublish) {
      setError(PRODUCT_REQUIRED_FIELDS_ERROR);
      return;
    }

    setError(null);
    isSavingRef.current = true;
    setIsSaving(true);

    const productToSave: CmsProduct = { ...previewProduct, status };

    try {
      if (isNew) {
        await createProductApi(productToSave);
      } else {
        await updateProductApi(form.id, productToSave);
      }
      // Clear the dirty state first so the unload guard doesn't fire.
      setBaseline(snapshotOf(productToSave));
      router.push("/cms/products");
    } catch (err: unknown) {
      if (err instanceof CmsConflictError) setConflicted(true);
      setError(
        err instanceof CmsConflictError
          ? "This product was changed by someone else since you opened it. Reload the page to see the latest version, then reapply your changes."
          : err instanceof Error
            ? err.message
            : "We could not save the product. Please try again.",
      );
      isSavingRef.current = false;
      setIsSaving(false);
    }
  };

  if (!isHydrated) {
    return (
      <div className="grid gap-6 xl:grid-cols-2">
        <div className="h-[36rem] rounded-[1.75rem] border border-slate-200 bg-slate-100/80 dark:border-slate-800 dark:bg-slate-900/70" />
        <div className="h-[36rem] rounded-[1.75rem] border border-slate-200 bg-slate-100/80 dark:border-slate-800 dark:bg-slate-900/70" />
      </div>
    );
  }

  const statusBadge = STATUS_BADGE[isNew ? "draft" : form.status];

  const footerMessage = isMissingProduct
    ? "This product could not be loaded, so it cannot be saved."
    : conflicted
      ? "Saving is blocked because someone else changed this product. Reload to continue."
      : isUploading
        ? "Waiting for images to finish uploading…"
        : isDirty
          ? isPublished
            ? "Unsaved changes — save and publish to update the live site."
            : "Unsaved changes"
          : isNew
            ? "Fill in the details, then save a draft or publish."
            : `No unsaved changes — currently ${statusBadge.label.toLowerCase()}.`;

  return (
    <div className="grid items-start gap-6 xl:grid-cols-2">
      <div className="rounded-[1.75rem] border border-slate-200 bg-white/90 shadow-sm transition-colors dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-black/20">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-t-[1.75rem] border-b border-slate-100 bg-linear-to-r from-cyan-50 via-white to-white px-6 py-4 dark:border-slate-800 dark:from-cyan-950/20 dark:via-slate-900/40 dark:to-slate-900/40">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {isNew ? "New product" : form.name.trim() || "Edit product"}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Fill in the sections below — the panel on the right previews the
              product page as you type.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {isDirty && (
              <span className="inline-flex items-center gap-1 rounded-full bg-cyan-100 px-2 py-0.5 text-[11px] font-semibold text-cyan-700 dark:bg-cyan-500/15 dark:text-cyan-300">
                <span className="h-1.5 w-1.5 rounded-full bg-current" />
                Unsaved
              </span>
            )}
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusBadge.className}`}
            >
              {isNew ? "New · Draft" : statusBadge.label}
            </span>
          </div>
        </div>

        <div className="space-y-6 p-6">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-300"
            >
              {error}
            </div>
          )}

          {/* ------------------------------------------------ Basics */}
          <FormSection
            step={1}
            title="Basics"
            description="What the product is called and how it is introduced."
          >
            <div>
              <FieldLabel htmlFor="product-name" required>
                Product Name
              </FieldLabel>
              <input
                id="product-name"
                type="text"
                value={form.name}
                maxLength={255}
                onChange={(event) => update("name", event.target.value)}
                placeholder="SmartBin Pro"
                className={FIELD_CLASS}
              />
            </div>

            <div>
              <span className="mb-2 block text-sm font-medium text-slate-900 dark:text-slate-100">
                Capacity
              </span>
              <div
                role="radiogroup"
                aria-label="Capacity"
                className="grid grid-cols-4 gap-2"
              >
                {productCapacities.map((capacity) => {
                  const selected = form.capacity === capacity;
                  return (
                    <button
                      key={capacity}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => update("capacity", capacity)}
                      className={`rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
                        selected
                          ? "border-cyan-500 bg-cyan-50 text-cyan-700 ring-2 ring-cyan-500/15 dark:border-cyan-400 dark:bg-cyan-950/30 dark:text-cyan-300"
                          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-900"
                      }`}
                    >
                      {capacity}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <FieldLabel
                htmlFor="product-tagline"
                required
                hint={`${form.tagline.length}/255`}
              >
                Tagline
              </FieldLabel>
              <input
                id="product-tagline"
                value={form.tagline}
                maxLength={255}
                onChange={(event) => update("tagline", event.target.value)}
                placeholder="A one-line pitch shown under the name"
                className={FIELD_CLASS}
              />
            </div>

            <div>
              <FieldLabel htmlFor="product-description" required>
                Description
              </FieldLabel>
              <textarea
                id="product-description"
                rows={5}
                value={form.description}
                onChange={(event) => update("description", event.target.value)}
                placeholder="Describe what the product does and who it is for…"
                className={FIELD_CLASS}
              />
            </div>
          </FormSection>

          {/* ------------------------------------------------ Pricing */}
          <FormSection
            step={2}
            title="Pricing & launch"
            description="Shown on the product card and detail page."
          >
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <FieldLabel htmlFor="product-price" required>
                  Price
                </FieldLabel>
                <input
                  id="product-price"
                  value={form.price}
                  maxLength={50}
                  onChange={(event) => update("price", event.target.value)}
                  placeholder="$4,200"
                  className={FIELD_CLASS}
                />
              </div>
              <div>
                <FieldLabel htmlFor="product-badge">Badge</FieldLabel>
                <input
                  id="product-badge"
                  value={form.badge}
                  maxLength={100}
                  onChange={(event) => update("badge", event.target.value)}
                  placeholder="Most Popular"
                  className={FIELD_CLASS}
                />
              </div>
              <div>
                <FieldLabel htmlFor="product-release-date">
                  Release Date
                </FieldLabel>
                <input
                  id="product-release-date"
                  type="date"
                  value={form.releaseDate}
                  onChange={(event) =>
                    update("releaseDate", event.target.value)
                  }
                  className={FIELD_CLASS}
                />
              </div>
            </div>
          </FormSection>

          {/* ------------------------------------------------ Images */}
          <FormSection
            step={3}
            title="Images"
            required
            description={`Up to ${MAX_IMAGES} images. The first one is the main product image — use the arrows to reorder.`}
            aside={
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {form.images.length}/{MAX_IMAGES}
              </span>
            }
          >
            {(form.images.length > 0 || isUploading) && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {form.images.map((image, index) => (
                  <div
                    key={image}
                    className={`group overflow-hidden rounded-xl border bg-slate-100 dark:bg-slate-900 ${
                      index === 0
                        ? "border-cyan-400 ring-2 ring-cyan-500/15 dark:border-cyan-500"
                        : "border-slate-200 dark:border-slate-800"
                    }`}
                  >
                    <div className="relative aspect-square">
                      <Image
                        src={image}
                        alt={`Product image ${index + 1}`}
                        fill
                        sizes="(max-width: 640px) 50vw, 33vw"
                        className="object-cover"
                        unoptimized
                      />
                      {index === 0 && (
                        <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-cyan-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                          <Star className="h-3 w-3" aria-hidden="true" />
                          Main
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => removeImage(index)}
                        aria-label={`Remove image ${index + 1}`}
                        className="absolute right-2 top-2 rounded-full bg-black/60 p-1 text-white opacity-90 transition hover:bg-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1 border-t border-slate-200 bg-white px-2 py-1.5 dark:border-slate-800 dark:bg-slate-950">
                      <IconButton
                        label={`Move image ${index + 1} left`}
                        disabled={index === 0}
                        onClick={() => moveImage(index, index - 1)}
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                      </IconButton>
                      <IconButton
                        label={`Move image ${index + 1} right`}
                        disabled={index === form.images.length - 1}
                        onClick={() => moveImage(index, index + 1)}
                      >
                        <ArrowRight className="h-3.5 w-3.5" />
                      </IconButton>
                      {index !== 0 && (
                        <button
                          type="button"
                          onClick={() => makeMainImage(index)}
                          className="ml-auto text-[11px] font-semibold text-cyan-700 hover:underline dark:text-cyan-300"
                        >
                          Set main
                        </button>
                      )}
                    </div>
                  </div>
                ))}

                {Array.from({ length: pendingUploads }, (_, index) => (
                  <div
                    key={`uploading-${index}`}
                    className="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-cyan-300 bg-cyan-50/60 text-xs text-cyan-700 dark:border-cyan-800 dark:bg-cyan-950/20 dark:text-cyan-300"
                  >
                    <Loader2
                      className="h-5 w-5 animate-spin"
                      aria-hidden="true"
                    />
                    Uploading…
                  </div>
                ))}
              </div>
            )}

            {slotsLeft > 0 && (
              <div className="space-y-3">
                <div
                  onDragOver={(event) => {
                    event.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(event) => {
                    event.preventDefault();
                    setIsDragging(false);
                    void handleFiles(event.dataTransfer.files);
                  }}
                  className={`flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-6 py-7 text-center transition ${
                    isDragging
                      ? "border-cyan-500 bg-cyan-50 dark:border-cyan-400 dark:bg-cyan-950/30"
                      : "border-slate-300 dark:border-slate-700"
                  }`}
                >
                  <Upload
                    className="h-6 w-6 text-slate-400 dark:text-slate-500"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                      Drag images here, or
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      PNG, JPG, WebP or GIF up to {MAX_FILE_MB} MB each. Every
                      image is stored in the Media Library.
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isSaving}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-cyan-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      Upload from device
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsMediaPickerOpen(true)}
                      disabled={isSaving}
                      className={SECONDARY_BUTTON_CLASS}
                    >
                      <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                      Choose from library
                    </button>
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    aria-label="Upload product images"
                    className="sr-only"
                    onChange={(event) => {
                      const files = event.target.files;
                      if (files) void handleFiles(files);
                      // Reset so picking the same file again still fires onChange.
                      event.target.value = "";
                    }}
                  />
                </div>

                <form
                  className="flex gap-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void handleAddFromUrl();
                  }}
                >
                  <div className="relative flex-1">
                    <Link2
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      type="url"
                      inputMode="url"
                      aria-label="Image URL"
                      value={imageUrl}
                      onChange={(event) => setImageUrl(event.target.value)}
                      readOnly={isImportingUrl}
                      placeholder="…or paste an image URL (https://…)"
                      className={`${FIELD_CLASS} pl-9`}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={!imageUrl.trim() || isSaving || isImportingUrl}
                    className={SECONDARY_BUTTON_CLASS}
                  >
                    {isImportingUrl ? "Adding…" : "Add from URL"}
                  </button>
                </form>
              </div>
            )}

            {imageError && (
              <p
                role="alert"
                className="text-xs text-rose-600 dark:text-rose-400"
              >
                {imageError}
              </p>
            )}
          </FormSection>

          {/* ------------------------------------------------ Highlights */}
          <FormSection
            step={4}
            title="Highlights"
            description="Short bullet points. Press Enter to add the next one."
          >
            <ListField
              label="Features"
              addLabel="Add feature"
              placeholder="Fill-level monitoring"
              items={form.features}
              onChange={(items) => update("features", items)}
            />
            <ListField
              label="Benefits"
              addLabel="Add benefit"
              placeholder="Reduce overflow"
              items={form.benefits}
              onChange={(items) => update("benefits", items)}
            />
            <ListField
              label="Applications"
              addLabel="Add application"
              placeholder="University campuses"
              items={form.applications}
              onChange={(items) => update("applications", items)}
            />
          </FormSection>

          {/* ------------------------------------------------ Specs */}
          <FormSection
            step={5}
            title="Specifications"
            description="Technical details, e.g. Connectivity → 4G / LoRaWAN."
          >
            {form.specifications.length > 0 && (
              <div className="space-y-2">
                {form.specifications.map((specification, index) => (
                  <div
                    key={specification.id}
                    className="grid grid-cols-[1fr_1fr_auto] gap-2"
                  >
                    <input
                      value={specification.label}
                      aria-label={`Specification ${index + 1} name`}
                      onChange={(event) =>
                        updateSpecification(
                          specification.id,
                          "label",
                          event.target.value,
                        )
                      }
                      placeholder="Name"
                      className={FIELD_CLASS}
                    />
                    <input
                      value={specification.value}
                      aria-label={`Specification ${index + 1} value`}
                      onChange={(event) =>
                        updateSpecification(
                          specification.id,
                          "value",
                          event.target.value,
                        )
                      }
                      placeholder="Value"
                      className={FIELD_CLASS}
                    />
                    <IconButton
                      label={`Remove specification ${index + 1}`}
                      onClick={() => removeSpecification(specification.id)}
                      danger
                    >
                      <Trash2 className="h-4 w-4" />
                    </IconButton>
                  </div>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={addSpecification}
              className={SECONDARY_BUTTON_CLASS}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add specification
            </button>
          </FormSection>
        </div>

        {/* Sticky action bar — mirrors the About page editor. */}
        <div className="sticky bottom-0 z-10 space-y-3 rounded-b-[1.75rem] border-t border-slate-200 bg-white/95 px-6 py-4 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
          <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[11px]">
            <li className="font-semibold text-slate-500 dark:text-slate-400">
              Needed to publish:
            </li>
            {checklist.map((item) => (
              <li
                key={item.label}
                className={
                  item.done
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-slate-400 dark:text-slate-500"
                }
              >
                {item.done ? "✓" : "○"} {item.label}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {footerMessage}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => router.push("/cms/products")}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              {isPublished && (
                <button
                  type="button"
                  onClick={() => setConfirmOffline("unpublished")}
                  disabled={saveBlocked}
                  className="rounded-lg border border-rose-200 bg-white px-4 py-2.5 text-sm font-medium text-rose-700 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-rose-900/50 dark:bg-slate-900 dark:text-rose-300 dark:hover:bg-rose-950/30"
                >
                  {isSaving ? "Saving…" : "Unpublish"}
                </button>
              )}
              {/*
               * A product carries a single status, so saving a live product as
               * a draft takes it off the site rather than keeping a private
               * copy of the edits — confirm that first.
               */}
              <button
                type="button"
                onClick={() =>
                  isPublished
                    ? setConfirmOffline("draft")
                    : void handleSave("draft")
                }
                disabled={saveBlocked}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {isSaving ? "Saving…" : "Save draft"}
              </button>
              <button
                type="button"
                onClick={() => void handleSave("published")}
                disabled={saveBlocked}
                title={
                  readyToPublish ? undefined : PRODUCT_REQUIRED_FIELDS_ERROR
                }
                className="rounded-lg bg-cyan-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-700 disabled:cursor-not-allowed disabled:bg-cyan-300 dark:disabled:bg-cyan-900/50"
              >
                {isSaving ? "Saving…" : "Save and publish"}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="xl:sticky xl:top-6">
        <ProductPreview product={previewProduct} />
      </div>

      <MediaPicker
        open={isMediaPickerOpen}
        multiple
        onClose={() => setIsMediaPickerOpen(false)}
        onSelect={(item) => handleMediaSelectMany([item])}
        onSelectMany={handleMediaSelectMany}
      />

      <DeleteConfirmDialog
        open={confirmOffline !== null}
        title={
          confirmOffline === "unpublished"
            ? "Unpublish this product?"
            : "Save this product as a draft?"
        }
        description={
          confirmOffline === "unpublished"
            ? "This product will no longer be visible on the public website until you publish it again. Any unsaved edits are saved with it."
            : "This product is live. Saving it as a draft takes it off the public website until you publish it again. To update the live product instead, use Save and publish."
        }
        confirmLabel={
          confirmOffline === "unpublished" ? "Unpublish" : "Save as draft"
        }
        isConfirming={isSaving}
        onCancel={() => setConfirmOffline(null)}
        onConfirm={() => {
          const status = confirmOffline;
          setConfirmOffline(null);
          if (status) void handleSave(status);
        }}
      />
    </div>
  );
}

/* ------------------------------------------------------------ building blocks */

function FormSection({
  step,
  title,
  description,
  required,
  aside,
  children,
}: {
  step: number;
  title: string;
  description?: string;
  required?: boolean;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200 p-5 dark:border-slate-800">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cyan-600 text-xs font-bold text-white">
            {step}
          </span>
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {title}
              {required && <span className="ml-1 text-rose-500">*</span>}
            </h3>
            {description && (
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {description}
              </p>
            )}
          </div>
        </div>
        {aside}
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function FieldLabel({
  htmlFor,
  required,
  hint,
  children,
}: {
  htmlFor: string;
  required?: boolean;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="mb-2 flex items-center justify-between gap-2">
      <label
        htmlFor={htmlFor}
        className="block text-sm font-medium text-slate-900 dark:text-slate-100"
      >
        {children}
        {required && (
          <span aria-hidden="true" className="ml-1 text-rose-500">
            *
          </span>
        )}
      </label>
      {hint && (
        <span className="text-[11px] text-slate-400 dark:text-slate-500">
          {hint}
        </span>
      )}
    </div>
  );
}

function IconButton({
  label,
  onClick,
  disabled,
  danger,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center justify-center rounded-lg p-1.5 transition disabled:cursor-not-allowed disabled:opacity-30 ${
        danger
          ? "text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
          : "text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
      }`}
    >
      {children}
    </button>
  );
}

/**
 * An editable list of one-line entries. Enter on a row adds a new row below it
 * and moves focus there; Backspace on an empty row removes it.
 */
function ListField({
  label,
  addLabel,
  placeholder,
  items,
  onChange,
}: {
  label: string;
  addLabel: string;
  placeholder: string;
  items: string[];
  onChange: (items: string[]) => void;
}) {
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const focusIndex = useRef<number | null>(null);

  useEffect(() => {
    if (focusIndex.current === null) return;
    inputRefs.current[focusIndex.current]?.focus();
    focusIndex.current = null;
  });

  const insertAt = (index: number) => {
    const next = [...items];
    next.splice(index, 0, "");
    focusIndex.current = index;
    onChange(next);
  };

  const removeAt = (index: number) => {
    focusIndex.current = index > 0 ? index - 1 : null;
    onChange(items.filter((_, itemIndex) => itemIndex !== index));
  };

  const filled = items.filter((item) => item.trim()).length;

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
          {label}
        </span>
        <span className="text-[11px] text-slate-400 dark:text-slate-500">
          {filled} {filled === 1 ? "item" : "items"}
        </span>
      </div>
      {items.length > 0 && (
        <ul className="mb-2 space-y-2">
          {items.map((item, index) => (
            <li key={index} className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-500"
              />
              <input
                ref={(element) => {
                  inputRefs.current[index] = element;
                }}
                value={item}
                aria-label={`${label} ${index + 1}`}
                placeholder={placeholder}
                onChange={(event) => {
                  const next = [...items];
                  next[index] = event.target.value;
                  onChange(next);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    insertAt(index + 1);
                  } else if (event.key === "Backspace" && item === "") {
                    event.preventDefault();
                    removeAt(index);
                  }
                }}
                className={FIELD_CLASS}
              />
              <IconButton
                label={`Remove ${label.toLowerCase()} ${index + 1}`}
                onClick={() => removeAt(index)}
                danger
              >
                <Trash2 className="h-4 w-4" />
              </IconButton>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        onClick={() => insertAt(items.length)}
        className={SECONDARY_BUTTON_CLASS}
      >
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        {addLabel}
      </button>
    </div>
  );
}
