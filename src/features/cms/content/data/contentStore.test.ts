import { afterEach, describe, expect, it, vi } from "vitest";

import type { CmsContent } from "../types/content.type";

const listContentApi = vi.fn();
const getContentApi = vi.fn();
const createContentApi = vi.fn();
const updateContentApi = vi.fn();
const batchSaveContentApi = vi.fn();
const patchContentImageApi = vi.fn();
const deleteContentApi = vi.fn();

const { CmsConflictError } = vi.hoisted(() => ({
  CmsConflictError: class CmsConflictError extends Error {},
}));

vi.mock("@/services/cms.service", () => ({
  CmsConflictError,
  listContentApi: (...args: unknown[]) => listContentApi(...args),
  getContentApi: (...args: unknown[]) => getContentApi(...args),
  createContentApi: (...args: unknown[]) => createContentApi(...args),
  updateContentApi: (...args: unknown[]) => updateContentApi(...args),
  batchSaveContentApi: (...args: unknown[]) => batchSaveContentApi(...args),
  patchContentImageApi: (...args: unknown[]) => patchContentImageApi(...args),
  deleteContentApi: (...args: unknown[]) => deleteContentApi(...args),
}));

const {
  getContentItems,
  upsertContent,
  savePageSections,
  removeContentItem,
  updateContentMediaReferences,
  restoreContentSnapshots,
} = await import("./contentStore");

/**
 * `restoreContentItemIfUnchanged` used to live here, undoing the sections a
 * failed Home save had already created outside the batch. Creates now ride
 * the batch's own transaction, so the backend rolls them back and there is
 * nothing for the client to compensate.
 */

const baseContent: CmsContent = {
  id: "11111111-1111-1111-1111-111111111111",
  type: "page",
  title: "Home — Hero",
  page: "home",
  section: "Hero / Banner",
  sectionKey: "hero",
  fields: { title: "Hello" },
  heading: "Hello",
  body: "",
  status: "published",
  updatedAt: "2026-08-10",
  image: "",
  imageUrl: "",
  version: 4,
};

