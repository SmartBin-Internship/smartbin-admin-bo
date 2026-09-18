"use client";

import Image from "next/image";
import { useState } from "react";

import type { CmsProduct } from "./types/product.types";
import { resolveMediaReference } from "../media/data/mediaStore";

interface ProductPreviewProps {
  product: CmsProduct;
}

export default function ProductPreview({ product }: ProductPreviewProps) {
  const [selectedImage, setSelectedImage] = useState(0);

  const safeSelectedImage =
    product.images.length === 0
      ? 0
      : Math.min(selectedImage, product.images.length - 1);

  const currentImage = product.images[safeSelectedImage];

  return (
    <div className="rounded-[1.75rem] border border-slate-200 bg-white/90 p-6 shadow-sm transition-colors dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-black/20">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
        Product Preview
      </p>

      <div className="mt-4">
        {currentImage && resolveMediaReference(currentImage) ? (
          <>
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-950">
              <Image
                src={resolveMediaReference(currentImage) ?? currentImage}
                alt={product.name || "Product image"}
                fill
                sizes="(max-width: 1280px) 100vw, 50vw"
                unoptimized
                className="object-cover"
              />
            </div>

            {product.images.length > 1 && (
              <div className="mt-3 flex gap-3 overflow-x-auto pb-1">
                {product.images.map((image, index) => (
                  <button
                    key={`${image}-${index}`}
                    type="button"
                    onClick={() => setSelectedImage(index)}
                    className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 transition ${
                      safeSelectedImage === index
                        ? "border-cyan-500"
                        : "border-transparent hover:border-slate-400 dark:hover:border-slate-600"
                    }`}
                    aria-label={`View product image ${index + 1}`}
                  >
                    <Image
                      src={resolveMediaReference(image) ?? image}
                      alt={`${product.name || "Product"} image ${index + 1}`}
                      fill
                      sizes="64px"
                      unoptimized
                      className="object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="flex aspect-[4/3] items-center justify-center rounded-xl bg-slate-200 dark:bg-slate-950">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              No product image.
            </p>
          </div>
        )}
      </div>

      {product.badge && (
        <span className="mt-5 inline-flex rounded-full bg-emerald-100 px-3 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
          {product.badge}
        </span>
      )}

      <h2 className="mt-4 text-2xl font-bold text-slate-900 dark:text-slate-50">
        {product.name || "Product Name"}
      </h2>

      <p className="mt-1 text-slate-500 dark:text-slate-400">
        {product.tagline || "Product tagline"}
      </p>

      <p className="mt-4 whitespace-pre-line text-slate-700 dark:text-slate-300">
        {product.description || "Product description"}
      </p>

      {product.price && (
        <p className="mt-4 text-xl font-semibold text-slate-900 dark:text-slate-50">
          {product.price}
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2 text-sm text-slate-500 dark:text-slate-400">
        {product.capacity && (
          <span className="rounded-lg bg-slate-100 px-3 py-1.5 dark:bg-slate-800">
            {product.capacity}
          </span>
        )}

        {product.releaseDate && (
          <span className="rounded-lg bg-slate-100 px-3 py-1.5 dark:bg-slate-800">
            Released: {product.releaseDate}
          </span>
        )}
      </div>

      {product.features.length > 0 && (
        <section className="mt-6">
          <h3 className="font-semibold text-slate-900 dark:text-slate-50">
            Features
          </h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600 dark:text-slate-300">
            {product.features.map((feature, index) => (
              <li key={`${feature}-${index}`}>{feature}</li>
            ))}
          </ul>
        </section>
      )}

      {product.benefits.length > 0 && (
        <section className="mt-6">
          <h3 className="font-semibold text-slate-900 dark:text-slate-50">
            Benefits
          </h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600 dark:text-slate-300">
            {product.benefits.map((benefit, index) => (
              <li key={`${benefit}-${index}`}>{benefit}</li>
            ))}
          </ul>
        </section>
      )}

      {product.applications.length > 0 && (
        <section className="mt-6">
          <h3 className="font-semibold text-slate-900 dark:text-slate-50">
            Applications
          </h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600 dark:text-slate-300">
            {product.applications.map((application, index) => (
              <li key={`${application}-${index}`}>{application}</li>
            ))}
          </ul>
        </section>
      )}

      {product.specifications.length > 0 && (
        <section className="mt-6">
          <h3 className="font-semibold text-slate-900 dark:text-slate-50">
            Specifications
          </h3>
          <div className="mt-2 overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
            {product.specifications.map((specification) => (
              <div
                key={specification.id}
                className="grid grid-cols-2 gap-4 border-b border-slate-200 px-4 py-3 text-sm last:border-b-0 dark:border-slate-800"
              >
                <span className="font-medium text-slate-600 dark:text-slate-300">
                  {specification.label || "Specification"}
                </span>
                <span className="text-slate-900 dark:text-slate-100">
                  {specification.value || "—"}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="mt-6 border-t border-slate-200 pt-4 dark:border-slate-800">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Current Status
        </p>
        <span className="mt-2 inline-flex rounded-full bg-slate-100 px-3 py-1 text-sm font-medium capitalize text-slate-700 dark:bg-slate-800 dark:text-slate-200">
          {product.status}
        </span>
      </div>
    </div>
  );
}
