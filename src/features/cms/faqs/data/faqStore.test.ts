import { beforeEach, describe, expect, it, vi } from "vitest";

import type { CmsFaq } from "../types/faq.types";

const listFaqsApi = vi.fn();
const createFaqApi = vi.fn();
const updateFaqApi = vi.fn();
const deleteFaqApi = vi.fn();

vi.mock("@/services/cms.service", () => ({
  listFaqsApi: (...args: unknown[]) => listFaqsApi(...args),
  createFaqApi: (...args: unknown[]) => createFaqApi(...args),
  updateFaqApi: (...args: unknown[]) => updateFaqApi(...args),
  deleteFaqApi: (...args: unknown[]) => deleteFaqApi(...args),
}));

const {
  createFaqItem,
  deleteFaqItem,
  getFaqItems,
  getPublishedFaqItems,
  moveFaqItem,
  setFaqItemStatus,
  updateFaqItem,
} = await import("./faqStore");

const faqItem = (
  id: string,
  order: number,
  overrides: Partial<CmsFaq> = {},
): CmsFaq => ({
  id,
  order,
  question: `Question ${id}`,
  answer: `Answer ${id}`,
  category: "General",
  status: "draft",
  updatedAt: "2026-08-27T10:00:00.000Z",
  version: 1,
  ...overrides,
});

/** Queue up successive `listFaqsApi()` results, in call order. */
function queueLists(...lists: CmsFaq[][]) {
  listFaqsApi.mockReset();
  for (const list of lists) {
    listFaqsApi.mockResolvedValueOnce(list);
  }
  listFaqsApi.mockResolvedValue(lists[lists.length - 1] ?? []);
}

/** The `{ id, order }` pairs `persistOrder` sent, in call order. */
function orderPatches() {
  return updateFaqApi.mock.calls
    .filter(([, payload]) => "order" in (payload as object))
    .map(([id, payload]) => [id, (payload as { order: number }).order]);
}