describe("contentStore (backend-backed)", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("getContentItems delegates to listContentApi", async () => {
    listContentApi.mockResolvedValue([baseContent]);

    await expect(getContentItems()).resolves.toEqual([baseContent]);
    expect(listContentApi).toHaveBeenCalledTimes(1);
  });

  it("upsertContent creates when the content has no backend id yet", async () => {
    const draft = { ...baseContent, id: "" };
    createContentApi.mockResolvedValue(baseContent);

    const result = await upsertContent(draft);

    expect(createContentApi).toHaveBeenCalledWith(draft);
    expect(updateContentApi).not.toHaveBeenCalled();
    expect(result).toEqual(baseContent);
  });

  it("upsertContent updates when the content already has a real id, sending the loaded version", async () => {
    updateContentApi.mockResolvedValue(baseContent);

    const result = await upsertContent(baseContent);

    expect(updateContentApi).toHaveBeenCalledWith(
      baseContent.id,
      baseContent,
      baseContent.version,
    );
    expect(createContentApi).not.toHaveBeenCalled();
    expect(result).toEqual(baseContent);
  });

  it("upsertContent prefers an explicitly passed version over the record's own", async () => {
    updateContentApi.mockResolvedValue(baseContent);

    // Editors rebuild the record from form state, so the version the edit
    // started from is passed in rather than read off the rebuilt record.
    await upsertContent({ ...baseContent, version: 99 }, 4);

    expect(updateContentApi).toHaveBeenCalledWith(
      baseContent.id,
      expect.anything(),
      4,
    );
  });

  it("upsertContent rethrows the backend's error so the caller can show its message", async () => {
    updateContentApi.mockRejectedValue(
      new Error("Referenced media 'x.png' no longer exists."),
    );

    await expect(upsertContent(baseContent)).rejects.toThrow(
      "Referenced media 'x.png' no longer exists.",
    );
  });

  describe("savePageSections", () => {
    const heroSection = { ...baseContent, sectionKey: "hero", version: 4 };
    const faqSection = {
      ...baseContent,
      id: "22222222-2222-2222-2222-222222222222",
      sectionKey: "faq",
      section: "FAQ",
      version: 9,
    };

    it("sends every edited and status-only section as one batch, each with its own loaded version", async () => {
      batchSaveContentApi.mockResolvedValue([heroSection, faqSection]);
      listContentApi.mockResolvedValue([heroSection, faqSection]);

      const result = await savePageSections(
        [{ ...heroSection, heading: "Edited", version: 0 }],
        [heroSection, faqSection],
        [faqSection],
        "published",
      );

      expect(batchSaveContentApi).toHaveBeenCalledTimes(1);
      const [{ items }] = batchSaveContentApi.mock.calls[0] as [
        { items: Array<Record<string, unknown>> },
      ];
      expect(items).toHaveLength(2);
      expect(items[0]).toMatchObject({
        id: heroSection.id,
        heading: "Edited",
        // The version the section was loaded at, not the rebuilt record's.
        version: 4,
      });
      // A section nobody edited follows the publish action with its status
      // alone — its content is never overwritten.
      expect(items[1]).toEqual({
        id: faqSection.id,
        version: 9,
        status: "published",
      });
      expect(result.ok).toBe(true);
    });

    // The finding this replaces: creating new sections up front published the
    // first of them the moment it landed, so a later failure left the public
    // page half-filled with only a best-effort delete to clean it up.
    it("sends a section that has no backend id yet in the same batch as the updates", async () => {
      const newSection = { ...baseContent, id: "", sectionKey: "overview" };
      const persisted = { ...newSection, id: "NEW-ID" };
      batchSaveContentApi.mockResolvedValue([persisted, heroSection]);
      listContentApi.mockResolvedValue([heroSection, persisted]);

      const result = await savePageSections(
        [newSection, { ...heroSection, heading: "Edited" }],
        [heroSection],
        [],
        "published",
      );

      expect(createContentApi).not.toHaveBeenCalled();
      expect(batchSaveContentApi).toHaveBeenCalledTimes(1);
      const [payload] = batchSaveContentApi.mock.calls[0] as [
        { creates: unknown[]; items: unknown[] },
      ];
      expect(payload.creates).toEqual([newSection]);
      expect(payload.items).toHaveLength(1);
      expect(result.written).toEqual([persisted, heroSection]);
    });

    it("leaves nothing behind to clean up when a save containing creates fails", async () => {
      const newSection = { ...baseContent, id: "", sectionKey: "overview" };
      batchSaveContentApi.mockRejectedValue(new Error("network down"));
      listContentApi.mockResolvedValue([heroSection]);

      const result = await savePageSections(
        [newSection, { ...heroSection, heading: "Edited" }],
        [heroSection],
        [],
        "published",
      );

      expect(result.ok).toBe(false);
      // The backend rolled the insert back with the rest of the transaction,
      // so there is no compensating delete for the client to attempt — and
      // none to fail, which is what used to leave a section published.
      expect(deleteContentApi).not.toHaveBeenCalled();
      expect(result.contents).toEqual([heroSection]);
    });

    it("skips the request entirely when there is nothing to write", async () => {
      listContentApi.mockResolvedValue([heroSection]);

      const result = await savePageSections([], [heroSection], [], "published");

      // The backend rejects an empty batch, so sending one would surface as a
      // failed save for a no-op.
      expect(batchSaveContentApi).not.toHaveBeenCalled();
      expect(result.ok).toBe(true);
      expect(result.contents).toEqual([heroSection]);
    });

    it("reports a conflict without applying anything when one section is out of date", async () => {
      batchSaveContentApi.mockRejectedValue(
        new CmsConflictError("Content was updated by another user."),
      );
      // The batch rolled back on the backend, so both sections are still at
      // their pre-save status.
      listContentApi.mockResolvedValue([heroSection, faqSection]);

      const result = await savePageSections(
        [{ ...heroSection, heading: "Edited" }],
        [heroSection, faqSection],
        [faqSection],
        "published",
      );

      expect(result.ok).toBe(false);
      expect(result.conflict).toBe(true);
      expect(result.written).toEqual([]);
      // Nothing half-published: the caller's state is the backend's, and
      // every section still reads as it did before the save.
      expect(result.contents).toEqual([heroSection, faqSection]);
    });

    it("reports a non-conflict failure the same all-or-nothing way", async () => {
      batchSaveContentApi.mockRejectedValue(new Error("network down"));
      listContentApi.mockResolvedValue([heroSection, faqSection]);

      const result = await savePageSections(
        [],
        [heroSection, faqSection],
        [heroSection, faqSection],
        "unpublished",
      );

      expect(result.ok).toBe(false);
      expect(result.conflict).toBe(false);
      expect(result.contents).toEqual([heroSection, faqSection]);
    });

    it("re-reads the page after a successful save so the next save sends fresh versions", async () => {
      const bumped = { ...heroSection, version: 5, status: "published" };
      batchSaveContentApi.mockResolvedValue([bumped]);
      listContentApi.mockResolvedValue([bumped]);

      const result = await savePageSections(
        [],
        [heroSection],
        [heroSection],
        "published",
      );

      expect(listContentApi).toHaveBeenCalled();
      expect(result.contents).toEqual([bumped]);
    });
  });

  // The finding this covers: the DELETE used to carry no version, so an admin
  // whose list predated another admin's save could destroy the newer record.
  it("removeContentItem sends the version the list was loaded at", async () => {
    deleteContentApi.mockResolvedValue(undefined);
    listContentApi.mockResolvedValue([]);

    const result = await removeContentItem(baseContent.id, 4);

    expect(deleteContentApi).toHaveBeenCalledWith(baseContent.id, 4);
    expect(result).toMatchObject({ deleted: true, saved: true });
  });

  it("removeContentItem reports a stale delete as a conflict, with the backend's message", async () => {
    deleteContentApi.mockRejectedValue(
      new CmsConflictError("Refresh before deleting it."),
    );
    listContentApi.mockResolvedValue([baseContent]);

    const result = await removeContentItem(baseContent.id, 4);

    expect(result).toMatchObject({
      saved: false,
      conflict: true,
      error: "Refresh before deleting it.",
    });
    // Resynced, so the screen shows the edit that outranked the delete.
    expect(result.contents).toEqual([baseContent]);
  });

  it("updateContentMediaReferences patches only the content referencing that media id, via an image-only patch", async () => {
    const referencing = {
      ...baseContent,
      id: "33333333-3333-3333-3333-333333333333",
      image: "media:MEDIA-1",
      imageUrl: "media:MEDIA-1",
    };
    const unrelated = {
      ...baseContent,
      id: "44444444-4444-4444-4444-444444444444",
    };
    listContentApi.mockResolvedValue([referencing, unrelated]);
    patchContentImageApi.mockResolvedValue(referencing);

    const update = await updateContentMediaReferences("MEDIA-1", "MEDIA-2");

    expect(update.ok).toBe(true);
    // The pre-strip originals this call actually patched — the set a caller's
    // rollback has to use, rather than a snapshot it read separately.
    expect(update.stripped).toEqual([referencing]);
    // Only the image/fields patch is used, so a concurrent edit to this
    // item's title/heading/body between the read above and this call is
    // never clobbered by a stale full-record write.
    expect(updateContentApi).not.toHaveBeenCalled();
    expect(patchContentImageApi).toHaveBeenCalledTimes(1);
    expect(patchContentImageApi).toHaveBeenCalledWith(
      referencing.id,
      "media:MEDIA-2",
      referencing.fields,
      referencing.version,
    );
  });

  it("updateContentMediaReferences reverts every touched item if any of the patches fails", async () => {
    const first = {
      ...baseContent,
      id: "55555555-5555-5555-5555-555555555555",
      image: "media:MEDIA-1",
      imageUrl: "media:MEDIA-1",
    };
    const second = {
      ...baseContent,
      id: "66666666-6666-6666-6666-666666666666",
      image: "media:MEDIA-1",
      imageUrl: "media:MEDIA-1",
    };
    listContentApi.mockResolvedValue([first, second]);
    // The first item's patch succeeds, the second's rejects.
    patchContentImageApi
      .mockResolvedValueOnce({ ...first, image: "media:MEDIA-2" })
      .mockRejectedValueOnce(new Error("network down"))
      // The compensating revert call that follows succeeds.
      .mockResolvedValue(first);
    // The revert re-checks the record before writing back over it — nobody
    // else has touched it since the forward patch landed.
    getContentApi.mockResolvedValue({
      ...first,
      image: "media:MEDIA-2",
      imageUrl: "media:MEDIA-2",
    });

    const update = await updateContentMediaReferences("MEDIA-1", "MEDIA-2");

    expect(update.ok).toBe(false);
    // Only the item whose forward patch landed is reported back — the
    // rejected one never changed, so a caller has nothing to undo for it.
    expect(update.stripped).toEqual([first]);
    // Two attempted forward patches, then one compensating revert back to
    // the original image/fields — only for the item whose forward patch
    // actually landed. The rejected item never changed, so nothing to undo.
    expect(patchContentImageApi).toHaveBeenCalledTimes(3);
    expect(patchContentImageApi).toHaveBeenNthCalledWith(
      3,
      first.id,
      "media:MEDIA-1",
      first.fields,
      first.version,
    );
  });

  it("updateContentMediaReferences skips the compensating revert if the record no longer matches the forward patch", async () => {
    const first = {
      ...baseContent,
      id: "55555555-5555-5555-5555-555555555555",
      image: "media:MEDIA-1",
      imageUrl: "media:MEDIA-1",
    };
    const second = {
      ...baseContent,
      id: "66666666-6666-6666-6666-666666666666",
      image: "media:MEDIA-1",
      imageUrl: "media:MEDIA-1",
    };
    listContentApi.mockResolvedValue([first, second]);
    patchContentImageApi
      .mockResolvedValueOnce({ ...first, image: "media:MEDIA-2" })
      .mockRejectedValueOnce(new Error("network down"));
    // Another admin edited this item's image after the forward patch landed
    // but before the revert ran — the revert must not overwrite that edit.
    getContentApi.mockResolvedValue({
      ...first,
      image: "media:SOMEONE-ELSES-EDIT",
      imageUrl: "media:SOMEONE-ELSES-EDIT",
    });

    const update = await updateContentMediaReferences("MEDIA-1", "MEDIA-2");

    expect(update.ok).toBe(false);
    // Only the two forward patches — no compensating revert was sent.
    expect(patchContentImageApi).toHaveBeenCalledTimes(2);
  });

  it("restoreContentSnapshots restores only image/fields, never the full record, so a concurrent edit isn't clobbered", async () => {
    const snapshot = {
      ...baseContent,
      id: "77777777-7777-7777-7777-777777777777",
      image: "media:MEDIA-1",
      imageUrl: "media:MEDIA-1",
      fields: { title: "media:MEDIA-1" },
    };
    // The record still holds exactly the stripped state the failed delete
    // flow left it in — nobody else has touched it since.
    getContentApi.mockResolvedValue({
      ...snapshot,
      image: "",
      imageUrl: "",
      fields: { title: "" },
    });
    patchContentImageApi.mockResolvedValue(snapshot);

    await restoreContentSnapshots([snapshot], "MEDIA-1", "media");

    // If another admin edited this item's heading/body/status after the
    // snapshot was taken but before this rollback ran, a full-record patch
    // (updateContentApi) would silently overwrite that newer edit. Only the
    // image/fields columns may be touched here.
    expect(updateContentApi).not.toHaveBeenCalled();
    expect(patchContentImageApi).toHaveBeenCalledTimes(1);
    expect(patchContentImageApi).toHaveBeenCalledWith(
      snapshot.id,
      "media:MEDIA-1",
      snapshot.fields,
      snapshot.version,
    );
  });

  it("restoreContentSnapshots skips an item that no longer matches the stripped state, so a concurrent edit isn't clobbered", async () => {
    const snapshot = {
      ...baseContent,
      id: "77777777-7777-7777-7777-777777777777",
      image: "media:MEDIA-1",
      imageUrl: "media:MEDIA-1",
      fields: { title: "media:MEDIA-1" },
    };
    // Another admin picked a different image for this item after the strip
    // ran but before this rollback did — the record no longer holds the
    // stripped state, so restoring the stale snapshot must be skipped.
    getContentApi.mockResolvedValue({
      ...snapshot,
      image: "media:SOMEONE-ELSES-EDIT",
      imageUrl: "media:SOMEONE-ELSES-EDIT",
      fields: { title: "media:SOMEONE-ELSES-EDIT" },
    });

    await restoreContentSnapshots([snapshot], "MEDIA-1", "media");

    expect(patchContentImageApi).not.toHaveBeenCalled();
  });
});
