import { afterEach, describe, expect, it, vi } from "vitest";

import * as apiModule from "./api";
import { checkMediaPresence } from "./media.service";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const stored = {
  key: "MEDIA-1",
  url: "https://cdn.example.com/hero.png",
  name: "hero.png",
  mimeType: "image/png",
  size: 1024,
  lastModified: "2026-08-10T09:00:00.000Z",
};

/**
 * The Media Library strips every product/content reference to an image before
 * deleting it, and puts them back if the delete fails. A DELETE MinIO carried
 * out but whose response was lost fails exactly like one it rejected, so the
 * rollback path asks this instead of assuming — restoring after a committed
 * delete is what leaves live content pointing at a URL that 404s.
 */
describe("checkMediaPresence", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("reports present while the key is still in the bucket listing", async () => {
    const fetchSpy = vi
      .spyOn(apiModule, "authenticatedFetch")
      .mockResolvedValueOnce(jsonResponse({ data: [stored] }));

    await expect(checkMediaPresence("MEDIA-1")).resolves.toBe("present");
    // There is no per-key read endpoint; presence comes from the one listing.
    expect(fetchSpy).toHaveBeenCalledWith("/media");
  });

  it("reports deleted when the key is gone from the listing", async () => {
    vi.spyOn(apiModule, "authenticatedFetch").mockResolvedValueOnce(
      jsonResponse({ data: [{ ...stored, key: "MEDIA-2" }] }),
    );

    await expect(checkMediaPresence("MEDIA-1")).resolves.toBe("deleted");
  });

  // A listing we could not fetch settles nothing, and must not be read as an
  // empty bucket — that would look exactly like a successful delete.
  it("reports unknown when the listing cannot be fetched", async () => {
    vi.spyOn(apiModule, "authenticatedFetch").mockResolvedValueOnce(
      jsonResponse({ message: "Bad gateway" }, 502),
    );

    await expect(checkMediaPresence("MEDIA-1")).resolves.toBe("unknown");
  });

  // Must not throw: it is called from a catch block that has to reach a
  // decision either way.
  it("reports unknown instead of throwing when the network is down", async () => {
    vi.spyOn(apiModule, "authenticatedFetch").mockRejectedValueOnce(
      new TypeError("Failed to fetch"),
    );

    await expect(checkMediaPresence("MEDIA-1")).resolves.toBe("unknown");
  });
});
