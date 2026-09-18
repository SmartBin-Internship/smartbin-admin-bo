import { describe, expect, it, vi, afterEach } from "vitest";

import * as apiModule from "./api";
import {
  batchSaveContentApi,
  checkProductPresence,
  CmsConflictError,
  deleteContentApi,
  deleteProductApi,
  patchContentImageApi,
  patchProductImagesApi,
  setContentStatusApi,
  setProductStatusApi,
  updateContentApi,
  updateProductApi,
} from "./cms.service";
import type { CmsProduct } from "@/features/cms/products/types/product.types";
import type { CmsContent } from "@/features/cms/content/types/content.type";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** The JSON body a mocked `authenticatedFetch` call was given. */
function requestBody(call: [string, RequestInit?] | undefined) {
  return JSON.parse((call?.[1]?.body as string) ?? "{}") as Record<
    string,
    unknown
  >;
}

const baseProduct: CmsProduct = {
  id: "11111111-1111-1111-1111-111111111111",
  name: "SmartBin Pro",
  capacity: "50L",
  tagline: "",
  description: "",
  price: "",
  badge: "",
  releaseDate: "",
  images: [],
  features: [],
  benefits: [],
  specifications: [],
  applications: [],
  status: "draft",
  updatedAt: "2026-08-10T09:00:00.000Z",
  version: 3,
};

/** Raw backend product response shape. */
function rawProduct(overrides: Partial<CmsProduct> = {}) {
  return { ...baseProduct, ...overrides };
}

const baseContent: CmsContent = {
  id: "22222222-2222-2222-2222-222222222222",
  type: "page",
  title: "Home — Hero",
  page: "home",
  section: "Hero / Banner",
  sectionKey: "hero",
  fields: {},
  heading: "Hello",
  body: "",
  status: "published",
  updatedAt: "2026-08-10T09:00:00.000Z",
  image: "",
  imageUrl: "",
  version: 5,
};

/**
 * Concurrency is enforced by the backend now: every write carries the
 * `version` its record was loaded at, and the backend applies it as a single
 * conditional update — so a stale write comes back as a 409 rather than
 * landing. These tests cover the client's half of that contract: sending the
 * version, and turning the 409 into `CmsConflictError`.
 */
