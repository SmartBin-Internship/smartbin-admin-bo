// @vitest-environment jsdom

import { beforeEach, describe, expect, it, vi } from "vitest";

import type { CmsContent } from "../content/types/content.type";
import type { CmsFaq } from "../faqs/types/faq.types";
import { mockContents } from "../content/data/mockContents";

const createContentApi = vi.fn();
const createFaqApi = vi.fn();
const listFaqsApi = vi.fn();
const listProductsApi = vi.fn();
const hydrateMediaCache = vi.fn();

vi.mock("@/services/cms.service", () => ({
  createContentApi: (...args: unknown[]) => createContentApi(...args),
  createFaqApi: (...args: unknown[]) => createFaqApi(...args),
  listFaqsApi: (...args: unknown[]) => listFaqsApi(...args),
  listProductsApi: (...args: unknown[]) => listProductsApi(...args),
}));

vi.mock("../media/data/mediaStore", () => ({
  hydrateMediaCache: (...args: unknown[]) => hydrateMediaCache(...args),
  getMediaIdFromReference: (reference: string) =>
    reference.startsWith("media:") ? reference.slice("media:".length) : null,
}));

const {
  dismissMigration,
  findPendingLegacyContent,
  findPendingLegacyFaqs,
  hasLegacyData,
  importLegacyContent,
  importLegacyFaqs,
  isMigrationHandled,
  serializeLegacyBackup,
} = await import("./legacyCmsMigration");

const CONTENT_KEY = "smartbin-cms-content";
const FAQ_KEY = "smartbin-cms-faqs";

const legacyContent = (overrides: Partial<CmsContent> = {}): CmsContent => ({
  id: "CONTENT-001",
  type: "page",
  title: "Home — Hero / Banner",
  page: "home",
  section: "Hero / Banner",
  sectionKey: "hero",
  heading: "Our own headline",
  body: "Our own subtitle",
  status: "published",
  updatedAt: "2026-08-10",
  version: 3,
  fields: { title: "Our own headline" },
  ...overrides,
});

const legacyFaq = (overrides: Partial<CmsFaq> = {}): CmsFaq => ({
  id: "FAQ-001",
  order: 1,
  question: "How do I empty a bin?",
  answer: "Open the lid and lift the liner out.",
  type: "products",
  status: "published",
  updatedAt: "2026-08-10",
  version: 1,
  ...overrides,
});

/**
 * An FAQ exactly as the released build wrote it: classified by `category`,
 * with no `type` field at all. `legacyFaq` above describes the current shape,
 * which a browser holding real leftovers will never have.
 */
const legacyCategoryFaq = (
  category: string,
  overrides: Partial<CmsFaq> = {},
): Record<string, unknown> => {
  const { type: _type, ...rest } = legacyFaq(overrides);
  return { ...rest, category };
};

const backendContent = (overrides: Partial<CmsContent> = {}): CmsContent => ({
  ...legacyContent(),
  id: "7f1c2b0e-6b6a-4c7f-9a4e-2f3d1b8c9a01",
  ...overrides,
});

/** Write a legacy blob in the `{ version, items }` shape the released build used. */
function seedLegacy(key: string, items: unknown[]): void {
  window.localStorage.setItem(key, JSON.stringify({ version: 4, items }));
}

