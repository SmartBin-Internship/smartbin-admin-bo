// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";

import { mockContents } from "./mockContents";
import { getContentItems, upsertContent } from "./contentStore";

describe("contentStore", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it("falls back to seeded content when localStorage writes fail", () => {
    vi.spyOn(window.localStorage.__proto__, "setItem").mockImplementation(
      () => {
        throw new Error("storage unavailable");
      },
    );

    expect(
      upsertContent({
        ...mockContents[0],
        id: "CONTENT-TEST",
      }),
    ).toBe(false);
  });

  it("returns seeded content when nothing is stored", () => {
    expect(getContentItems().length).toBeGreaterThan(0);
  });

  it("returns stored content when localStorage has valid JSON", () => {
    const stored = [{ ...mockContents[0], id: "CONTENT-STORED" }];
    window.localStorage.setItem("smartbin-cms-content", JSON.stringify(stored));

    expect(getContentItems()).toEqual(stored);
  });

  it("falls back to seeded content when stored JSON is invalid", () => {
    window.localStorage.setItem("smartbin-cms-content", "{not-json");

    expect(getContentItems()).toEqual(mockContents);
  });

  it("updates an existing content item", () => {
    const existing = { ...mockContents[0], title: "Updated title" };
    window.localStorage.setItem(
      "smartbin-cms-content",
      JSON.stringify([existing]),
    );

    expect(
      upsertContent({
        ...existing,
        title: "Saved title",
      }),
    ).toBe(true);

    expect(getContentItems()[0].title).toBe("Saved title");
  });

  it("adds a new content item", () => {
    window.localStorage.setItem(
      "smartbin-cms-content",
      JSON.stringify(mockContents),
    );

    expect(
      upsertContent({
        ...mockContents[0],
        id: "CONTENT-NEW",
      }),
    ).toBe(true);

    expect(getContentItems()[0].id).toBe("CONTENT-NEW");
  });
});
