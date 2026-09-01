export type ContentStatus = "draft" | "published" | "unpublished";

export type ContentType = "page" | "news" | "announcement";

export type PublishPage = "home" | "about" | "products" | "contact" | "livemap";

export interface CmsContent {
  id: string;
  type: ContentType;
  title: string;
  page: PublishPage;
  section: string;
  heading: string;
  body: string;
  status: ContentStatus;
  updatedAt: string;
  publishDate?: string;
  startDate?: string;
  endDate?: string;
  image?: string;
  imageUrl?: string;
  buttonLabel?: string;
  buttonUrl?: string;
}
