export type ContentStatus = "draft" | "published" | "unpublished";

export type ContentLanguage = "en" | "km";

export type PublishPage = "home" | "about" | "products" | "contact" | "livemap";

export interface CmsContent {
  id: string;
  title: string;
  page: PublishPage;
  section: string;
  heading: string;
  body: string;
  language: ContentLanguage;
  status: ContentStatus;
  updatedAt: string;
  imageUrl?: string;
  buttonLabel?: string;
  buttonUrl?: string;
}
