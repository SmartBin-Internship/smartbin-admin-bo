export type ContentStatus = "draft" | "published" | "unpublished";

export type ContentType = "page";

export type PublishPage = "home" | "about" | "contact" | "products";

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
  /**
   * Optimistic-concurrency token from the backend. Every PATCH sends the
   * version it loaded; the backend rejects the write with 409 (surfaced as
   * `CmsConflictError`) if another admin has since changed the record.
   */
  version: number;
  publishDate?: string;
  startDate?: string;
  endDate?: string;
  image?: string;
  imageUrl?: string;
  /** Machine id of the chosen section within the page (page content only). */
  sectionKey?: string;
  /** Dynamic per-section field values, keyed by the section schema field key. */
  fields?: Record<string, string>;
}