describe("cms.service optimistic concurrency", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("product writes", () => {
    it("sends the loaded version with the update, in a single request", async () => {
      const fetchSpy = vi
        .spyOn(apiModule, "authenticatedFetch")
        .mockResolvedValueOnce(jsonResponse(rawProduct({ name: "New name" })));

      const result = await updateProductApi(baseProduct.id, {
        ...baseProduct,
        name: "New name",
      });

      expect(result.name).toBe("New name");
      // No separate check-then-act pre-fetch: the version travels with the
      // write itself, so nothing can slip in between the two.
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(requestBody(fetchSpy.mock.calls[0])).toMatchObject({
        name: "New name",
        version: 3,
      });
    });

    it("rejects with CmsConflictError when the backend reports a conflict", async () => {
      vi.spyOn(apiModule, "authenticatedFetch").mockResolvedValueOnce(
        jsonResponse({ message: "Product was updated by another user." }, 409),
      );

      await expect(
        updateProductApi(baseProduct.id, { ...baseProduct, name: "New name" }),
      ).rejects.toBeInstanceOf(CmsConflictError);
    });

    it("surfaces the backend's conflict message", async () => {
      vi.spyOn(apiModule, "authenticatedFetch").mockResolvedValueOnce(
        jsonResponse({ message: "Product was updated by another user." }, 409),
      );

      await expect(
        updateProductApi(baseProduct.id, baseProduct),
      ).rejects.toThrow("Product was updated by another user.");
    });

    it("reports a non-conflict failure as a plain error", async () => {
      vi.spyOn(apiModule, "authenticatedFetch").mockResolvedValueOnce(
        jsonResponse({ message: "Referenced media no longer exists." }, 400),
      );

      const error = await updateProductApi(baseProduct.id, baseProduct).catch(
        (err: unknown) => err,
      );

      expect(error).toBeInstanceOf(Error);
      expect(error).not.toBeInstanceOf(CmsConflictError);
    });

    it("sends the version on the narrow status and image patches too", async () => {
      // A fresh Response per call — a body can only be read once.
      const fetchSpy = vi
        .spyOn(apiModule, "authenticatedFetch")
        .mockImplementation(async () => jsonResponse(rawProduct()));

      await setProductStatusApi(baseProduct.id, "published", 3);
      await patchProductImagesApi(baseProduct.id, ["a.png"], 4);

      expect(requestBody(fetchSpy.mock.calls[0])).toEqual({
        status: "published",
        version: 3,
      });
      expect(requestBody(fetchSpy.mock.calls[1])).toEqual({
        images: ["a.png"],
        version: 4,
      });
    });
  });

  describe("content writes", () => {
    it("sends the version it was given, not the record's own", async () => {
      const fetchSpy = vi
        .spyOn(apiModule, "authenticatedFetch")
        .mockResolvedValueOnce(
          jsonResponse({ ...baseContent, heading: "Updated" }),
        );

      const result = await updateContentApi(
        baseContent.id,
        // Editors rebuild the record from form state, so the version to send
        // is passed explicitly rather than read off the record.
        { ...baseContent, heading: "Updated", version: 99 },
        5,
      );

      expect(result.heading).toBe("Updated");
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(requestBody(fetchSpy.mock.calls[0])).toMatchObject({
        heading: "Updated",
        version: 5,
      });
    });

    it("rejects with CmsConflictError when the backend reports a conflict", async () => {
      vi.spyOn(apiModule, "authenticatedFetch").mockResolvedValueOnce(
        jsonResponse({ message: "Content was updated by another user." }, 409),
      );

      await expect(
        updateContentApi(baseContent.id, baseContent, 5),
      ).rejects.toBeInstanceOf(CmsConflictError);
    });

    it("sends the version on the narrow status and image patches too", async () => {
      const fetchSpy = vi
        .spyOn(apiModule, "authenticatedFetch")
        .mockImplementation(async () => jsonResponse({ ...baseContent }));

      await setContentStatusApi(baseContent.id, "unpublished", 5);
      await patchContentImageApi(baseContent.id, "a.png", { hero: "x" }, 6);

      expect(requestBody(fetchSpy.mock.calls[0])).toEqual({
        status: "unpublished",
        version: 5,
      });
      expect(requestBody(fetchSpy.mock.calls[1])).toEqual({
        image: "a.png",
        imageUrl: "a.png",
        fields: { hero: "x" },
        version: 6,
      });
    });
  });

  describe("batchSaveContentApi", () => {
    it("sends every section in one request to the batch endpoint", async () => {
      const fetchSpy = vi
        .spyOn(apiModule, "authenticatedFetch")
        .mockResolvedValueOnce(
          jsonResponse([
            { ...baseContent, status: "published" },
            { ...baseContent, id: "33333333", status: "published" },
          ]),
        );

      const result = await batchSaveContentApi({
        items: [
          { id: baseContent.id, version: 5, status: "published" },
          { id: "33333333", version: 2, status: "published" },
        ],
      });

      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(fetchSpy.mock.calls[0][0]).toBe("/cms/contents/batch");
      expect(requestBody(fetchSpy.mock.calls[0])).toEqual({
        creates: [],
        items: [
          { id: baseContent.id, version: 5, status: "published" },
          { id: "33333333", version: 2, status: "published" },
        ],
      });
      expect(result).toHaveLength(2);
    });

    // A page filled in for the first time has sections to create and sections
    // to update. Both have to be in the one request, or the creates publish
    // on their own the moment they land.
    it("sends brand-new sections in the same request as the updates", async () => {
      const fetchSpy = vi
        .spyOn(apiModule, "authenticatedFetch")
        .mockResolvedValueOnce(jsonResponse([{ ...baseContent }]));

      await batchSaveContentApi({
        creates: [{ ...baseContent, id: "", heading: "Brand new" }],
        items: [{ id: baseContent.id, version: 5, status: "published" }],
      });

      expect(fetchSpy).toHaveBeenCalledTimes(1);
      const body = requestBody(fetchSpy.mock.calls[0]);
      // Creates carry no id or version — the backend assigns both.
      expect(body.creates).toEqual([
        expect.objectContaining({ heading: "Brand new", section: "hero" }),
      ]);
      expect(body.items).toHaveLength(1);
    });

    it("rejects with CmsConflictError when any section is out of date", async () => {
      vi.spyOn(apiModule, "authenticatedFetch").mockResolvedValueOnce(
        jsonResponse({ message: "Content was updated by another user." }, 409),
      );

      await expect(
        batchSaveContentApi({
          items: [{ id: baseContent.id, version: 1, status: "published" }],
        }),
      ).rejects.toBeInstanceOf(CmsConflictError);
    });
  });

  /**
   * A delete is as destructive as any update, so it carries the same `version`
   * precondition. Without it, an admin whose list predates another admin's
   * save could confirm a delete from that stale row and destroy the newer
   * record — the backend would have nothing to reject the request on.
   */
  describe("deletes", () => {
    it.each([
      [
        "product",
        () => deleteProductApi(baseProduct.id, 3),
        `/cms/products/${baseProduct.id}?version=3`,
      ],
      [
        "content",
        () => deleteContentApi(baseContent.id, 5),
        `/cms/contents/${baseContent.id}?version=5`,
      ],
    ] as const)(
      "sends the loaded version with a %s delete",
      async (_, call, url) => {
        const fetchSpy = vi
          .spyOn(apiModule, "authenticatedFetch")
          .mockResolvedValueOnce(new Response(null, { status: 204 }));

        await call();

        expect(fetchSpy).toHaveBeenCalledWith(url, { method: "DELETE" });
      },
    );

    it.each([
      ["product", () => deleteProductApi(baseProduct.id, 3)],
      ["content", () => deleteContentApi(baseContent.id, 5)],
    ] as const)(
      "rejects a stale %s delete with CmsConflictError",
      async (_, call) => {
        vi.spyOn(apiModule, "authenticatedFetch").mockResolvedValueOnce(
          jsonResponse(
            { message: "Product was updated by another user." },
            409,
          ),
        );

        await expect(call()).rejects.toBeInstanceOf(CmsConflictError);
      },
    );

    it("reports a non-conflict delete failure as a plain error", async () => {
      vi.spyOn(apiModule, "authenticatedFetch").mockResolvedValueOnce(
        jsonResponse({ message: "Product is still featured." }, 400),
      );

      const error = await deleteProductApi(baseProduct.id, 3).catch(
        (err: unknown) => err,
      );

      expect(error).toBeInstanceOf(Error);
      expect(error).not.toBeInstanceOf(CmsConflictError);
      expect((error as Error).message).toBe("Product is still featured.");
    });
  });
});

