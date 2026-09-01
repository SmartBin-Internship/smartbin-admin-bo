import { beforeEach, describe, expect, it, vi } from "vitest";

import { mockFaqs } from "./mockFaqs";
import { getFaqItems, saveFaqItems, updateFaqItems } from "./faqStore";
import type { CmsFaq } from "../types/faq.types";

const faqItem = (id: string, order: number): CmsFaq => ({
  id,
  order,
  question: `Question ${id}`,
  answer: `Answer ${id}`,
  category: "General",
  status: "draft",
  updatedAt: "2026-08-27",
});

describe("faqStore", () => {
  beforeEach(() => {
    const values = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        clear: () => values.clear(),
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => values.set(key, value),
        removeItem: (key: string) => values.delete(key),
      },
    });
  });

  it("falls back to seeded FAQs when storage is empty", () => {
    expect(getFaqItems()).toEqual(mockFaqs);
  });

  it("retries a stale write after another tab updates the data", async () => {
    const first = faqItem("first", 1);
    const second = faqItem("second", 2);
    const inserted = faqItem("inserted", 1);

    expect(saveFaqItems([first, second])).toBe(true);

    const updater = vi.fn((latest: CmsFaq[]) => {
      if (!latest.some((faq) => faq.id === inserted.id)) {
        saveFaqItems([inserted, ...latest]);
      }

      return [faqItem("new", latest.length + 1), ...latest];
    });

    const next = await updateFaqItems(updater);

    expect(next).not.toBeNull();
    expect(updater).toHaveBeenCalledTimes(2);
    expect(getFaqItems().map((faq) => faq.id)).toEqual([
      "inserted",
      "first",
      "second",
      "new",
    ]);
  });

  it("returns null when storage fails while acquiring the write lock", async () => {
    vi.spyOn(window.localStorage, "setItem").mockImplementation(() => {
      throw new Error("storage unavailable");
    });

    await expect(
      updateFaqItems((latestFaqs) => latestFaqs),
    ).resolves.toBeNull();
  });
});
