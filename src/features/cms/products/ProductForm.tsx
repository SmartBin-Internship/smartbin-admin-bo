"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";

import ProductPreview from "./ProductPreview";

import { mockProducts, productCategories } from "./data/mockProducts";
import {
  getProductItems,
  MEDIA_REFERENCE_REMOVED_EVENT,
  upsertProduct,
} from "./data/productStore";
import {
  MISSING_MEDIA_REFERENCES_ERROR,
  PRODUCT_REQUIRED_FIELDS_ERROR,
  getMissingMediaReferences,
  isProductComplete,
} from "./validation";
import DeleteConfirmDialog from "../shared/DeleteConfirmDialog";
import MediaPicker from "../media/components/MediaPicker";
import {
  createMediaReference,
  resolveMediaReference,
  syncProductMediaUsage,
} from "../media/data/mediaStore";
import type { MediaItem } from "../media/types/media.types";

import type {
  CmsProduct,
  ProductCategory,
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

  category: "Smart Bins",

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
};

function textToArray(value: string): string[] {
  return value
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);
}

export default function ProductForm({ mode, productId }: ProductFormProps) {
  const router = useRouter();

  const existingProduct =
    mode === "edit"
      ? mockProducts.find((product) => product.id === productId)
      : undefined;

  const [form, setForm] = useState<CmsProduct>(
    existingProduct ?? {
      ...emptyProduct,
    },
  );

  const [pendingStatus, setPendingStatus] = useState<ProductStatus | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [isHydrated, setIsHydrated] = useState(mode === "create");
  const [isMissingProduct, setIsMissingProduct] = useState(false);
  const [isMediaPickerOpen, setIsMediaPickerOpen] = useState(false);

  const [featuresText, setFeaturesText] = useState(
    existingProduct?.features.join("\n") ?? "",
  );

  const [benefitsText, setBenefitsText] = useState(
    existingProduct?.benefits.join("\n") ?? "",
  );

  const [applicationsText, setApplicationsText] = useState(
    existingProduct?.applications.join("\n") ?? "",
  );
  const persistedImagesRef = useRef<string[]>(existingProduct?.images ?? []);
  const currentImagesRef = useRef(form.images);

  useEffect(() => {
    currentImagesRef.current = form.images;
  }, [form.images]);

  useEffect(() => {
    if (mode === "create") return;

    const hydrate = window.setTimeout(() => {
      const storedProduct = getProductItems().find(
        (product) => product.id === productId,
      );

      if (storedProduct) {
        setForm(storedProduct);
        persistedImagesRef.current = storedProduct.images;
        setFeaturesText(storedProduct.features.join("\n"));
        setBenefitsText(storedProduct.benefits.join("\n"));
        setApplicationsText(storedProduct.applications.join("\n"));
        setIsMissingProduct(false);
      } else {
        setForm({ ...emptyProduct });
        setFeaturesText("");
        setBenefitsText("");
        setApplicationsText("");
        setIsMissingProduct(true);
        setError(
          "This product could not be found. It may have been deleted in another tab.",
        );
      }

      setIsHydrated(true);
    }, 0);

    return () => window.clearTimeout(hydrate);
  }, [mode, productId]);

  useEffect(() => {
    if (mode !== "edit" || !productId) return;

    const removeMediaReference = (mediaId: string, mediaUrl?: string) => {
      const reference = createMediaReference(mediaId);
      setForm((current) =>
        current.images.some(
          (image) => image === reference || image === mediaUrl,
        )
          ? {
              ...current,
              images: current.images.filter(
                (image) => image !== reference && image !== mediaUrl,
              ),
            }
          : current,
      );
    };

    const handleReferenceRemoved = (event: Event) => {
      const detail = (
        event as CustomEvent<{ mediaId?: string; mediaUrl?: string }>
      ).detail;
      if (detail?.mediaId)
        removeMediaReference(detail.mediaId, detail.mediaUrl);
    };

    const handleProductsStorageChange = (event: StorageEvent) => {
      if (event.key !== "smartbin-cms-products") return;
      const latestProduct = getProductItems().find(
        (product) => product.id === productId,
      );
      if (!latestProduct) return;

      const hasUnsavedImageChanges =
        currentImagesRef.current.length !== persistedImagesRef.current.length ||
        currentImagesRef.current.some(
          (image, index) => image !== persistedImagesRef.current[index],
        );

      setForm((current) => ({
        ...current,
        images: hasUnsavedImageChanges ? current.images : latestProduct.images,
        status: latestProduct.status,
        updatedAt: latestProduct.updatedAt,
      }));
    };

    window.addEventListener(
      MEDIA_REFERENCE_REMOVED_EVENT,
      handleReferenceRemoved,
    );
    window.addEventListener("storage", handleProductsStorageChange);

    return () => {
      window.removeEventListener(
        MEDIA_REFERENCE_REMOVED_EVENT,
        handleReferenceRemoved,
      );
      window.removeEventListener("storage", handleProductsStorageChange);
    };
  }, [mode, productId]);

  const handleMediaSelect = (media: MediaItem) => {
    const mediaReference = createMediaReference(media.id);
    const alreadyAttached = form.images.some(
      (image) =>
        image === mediaReference ||
        image === media.url ||
        resolveMediaReference(image) === media.url,
    );

    if (alreadyAttached) {
      setError("This image is already attached to the product.");
      setIsMediaPickerOpen(false);
      return;
    }

    setForm((current) => ({
      ...current,
      images: [...current.images, mediaReference].slice(0, 5),
    }));
    setError(null);
    setIsMediaPickerOpen(false);
  };

  /*
   * REMOVE IMAGE
   */
  const handleRemoveImage = (index: number) => {
    const image = form.images[index];

    if (!image) return;

    setForm((current) => ({
      ...current,

      images: current.images.filter((_, imageIndex) => imageIndex !== index),
    }));
  };

  /*
   * SET IMAGE AS MAIN
   *
   * First image = main image.
   */
  const handleSetMainImage = (index: number) => {
    setForm((current) => {
      const images = [...current.images];

      const [selected] = images.splice(index, 1);

      if (!selected) return current;

      images.unshift(selected);

      return {
        ...current,
        images,
      };
    });
  };

  /*
   * SPECIFICATIONS
   */
  const addSpecification = () => {
    const specification: ProductSpecification = {
      id: crypto.randomUUID(),
      label: "",
      value: "",
    };

    setForm((current) => ({
      ...current,

      specifications: [...current.specifications, specification],
    }));
  };

  const updateSpecification = (
    id: string,
    field: "label" | "value",
    value: string,
  ) => {
    setForm((current) => ({
      ...current,

      specifications: current.specifications.map((specification) =>
        specification.id === id
          ? {
              ...specification,
              [field]: value,
            }
          : specification,
      ),
    }));
  };

  const removeSpecification = (id: string) => {
    setForm((current) => ({
      ...current,

      specifications: current.specifications.filter(
        (specification) => specification.id !== id,
      ),
    }));
  };

  /*
   * LIVE PREVIEW PRODUCT
   */
  const previewProduct: CmsProduct = {
    ...form,

    features: textToArray(featuresText),

    benefits: textToArray(benefitsText),

    applications: textToArray(applicationsText),
  };

  if (!isHydrated) {
    return (
      <div className="grid gap-6 xl:grid-cols-2">
        <div className="h-[36rem] rounded-[1.75rem] border border-slate-200 bg-slate-100/80 dark:border-slate-800 dark:bg-slate-900/70" />
        <div className="h-[36rem] rounded-[1.75rem] border border-slate-200 bg-slate-100/80 dark:border-slate-800 dark:bg-slate-900/70" />
      </div>
    );
  }

  /*
   * MOCK SAVE
   *
   * Later this is where you will call
   * cms.service.ts / backend APIs.
   */
  const handleSave = async (status: ProductStatus) => {
    if (isMissingProduct) {
      setError(
        "This product could not be found. It may have been deleted in another tab.",
      );
      return;
    }

    if (getMissingMediaReferences(previewProduct.images).length > 0) {
      setError(MISSING_MEDIA_REFERENCES_ERROR);
      return;
    }

    if (status === "published" && !isProductComplete(previewProduct)) {
      setError(PRODUCT_REQUIRED_FIELDS_ERROR);
      return;
    }

    setError(null);

    const productToSave: CmsProduct = {
      ...previewProduct,

      status,

      updatedAt: new Date().toISOString().split("T")[0],
    };

    const savedProductId = productToSave.id || `PRODUCT-${Date.now()}`;
    if (!form.id) {
      setForm((current) => ({ ...current, id: savedProductId }));
    }

    const saved = await upsertProduct({
      ...productToSave,
      status: mode === "create" ? "draft" : status,
      id: savedProductId,
    });

    if (!saved) {
      setError(
        "We could not save that change because browser storage is unavailable.",
      );
      return;
    }

    const mediaSynced = await syncProductMediaUsage(
      savedProductId,
      productToSave.name,
      productToSave.images,
    );

    if (!mediaSynced) {
      setError(
        "We saved the product, but media usage sync failed. Please try again before leaving this page.",
      );
      return;
    }

    persistedImagesRef.current = productToSave.images;

    router.push("/cms/products");
  };

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      {/* =========================== */}
      {/* FORM                        */}
      {/* =========================== */}

      <div className="space-y-6 rounded-[1.75rem] border border-slate-200 bg-white/90 p-6 shadow-sm transition-colors dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-black/20">
        {/* Product Name */}
        <div>
          <label
            htmlFor="product-name"
            className="mb-2 block text-sm font-medium"
          >
            Product Name
          </label>

          <input
            id="product-name"
            type="text"
            value={form.name}
            onChange={(event) =>
              setForm((current) => ({
                ...current,

                name: event.target.value,
              }))
            }
            placeholder="SmartBin Pro"
            className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/15"
          />
        </div>

        {/* Category */}
        <div>
          <label
            htmlFor="product-category"
            className="mb-2 block text-sm font-medium"
          >
            Category
          </label>

          <select
            id="product-category"
            value={form.category}
            onChange={(event) =>
              setForm((current) => ({
                ...current,

                category: event.target.value as ProductCategory,
              }))
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/15"
          >
            {productCategories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-300">
            {error}
          </div>
        )}

        {/* Tagline */}
        <div>
          <label
            htmlFor="product-tagline"
            className="mb-2 block text-sm font-medium"
          >
            Tagline
          </label>

          <input
            id="product-tagline"
            value={form.tagline}
            onChange={(event) =>
              setForm((current) => ({
                ...current,

                tagline: event.target.value,
              }))
            }
            placeholder="Short product tagline"
            className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/15"
          />
        </div>

        {/* Description */}
        <div>
          <label
            htmlFor="product-description"
            className="mb-2 block text-sm font-medium"
          >
            Description
          </label>

          <textarea
            id="product-description"
            rows={5}
            value={form.description}
            onChange={(event) =>
              setForm((current) => ({
                ...current,

                description: event.target.value,
              }))
            }
            placeholder="Describe the product..."
            className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/15"
          />
        </div>

        {/* Price + Badge */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="product-price"
              className="mb-2 block text-sm font-medium"
            >
              Price
            </label>

            <input
              id="product-price"
              value={form.price}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,

                  price: event.target.value,
                }))
              }
              placeholder="$4,200"
              className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/15"
            />
          </div>

          <div>
            <label
              htmlFor="product-badge"
              className="mb-2 block text-sm font-medium"
            >
              Badge
            </label>

            <input
              id="product-badge"
              value={form.badge}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,

                  badge: event.target.value,
                }))
              }
              placeholder="Most Popular"
              className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/15"
            />
          </div>
        </div>

        {/* Release Date */}
        <div>
          <label
            htmlFor="product-release-date"
            className="mb-2 block text-sm font-medium"
          >
            Release Date
          </label>

          <input
            id="product-release-date"
            type="date"
            value={form.releaseDate}
            onChange={(event) =>
              setForm((current) => ({
                ...current,

                releaseDate: event.target.value,
              }))
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/15"
          />
        </div>

        {/* ========================= */}
        {/* PRODUCT IMAGES            */}
        {/* ========================= */}

        <div>
          <div className="flex items-start justify-between gap-4">
            <div>
              <label className="block text-sm font-medium">
                Product Images
              </label>

              <p className="mt-1 text-xs text-gray-500 dark:text-zinc-400">
                The first image is used as the main product image.
              </p>
            </div>

            <span className="text-xs text-gray-500 dark:text-zinc-400">
              {form.images.length}/5
            </span>
          </div>

          {form.images.length > 0 && (
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {form.images.map((image, index) => {
                const imageUrl = resolveMediaReference(image);

                return (
                  <div
                    key={`${image}-${index}`}
                    className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="relative aspect-square">
                      {imageUrl ? (
                        <Image
                          src={imageUrl}
                          alt={`Product image ${index + 1}`}
                          fill
                          sizes="(max-width: 640px) 50vw, 33vw"
                          className="object-cover"
                          unoptimized
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-xs text-slate-500 dark:text-slate-400">
                          Media unavailable
                        </div>
                      )}
                      {index === 0 && (
                        <span className="absolute left-2 top-2 rounded bg-black/70 px-2 py-1 text-xs text-white">
                          Main
                        </span>
                      )}
                    </div>

                    <div className="flex gap-2 border-t border-slate-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-950">
                      {index !== 0 && (
                        <button
                          type="button"
                          onClick={() => handleSetMainImage(index)}
                          className="text-xs font-medium text-emerald-700 dark:text-emerald-400"
                        >
                          Set Main
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleRemoveImage(index)}
                        className="ml-auto text-xs font-medium text-rose-600 dark:text-rose-400"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {form.images.length < 5 && (
            <div className="mt-4 grid gap-3">
              <button
                type="button"
                onClick={() => setIsMediaPickerOpen(true)}
                className="flex w-full items-center justify-center rounded-xl border-2 border-dashed border-slate-300 px-6 py-8 text-center text-cyan-700 transition hover:border-cyan-400 hover:bg-cyan-50 dark:border-slate-700 dark:text-cyan-300 dark:hover:border-cyan-500 dark:hover:bg-cyan-950/25"
              >
                <span>
                  <span className="block text-sm font-medium">
                    Select from Media Library
                  </span>
                  <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">
                    Upload images in Media Library, then reuse them here.
                  </span>
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Features */}
        <div>
          <label
            htmlFor="product-features"
            className="mb-2 block text-sm font-medium"
          >
            Features
          </label>

          <textarea
            id="product-features"
            rows={4}
            value={featuresText}
            onChange={(event) => setFeaturesText(event.target.value)}
            placeholder={`Fill-level monitoring\nSolar-powered operation\nRemote diagnostics`}
            className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/15"
          />

          <p className="mt-1 text-xs text-gray-500 dark:text-zinc-400">
            Enter one feature per line.
          </p>
        </div>

        {/* Benefits */}
        <div>
          <label
            htmlFor="product-benefits"
            className="mb-2 block text-sm font-medium"
          >
            Benefits
          </label>

          <textarea
            id="product-benefits"
            rows={4}
            value={benefitsText}
            onChange={(event) => setBenefitsText(event.target.value)}
            placeholder={`Reduce overflow\nImprove efficiency\nSupport remote monitoring`}
            className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/15"
          />

          <p className="mt-1 text-xs text-gray-500 dark:text-zinc-400">
            Enter one benefit per line.
          </p>
        </div>

        {/* Applications */}
        <div>
          <label
            htmlFor="product-applications"
            className="mb-2 block text-sm font-medium"
          >
            Applications
          </label>

          <textarea
            id="product-applications"
            rows={4}
            value={applicationsText}
            onChange={(event) => setApplicationsText(event.target.value)}
            placeholder={`Public waste collection\nUniversity campuses\nPublic parks`}
            className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/15"
          />

          <p className="mt-1 text-xs text-gray-500 dark:text-zinc-400">
            Enter one application per line.
          </p>
        </div>

        {/* ========================= */}
        {/* SPECIFICATIONS            */}
        {/* ========================= */}

        <div>
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Specifications
              </h3>

              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Example: Connectivity → 4G / LoRaWAN
              </p>
            </div>

            <button
              type="button"
              onClick={addSpecification}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              + Add Specification
            </button>
          </div>

          <div className="mt-4 space-y-3">
            {form.specifications.map((specification) => (
              <div
                key={specification.id}
                className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]"
              >
                <input
                  value={specification.label}
                  onChange={(event) =>
                    updateSpecification(
                      specification.id,
                      "label",
                      event.target.value,
                    )
                  }
                  placeholder="Name"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-900 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/15"
                />

                <input
                  value={specification.value}
                  onChange={(event) =>
                    updateSpecification(
                      specification.id,
                      "value",
                      event.target.value,
                    )
                  }
                  placeholder="Value"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-900 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/15"
                />

                <button
                  type="button"
                  onClick={() => removeSpecification(specification.id)}
                  className="rounded-lg border border-rose-200 px-3 py-2 text-sm text-rose-600 transition hover:bg-rose-50 dark:border-rose-900/50 dark:text-rose-400 dark:hover:bg-rose-950/30"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* ========================= */}
        {/* PUBLISHING                */}
        {/* ========================= */}

        <div className="flex flex-wrap justify-end gap-3 border-t border-slate-200 pt-6 dark:border-slate-800">
          <button
            type="button"
            onClick={() => router.push("/cms/products")}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleSave("draft")}
            disabled={isMissingProduct}
            className="rounded-lg border border-cyan-200 bg-cyan-50 px-4 py-2.5 text-sm font-medium text-cyan-700 transition hover:bg-cyan-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-cyan-900/50 dark:bg-cyan-950/30 dark:text-cyan-300 dark:hover:bg-cyan-950/50 dark:disabled:opacity-40"
          >
            Save Draft
          </button>

          {mode === "edit" && (
            <button
              type="button"
              onClick={() => {
                if (isMissingProduct) {
                  setError(
                    "This product could not be found. It may have been deleted in another tab.",
                  );
                  return;
                }

                if (!isProductComplete(previewProduct)) {
                  setError(PRODUCT_REQUIRED_FIELDS_ERROR);
                  return;
                }

                setError(null);
                setPendingStatus(
                  form.status === "published" ? "unpublished" : "published",
                );
              }}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              disabled={isMissingProduct}
            >
              {form.status === "published" ? "Unpublish" : "Publish"}
            </button>
          )}
        </div>
      </div>

      {/* =========================== */}
      {/* PREVIEW                     */}
      {/* =========================== */}

      <div>
        <ProductPreview product={previewProduct} />
        <MediaPicker
          open={isMediaPickerOpen}
          onClose={() => setIsMediaPickerOpen(false)}
          onSelect={handleMediaSelect}
        />
        <DeleteConfirmDialog
          open={pendingStatus !== null}
          title={
            pendingStatus === "published"
              ? "Publish this product?"
              : "Unpublish this product?"
          }
          description={
            pendingStatus === "published"
              ? "This product will become visible on the public website."
              : "This product will no longer be visible on the public website."
          }
          confirmLabel={pendingStatus === "published" ? "Publish" : "Unpublish"}
          onCancel={() => setPendingStatus(null)}
          onConfirm={() => {
            if (pendingStatus) void handleSave(pendingStatus);
            setPendingStatus(null);
          }}
        />
      </div>
    </div>
  );
}