/**
 * A delete that strips references first has to undo that strip when the
 * delete fails — but a DELETE whose response is lost fails identically to one
 * the backend refused, while leaving the row gone. `checkProductPresence` is
 * what the rollback path asks instead of assuming, so its three answers have
 * to be exactly right: anything reported as `present` gets compensated.
 */
describe("checkProductPresence", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("reports present when the product still reads back", async () => {
    const fetchSpy = vi
      .spyOn(apiModule, "authenticatedFetch")
      .mockResolvedValueOnce(jsonResponse(rawProduct()));

    await expect(checkProductPresence(baseProduct.id)).resolves.toBe("present");
    expect(fetchSpy).toHaveBeenCalledWith(`/cms/products/${baseProduct.id}`);
  });

  it("reports deleted on a 404 — the delete landed even though its response did not", async () => {
    vi.spyOn(apiModule, "authenticatedFetch").mockResolvedValueOnce(
      jsonResponse({ message: "Product not found" }, 404),
    );

    await expect(checkProductPresence(baseProduct.id)).resolves.toBe("deleted");
  });

  // Neither answer is safe to assume here: "present" would restore references
  // to a possibly-deleted product, "deleted" would drop a live selection.
  it("reports unknown when the read itself fails", async () => {
    vi.spyOn(apiModule, "authenticatedFetch").mockResolvedValueOnce(
      jsonResponse({ message: "Bad gateway" }, 502),
    );

    await expect(checkProductPresence(baseProduct.id)).resolves.toBe("unknown");
  });

  // Must not throw: it is called from a catch block that has to reach a
  // decision either way.
  it("reports unknown instead of throwing when the network is down", async () => {
    vi.spyOn(apiModule, "authenticatedFetch").mockRejectedValueOnce(
      new TypeError("Failed to fetch"),
    );

    await expect(checkProductPresence(baseProduct.id)).resolves.toBe("unknown");
  });
});
