import type { CmsProduct } from "./types/product.types";
import { resolveMediaReference } from "../media/data/mediaStore";

export const PRODUCT_REQUIRED_FIELDS_ERROR =
  "Product name, tagline, description, price, and at least one image are required before publishing.";

export const MISSING_MEDIA_REFERENCES_ERROR =
  "One or more selected images are no longer available. Please select them again before saving.";

export function getMissingMediaReferences(images: string[]): string[] {
  return images.filter(
    (image) => image.startsWith("media:") && !resolveMediaReference(image),
  );
}

export function isProductComplete(product: CmsProduct): boolean {
  return Boolean(
    product.name.trim() &&
    product.tagline.trim() &&
    product.description.trim() &&
    product.price.trim() &&
    product.images.length > 0 &&
    getMissingMediaReferences(product.images).length === 0,
  );
}
