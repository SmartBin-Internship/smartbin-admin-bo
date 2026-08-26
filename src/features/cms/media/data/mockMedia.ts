import { seededProductImages } from "../../products/data/mockProducts";
import type { MediaItem } from "../types/media.types";

export const mockMedia: MediaItem[] = [
  {
    id: "media-smartbin-pro",
    name: "smartbin-pro-hero.svg",
    mimeType: "image/svg+xml",
    size: 0,
    url: seededProductImages[0],
    uploadedAt: "2026-08-12",
    usedBy: [
      {
        id: "product:smartbin-pro",
        label: "SmartBin Pro",
        module: "product",
      },
      { id: "home-hero", label: "Home Hero", module: "content" },
    ],
  },
  {
    id: "media-analytics-suite",
    name: "analytics-suite-preview.svg",
    mimeType: "image/svg+xml",
    size: 0,
    url: seededProductImages[1],
    uploadedAt: "2026-08-11",
    usedBy: [
      {
        id: "product:smart-route-suite",
        label: "Smart Route Suite",
        module: "product",
      },
    ],
  },
  {
    id: "media-sense-node",
    name: "sense-node-preview.svg",
    mimeType: "image/svg+xml",
    size: 0,
    url: seededProductImages[2],
    uploadedAt: "2026-08-10",
    usedBy: [
      {
        id: "product:sense-node",
        label: "Sense Node",
        module: "product",
      },
    ],
  },
];
