export type ProductStatus = "draft" | "published" | "unpublished";
export type ProductCategory =
  "Smart Bins" | "Waste Analytics" | "Collections" | "Sensors";

export interface ProductSpecification {
  id: string;
  label: string;
  value: string;
}
export interface CmsProduct {
  id: string;
  name: string;
  category: ProductCategory;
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
}