describe("legacyCmsMigration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();

    createContentApi.mockImplementation((content: CmsContent) =>
      Promise.resolve({ ...content, id: `saved-${content.sectionKey}` }),
    );
    createFaqApi.mockImplementation((payload: Record<string, unknown>) =>
      Promise.resolve({ ...payload, id: `saved-${String(payload.order)}` }),
    );
    listFaqsApi.mockResolvedValue([]);
    listProductsApi.mockResolvedValue([]);
    hydrateMediaCache.mockResolvedValue([]);
  });

  describe("detection", () => {
    it("finds content the released build left in localStorage", () => {
      seedLegacy(CONTENT_KEY, [legacyContent()]);

      const pending = findPendingLegacyContent([]);

      expect(pending.items).toHaveLength(1);
      expect(pending.items[0].heading).toBe("Our own headline");
      expect(pending.blocked).toBe(0);
    });

    it("reads the older bare-array blob shape too", () => {
      window.localStorage.setItem(
        CONTENT_KEY,
        JSON.stringify([legacyContent()]),
      );

      expect(findPendingLegacyContent([]).items).toHaveLength(1);
    });

    it("finds nothing when this browser never stored anything", () => {
      expect(hasLegacyData("content")).toBe(false);
      expect(findPendingLegacyContent([]).items).toEqual([]);
    });

    it("ignores a malformed blob rather than throwing", () => {
      window.localStorage.setItem(CONTENT_KEY, "{not json");

      expect(findPendingLegacyContent([]).items).toEqual([]);
    });

    it("skips sections the backend already has", () => {
      seedLegacy(CONTENT_KEY, [
        legacyContent(),
        legacyContent({ id: "CONTENT-002", sectionKey: "faq", section: "FAQ" }),
      ]);

      const pending = findPendingLegacyContent([
        backendContent({ sectionKey: "hero" }),
      ]);

      expect(pending.items.map((item) => item.sectionKey)).toEqual(["faq"]);
    });

    it("skips seeded defaults the admin never edited", () => {
      seedLegacy(CONTENT_KEY, [{ ...mockContents[0] }]);

      expect(findPendingLegacyContent([]).items).toEqual([]);
    });

    it("keeps a seeded section the admin did edit", () => {
      seedLegacy(CONTENT_KEY, [
        { ...mockContents[0], heading: "Rewritten by the admin" },
      ]);

      expect(findPendingLegacyContent([]).items).toHaveLength(1);
    });

    it("resolves a section key from the label when the record has none", () => {
      seedLegacy(CONTENT_KEY, [
        legacyContent({ sectionKey: undefined, section: "Hero / Banner" }),
      ]);

      const pending = findPendingLegacyContent([]);

      expect(pending.items).toHaveLength(1);
      expect(pending.blocked).toBe(0);
    });

    it("counts records it cannot place as blocked instead of dropping them", () => {
      seedLegacy(CONTENT_KEY, [
        legacyContent({ sectionKey: undefined, section: "Long Gone Section" }),
      ]);

      const pending = findPendingLegacyContent([]);

      expect(pending.items).toEqual([]);
      expect(pending.blocked).toBe(1);
      // Still recoverable by hand: the blob is untouched and exportable.
      expect(serializeLegacyBackup("content")).toContain("Long Gone Section");
    });

    it("matches FAQs on their question, not their local id", () => {
      seedLegacy(FAQ_KEY, [
        legacyFaq(),
        legacyFaq({ id: "FAQ-002", order: 2, question: "Another?" }),
      ]);

      const pending = findPendingLegacyFaqs([
        {
          ...legacyFaq(),
          id: "1c2b0e7f-6b6a-4c7f-9a4e-2f3d1b8c9a02",
          question: "  how do I EMPTY a bin?  ",
        },
      ]);

      expect(pending.items.map((faq) => faq.question)).toEqual(["Another?"]);
    });
  });

  describe("importing content", () => {
    it("creates the pending records and marks the migration done", async () => {
      seedLegacy(CONTENT_KEY, [legacyContent()]);

      const result = await importLegacyContent([]);

      expect(result).toMatchObject({ imported: 1, failed: 0, sanitized: 0 });
      expect(createContentApi).toHaveBeenCalledTimes(1);
      expect(isMigrationHandled("content")).toBe(true);
    });

    it("imports as drafts so nothing goes live unreviewed", async () => {
      seedLegacy(CONTENT_KEY, [legacyContent({ status: "published" })]);

      await importLegacyContent([]);

      expect(createContentApi.mock.calls[0][0]).toMatchObject({
        status: "draft",
      });
    });

    it("keeps the legacy records in localStorage after a successful import", async () => {
      seedLegacy(CONTENT_KEY, [legacyContent()]);

      await importLegacyContent([]);

      expect(window.localStorage.getItem(CONTENT_KEY)).toContain(
        "Our own headline",
      );
    });

    it("is idempotent — a second run imports nothing", async () => {
      seedLegacy(CONTENT_KEY, [legacyContent()]);

      await importLegacyContent([]);
      createContentApi.mockClear();
      const second = await importLegacyContent([]);

      expect(createContentApi).not.toHaveBeenCalled();
      expect(second.imported).toBe(0);
    });

    it("resumes a partial import without duplicating what already landed", async () => {
      seedLegacy(CONTENT_KEY, [
        legacyContent(),
        legacyContent({ id: "CONTENT-002", sectionKey: "faq", section: "FAQ" }),
      ]);
      createContentApi
        .mockResolvedValueOnce({ id: "saved-hero" })
        .mockRejectedValueOnce(new Error("Network request failed"));

      const first = await importLegacyContent([]);

      expect(first).toMatchObject({ imported: 1, failed: 1 });
      expect(first.errors).toEqual(["Network request failed"]);
      // Nothing was marked done, so the banner keeps offering the rest.
      expect(isMigrationHandled("content")).toBe(false);

      createContentApi.mockClear();
      createContentApi.mockResolvedValue({ id: "saved-faq" });
      const second = await importLegacyContent([
        backendContent({ sectionKey: "hero" }),
      ]);

      expect(createContentApi).toHaveBeenCalledTimes(1);
      expect(createContentApi.mock.calls[0][0]).toMatchObject({
        sectionKey: "faq",
      });
      expect(second).toMatchObject({ imported: 1, failed: 0 });
      expect(isMigrationHandled("content")).toBe(true);
    });

    it("drops media references the backend no longer knows, keeping the text", async () => {
      seedLegacy(CONTENT_KEY, [
        legacyContent({
          image: "media:MEDIA-001",
          fields: {
            title: "Our own headline",
            slides: "media:MEDIA-001|media:content/live.png",
          },
        }),
      ]);
      hydrateMediaCache.mockResolvedValue([
        {
          id: "content/live.png",
          url: "https://cdn.example.com/content/live.png",
        },
      ]);

      const result = await importLegacyContent([]);

      expect(result).toMatchObject({ imported: 1, sanitized: 1 });
      expect(createContentApi.mock.calls[0][0]).toMatchObject({
        image: "",
        fields: {
          title: "Our own headline",
          slides: "media:content/live.png",
        },
      });
    });

    it("drops product and FAQ picks that no longer exist", async () => {
      seedLegacy(CONTENT_KEY, [
        legacyContent({
          id: "CONTENT-003",
          sectionKey: "newArrival",
          section: "New Arrival",
          fields: { title: "New arrivals", products: "PRODUCT-001|kept-id" },
        }),
      ]);
      listProductsApi.mockResolvedValue([{ id: "kept-id" }]);

      await importLegacyContent([]);

      expect(createContentApi.mock.calls[0][0]).toMatchObject({
        fields: { products: "kept-id" },
      });
    });

    it("leaves references alone when the reference lookup itself failed", async () => {
      seedLegacy(CONTENT_KEY, [
        legacyContent({ image: "media:MEDIA-001", fields: {} }),
      ]);
      hydrateMediaCache.mockRejectedValue(new Error("offline"));

      await importLegacyContent([]);

      expect(createContentApi.mock.calls[0][0]).toMatchObject({
        image: "media:MEDIA-001",
      });
    });
  });

  describe("importing FAQs", () => {
    it("appends after the backend's existing order", async () => {
      seedLegacy(FAQ_KEY, [
        legacyFaq({ id: "FAQ-002", order: 2, question: "Second?" }),
        legacyFaq({ id: "FAQ-001", order: 1, question: "First?" }),
      ]);

      const result = await importLegacyFaqs([
        { ...legacyFaq(), id: "existing", order: 7, question: "Existing?" },
      ]);

      expect(result.imported).toBe(2);
      expect(
        createFaqApi.mock.calls.map(([payload]) => [
          payload.question,
          payload.order,
          payload.status,
        ]),
      ).toEqual([
        ["First?", 8, "draft"],
        ["Second?", 9, "draft"],
      ]);
    });

    it("falls back to general for a type the backend does not accept", async () => {
      seedLegacy(FAQ_KEY, [
        legacyFaq({ type: "Retired Type" as CmsFaq["type"] }),
      ]);

      await importLegacyFaqs([]);

      expect(createFaqApi.mock.calls[0][0]).toMatchObject({
        type: "general",
      });
    });

    /**
     * The blob in a real browser predates `type` entirely — the build that
     * wrote it classified FAQs with `category`. The fixtures above describe the
     * current shape, so without this the import is only ever exercised against
     * data the released build could not have produced.
     */
    it("maps the retired category of a genuinely legacy record onto a type", async () => {
      seedLegacy(FAQ_KEY, [
        legacyCategoryFaq("General", { question: "What is it?" }),
        legacyCategoryFaq("SmartBin Usage", { question: "How do I empty it?" }),
        legacyCategoryFaq("Collection", { question: "When is pickup?" }),
        legacyCategoryFaq("Billing", { question: "How do I pay?" }),
        legacyCategoryFaq("Troubleshooting", { question: "It is offline?" }),
      ]);

      await importLegacyFaqs([]);

      expect(createFaqApi.mock.calls.map(([payload]) => payload.type)).toEqual([
        "general",
        "products",
        "collection",
        // Both retire onto support, matching the backend migration.
        "support",
        "support",
      ]);
    });

    it("falls back to general for a legacy category that no longer maps", async () => {
      seedLegacy(FAQ_KEY, [legacyCategoryFaq("Retired Category")]);

      await importLegacyFaqs([]);

      expect(createFaqApi.mock.calls[0][0]).toMatchObject({
        type: "general",
      });
    });

    it("skips records missing a question or an answer", async () => {
      seedLegacy(FAQ_KEY, [legacyFaq({ answer: "   " })]);

      const pending = findPendingLegacyFaqs([]);

      expect(pending.items).toEqual([]);
      expect(pending.blocked).toBe(1);
    });
  });

  describe("dismissing", () => {
    it("stops offering the import without deleting the stored records", () => {
      seedLegacy(CONTENT_KEY, [legacyContent()]);

      dismissMigration("content");

      expect(findPendingLegacyContent([]).items).toEqual([]);
      expect(isMigrationHandled("content")).toBe(true);
      expect(hasLegacyData("content")).toBe(true);
      expect(serializeLegacyBackup("content")).toContain("Our own headline");
    });

    it("is scoped to one store — dismissing content leaves FAQs offered", () => {
      seedLegacy(CONTENT_KEY, [legacyContent()]);
      seedLegacy(FAQ_KEY, [legacyFaq()]);

      dismissMigration("content");

      expect(findPendingLegacyFaqs([]).items).toHaveLength(1);
    });
  });
});
