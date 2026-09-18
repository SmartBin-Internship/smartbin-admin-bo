// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { CmsContent } from "../types/content.type";
import type { MediaItem } from "../../media/types/media.types";

const listContentApi = vi.fn();
const getContentApi = vi.fn();
const createContentApi = vi.fn();
const updateContentApi = vi.fn();
const patchContentImageApi = vi.fn();
const setContentStatusApi = vi.fn();
const deleteContentApi = vi.fn();

vi.mock("@/services/cms.service", () => ({
  listContentApi: (...args: unknown[]) => listContentApi(...args),
  getContentApi: (...args: unknown[]) => getContentApi(...args),
  createContentApi: (...args: unknown[]) => createContentApi(...args),
  updateContentApi: (...args: unknown[]) => updateContentApi(...args),
  patchContentImageApi: (...args: unknown[]) => patchContentImageApi(...args),
  setContentStatusApi: (...args: unknown[]) => setContentStatusApi(...args),
  deleteContentApi: (...args: unknown[]) => deleteContentApi(...args),
}));

const listMediaItemsApi = vi.fn();
vi.mock("@/services/media.service", () => ({
  listMediaItemsApi: (...args: unknown[]) => listMediaItemsApi(...args),
}));

const { updateContentMediaReferences, getContentMediaUsage } =
  await import("./contentStore");

const LEGACY_URL = "https://cdn.example.com/legacy-hero.png";
const MEDIA_ID = "backend-media-9";

// A record saved before the app switched to `media:<id>` references, or one
// restored from a legacy base64 entry — it still stores the media's direct
// backend URL rather than a `media:<id>` reference.
const legacyContent: CmsContent = {
  id: "77777777-7777-7777-7777-777777777777",
  type: "page",
  title: "Home — Hero",
  page: "home",
  section: "Hero / Banner",
  sectionKey: "hero",
  fields: {},
  heading: "Hello",
  body: "",
  status: "published",
  updatedAt: "2026-08-10",
  version: 1,
  image: LEGACY_URL,
  imageUrl: LEGACY_URL,
};

const mediaItem: MediaItem = {
  id: MEDIA_ID,
  name: "legacy-hero.png",
  url: LEGACY_URL,
  mimeType: "image/png",
  size: 1024,
  uploadedAt: "2026-01-01",
  usedBy: [],
};

describe("contentStore media usage detection (legacy direct-URL references)", () => {
  beforeEach(() => {
    // A browser session that only ever opened the Media Library page — which
    // keeps its own fetched list in component state — never writes through
    // to this shared cache, so a "fresh" session starts with it empty.
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("reports a legacy direct-URL record in the rollback set from a never-hydrated cache", async () => {
    listMediaItemsApi.mockResolvedValue([mediaItem]);
    listContentApi.mockResolvedValue([legacyContent]);
    patchContentImageApi.mockResolvedValue(legacyContent);

    const update = await updateContentMediaReferences(MEDIA_ID, null);

    // `stripped` is what a failed delete rolls back, so a legacy record the
    // strip touched has to appear in it — otherwise that record keeps the
    // stripped state while its image is still in the library.
    expect(update.stripped).toEqual([legacyContent]);
  });

  it("getContentMediaUsage reports a legacy direct-URL record from a never-hydrated cache", async () => {
    listMediaItemsApi.mockResolvedValue([mediaItem]);
    listContentApi.mockResolvedValue([legacyContent]);

    const usage = await getContentMediaUsage();

    expect(usage.get(MEDIA_ID)).toEqual([
      {
        id: `content:${legacyContent.id}`,
        label: legacyContent.title,
        module: "content",
      },
    ]);
  });

  it("updateContentMediaReferences strips a legacy direct-URL reference from a never-hydrated cache", async () => {
    listMediaItemsApi.mockResolvedValue([mediaItem]);
    listContentApi.mockResolvedValue([legacyContent]);
    patchContentImageApi.mockResolvedValue(legacyContent);

    const update = await updateContentMediaReferences(MEDIA_ID, null);

    expect(update.ok).toBe(true);
    expect(patchContentImageApi).toHaveBeenCalledWith(
      legacyContent.id,
      "",
      legacyContent.fields,
      legacyContent.version,
    );
  });
});
