export type ProductStatus = "draft" | "published" | "unpublished";
export type ProductCapacity = "5L" | "10L" | "20L" | "50L";

export interface ProductSpecification {
  id: string;
  label: string;
  value: string;
}
export interface CmsProduct {
  id: string;
  name: string;
  capacity: ProductCapacity;
  tagline: string;
  description: string;
  price: string;
  badge: string;
  releaseDate: string;
  images: string[];
  features: string[];
  benefits: string[];
  specifications: ProductSpecification[];
  applications: string[];
  status: ProductStatus;
  updatedAt: string;
  /**
   * Optimistic-concurrency token from the backend. Every PATCH sends the
   * version it loaded; the backend rejects the write with 409 (surfaced as
   * `CmsConflictError`) if another admin has since changed the record.
   */
  version: number;
}
