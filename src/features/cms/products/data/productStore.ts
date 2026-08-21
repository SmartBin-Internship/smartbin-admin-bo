import { mockProducts } from "./mockProducts";
import type { CmsProduct } from "../types/product.types";

const STORAGE_KEY = "smartbin-cms-products";

export function getProductItems(): CmsProduct[] {
  if (typeof window === "undefined") return mockProducts;

  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : mockProducts;
  } catch {
    return mockProducts;
  }
}

export function saveProductItems(products: CmsProduct[]): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(products));
    return true;
  } catch {
    return false;
  }
}

export function upsertProduct(product: CmsProduct) {
  const products = getProductItems();
  const exists = products.some((item) => item.id === product.id);
  return saveProductItems(
    exists
      ? products.map((item) => (item.id === product.id ? product : item))
      : [product, ...products],
  );
}