describe("faqStore", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    updateFaqApi.mockImplementation((id: string) =>
      Promise.resolve(faqItem(id, 1)),
    );
    deleteFaqApi.mockResolvedValue(undefined);
  });

  it("returns every FAQ sorted by stored order", async () => {
    queueLists([faqItem("b", 2), faqItem("a", 1), faqItem("c", 3)]);

    expect((await getFaqItems()).map((faq) => faq.id)).toEqual(["a", "b", "c"]);
  });

  it("offers only published FAQs to the pickers and preview", async () => {
    queueLists([
      faqItem("draft", 1),
      faqItem("live", 2, { status: "published" }),
      faqItem("pulled", 3, { status: "unpublished" }),
    ]);

    expect((await getPublishedFaqItems()).map((faq) => faq.id)).toEqual([
      "live",
    ]);
  });

  it("creates a FAQ at the requested order and renumbers the rest", async () => {
    const created = faqItem("new", 1);
    createFaqApi.mockResolvedValue(created);
    queueLists(
      [faqItem("a", 1), faqItem("b", 2), created],
      [created, faqItem("a", 2), faqItem("b", 3)],
    );

    const result = await createFaqItem({
      question: "  New  ",
      answer: "  Answer  ",
      category: "Billing",
      order: 1,
    });

    expect(createFaqApi).toHaveBeenCalledWith({
      question: "New",
      answer: "Answer",
      category: "Billing",
      order: 1,
      status: "draft",
    });
    // "new" is already at 1, so only the two it displaced are patched.
    expect(orderPatches()).toEqual([
      ["a", 2],
      ["b", 3],
    ]);
    expect(result.ok).toBe(true);
    expect(result.faqs?.map((faq) => faq.id)).toEqual(["new", "a", "b"]);
  });

  it("reports the backend's message when a create fails, and resyncs", async () => {
    createFaqApi.mockRejectedValue(new Error("Question is too long"));
    queueLists([faqItem("a", 1)]);

    const result = await createFaqItem({
      question: "New",
      answer: "Answer",
      category: "General",
      order: 1,
    });

    expect(result).toMatchObject({ ok: false, error: "Question is too long" });
    expect(result.faqs?.map((faq) => faq.id)).toEqual(["a"]);
    expect(updateFaqApi).not.toHaveBeenCalled();
  });

  it("moves a FAQ to another's position, patching only what shifted", async () => {
    const moved = [faqItem("c", 1), faqItem("a", 2), faqItem("b", 3)];
    queueLists([faqItem("a", 1), faqItem("b", 2), faqItem("c", 3)], moved);

    const result = await moveFaqItem("c", "a");

    expect(orderPatches()).toEqual([
      ["c", 1],
      ["a", 2],
      ["b", 3],
    ]);
    expect(result.ok).toBe(true);
    expect(result.faqs?.map((faq) => faq.id)).toEqual(["c", "a", "b"]);
  });

  it("is a no-op when a FAQ is dropped onto itself", async () => {
    queueLists([faqItem("a", 1), faqItem("b", 2)]);

    const result = await moveFaqItem("a", "a");

    expect(updateFaqApi).not.toHaveBeenCalled();
    expect(result.ok).toBe(true);
  });

  it("reports a failed reorder with the order the backend actually holds", async () => {
    updateFaqApi.mockRejectedValueOnce(new Error("FAQ no longer exists"));
    // The second patch still lands, so the stored order is neither the old
    // one nor the requested one — the re-read is what the screen must show.
    const partial = [faqItem("a", 1), faqItem("c", 2), faqItem("b", 3)];
    queueLists([faqItem("a", 1), faqItem("b", 2), faqItem("c", 3)], partial);

    const result = await moveFaqItem("c", "b");

    expect(result).toMatchObject({ ok: false, error: "FAQ no longer exists" });
    expect(result.faqs).toEqual(partial);
  });

  it("publishes a FAQ without touching its order", async () => {
    queueLists([faqItem("a", 1, { status: "published" })]);

    const result = await setFaqItemStatus("a", "published", 1);

    expect(updateFaqApi).toHaveBeenCalledWith("a", {
      status: "published",
      version: 1,
    });
    expect(orderPatches()).toEqual([]);
    expect(result.ok).toBe(true);
  });

  it("closes the gap in the order after a delete", async () => {
    queueLists(
      [faqItem("a", 1), faqItem("c", 3)],
      [faqItem("a", 1), faqItem("c", 2)],
    );

    const result = await deleteFaqItem("b", 1);

    expect(deleteFaqApi).toHaveBeenCalledWith("b", 1);
    expect(orderPatches()).toEqual([["c", 2]]);
    expect(result.ok).toBe(true);
  });

  it("surfaces the backend's refusal to delete a featured FAQ", async () => {
    deleteFaqApi.mockRejectedValue(
      new Error(
        "FAQ 'a' is still featured by CMS content and cannot be deleted.",
      ),
    );
    queueLists([faqItem("a", 1)]);

    const result = await deleteFaqItem("a", 1);

    expect(result).toMatchObject({
      ok: false,
      error: "FAQ 'a' is still featured by CMS content and cannot be deleted.",
    });
    expect(result.faqs?.map((faq) => faq.id)).toEqual(["a"]);
  });

  /**
   * A failed follow-up GET says nothing about the records, so the store must
   * not report an empty list: the screen would render it as "every FAQ was
   * deleted". A null list tells the caller to keep what it is showing.
   */
  it("reports no list rather than an empty one when the resync fails", async () => {
    listFaqsApi.mockReset();
    listFaqsApi.mockRejectedValue(new Error("network down"));
    deleteFaqApi.mockRejectedValue(new Error("FAQ is still featured"));

    const result = await deleteFaqItem("a", 1);

    expect(result).toEqual({
      faqs: null,
      ok: false,
      error: "FAQ is still featured",
    });
  });

  /**
   * The create landed and only the read after it failed. Reporting failure
   * would invite a retry that creates a second FAQ, so this is a success the
   * caller simply has no fresh list for.
   */
  it("treats a create whose resync failed as saved, not as a failure", async () => {
    createFaqApi.mockResolvedValue(faqItem("new", 1));
    listFaqsApi.mockReset();
    listFaqsApi.mockRejectedValue(new Error("network down"));

    const result = await createFaqItem({
      question: "New",
      answer: "Answer",
      category: "General",
      order: 1,
    });

    expect(result).toEqual({ faqs: null, ok: true });
    expect(createFaqApi).toHaveBeenCalledTimes(1);
  });

  it("trims an edit and repositions the record", async () => {
    const edited = faqItem("b", 2, { question: "Edited", version: 4 });
    updateFaqApi.mockResolvedValueOnce(edited);
    queueLists(
      [faqItem("a", 1), edited, faqItem("c", 3)],
      [edited, faqItem("a", 2), faqItem("c", 3)],
    );

    const result = await updateFaqItem(
      "b",
      {
        question: "  Edited  ",
        answer: "  Answer  ",
        category: "Collection",
        order: 1,
      },
      3,
    );

    // The version the form was opened at, not the one the list now holds.
    expect(updateFaqApi).toHaveBeenNthCalledWith(1, "b", {
      question: "Edited",
      answer: "Answer",
      category: "Collection",
      version: 3,
    });
    expect(orderPatches()).toEqual([
      ["b", 1],
      ["a", 2],
    ]);
    expect(result.ok).toBe(true);
  });

  /**
   * The finding this covers: two admins with the same FAQ open, the second
   * saving a changed question over an answer they read before the first
   * admin's save landed. The `version` precondition is what turns that from a
   * silent overwrite into a refusal the admin can see.
   */
  it("reports the backend's conflict when the FAQ moved on since the form opened", async () => {
    updateFaqApi.mockRejectedValueOnce(
      new Error("FAQ was updated by another user."),
    );
    // The resync brings back the other admin's version, which is what the
    // screen must show — while the rejected edit stays unsaved.
    const theirs = faqItem("b", 2, { answer: "Their answer", version: 4 });
    queueLists([faqItem("a", 1), theirs]);

    const result = await updateFaqItem(
      "b",
      {
        question: "My question",
        answer: "The answer as it was",
        category: "General",
        order: 2,
      },
      3,
    );

    expect(result).toMatchObject({
      ok: false,
      error: "FAQ was updated by another user.",
    });
    expect(result.faqs).toEqual([faqItem("a", 1), theirs]);
    // Nothing was written: no order patches followed the rejected edit.
    expect(orderPatches()).toEqual([]);
  });

  /**
   * And the retry: `FaqManagement` keeps passing the version the form opened
   * at, so clicking Save again after a conflict is rejected the same way
   * rather than sailing through on the version the resync just adopted.
   */
  it("keeps rejecting a retry that still carries the stale version", async () => {
    updateFaqApi.mockRejectedValue(
      new Error("FAQ was updated by another user."),
    );
    queueLists([faqItem("b", 1, { version: 4 })]);

    const values = {
      question: "My question",
      answer: "The answer as it was",
      category: "General" as const,
      order: 1,
    };

    await updateFaqItem("b", values, 3);
    const retry = await updateFaqItem("b", values, 3);

    expect(retry.ok).toBe(false);
    expect(updateFaqApi).toHaveBeenLastCalledWith(
      "b",
      expect.objectContaining({ version: 3 }),
    );
  });
});
