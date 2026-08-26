export interface MediaUsage {
  id: string;
  label: string;
  module: "product" | "content" | "news" | "announcement" | "other";
}

export interface MediaItem {
  id: string;
  name: string;
  url: string;
  mimeType: string;
  size: number;
  uploadedAt: string;
  usedBy: MediaUsage[];
}

export type CmsMedia = MediaItem;
