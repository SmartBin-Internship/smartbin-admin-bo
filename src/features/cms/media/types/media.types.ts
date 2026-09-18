export interface MediaUsage {
  id: string;
  label: string;
  module: "product" | "content" | "other";
}

export interface MediaItem {
  id: string;
  name: string;
  url: string;
  mimeType: string;
  size: number;
  uploadedAt: string;
  usedBy: MediaUsage[];
  /**
   * MinIO object key backing this image, when it was uploaded through the
   * media API rather than added as a remote URL or restored from a legacy
   * base64 entry. Needed to delete/replace the underlying blob.
   */
  storageKey?: string;
}

export type CmsMedia = MediaItem;
