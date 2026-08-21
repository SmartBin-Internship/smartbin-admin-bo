import type { CmsProduct } from "./types/product.types";

export const PRODUCT_REQUIRED_FIELDS_ERROR =
  "Product name, tagline, description, price, and at least one image are required before saving.";

export function isProductComplete(product: CmsProduct): boolean {
  return Boolean(
    product.name.trim() &&
    product.tagline.trim() &&
    product.description.trim() &&
    product.price.trim() &&
    product.images.length > 0,
  );
}
