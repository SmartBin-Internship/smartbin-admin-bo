// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";

import { mockContents } from "./mockContents";
import {
  getContentItems,
  migrateMediaUrlToReferenceInContent,
  removeMediaReferenceFromContent,
  restoreContentSnapshot,
  saveContentItems,
  upsertContent,
} from "./contentStore";

describe("contentStore", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it("falls back to seeded content when localStorage writes fail", async () => {
    vi.spyOn(window.localStorage.__proto__, "setItem").mockImplementation(
      () => {
        throw new Error("storage unavailable");
      },
    );

    await expect(
      upsertContent({
        ...mockContents[0],
        id: "CONTENT-TEST",
      }),
    ).resolves.toBe(false);
  });

  it("returns seeded content when nothing is stored", () => {
    expect(getContentItems().length).toBeGreaterThan(0);
  });

  it("returns stored content when localStorage has valid JSON", () => {
    const stored = [{ ...mockContents[0], id: "CONTENT-STORED" }];
    window.localStorage.setItem("smartbin-cms-content", JSON.stringify(stored));

    expect(getContentItems()).toEqual(stored);
  });

  it("rejects stale writes when the content version changed", () => {
    const original = { ...mockContents[0], id: "CONTENT-STALE" };
    window.localStorage.setItem(
      "smartbin-cms-content",
      JSON.stringify([original]),
    );
    window.localStorage.setItem("smartbin-cms-content-version", "7");

    const updated = { ...original, title: "New title" };

    expect(saveContentItems([updated], 6)).toBe(false);
    expect(getContentItems()[0].title).toBe(original.title);
  });

  it("normalizes missing type fields without requiring a language field", () => {
    window.localStorage.setItem(
      "smartbin-cms-content",
      JSON.stringify([
        {
          ...mockContents[0],
          id: "CONTENT-LEGACY",
          type: undefined,
        },
      ]),
    );

    expect(getContentItems()[0]).toMatchObject({
      id: "CONTENT-LEGACY",
      type: "page",
    });
    expect("language" in getContentItems()[0]).toBe(false);
  });

  it("falls back to seeded content when stored JSON is invalid", () => {
    window.localStorage.setItem("smartbin-cms-content", "{not-json");

    expect(getContentItems()).toEqual(mockContents);
  });

  it("updates an existing content item", async () => {
    const existing = { ...mockContents[0], title: "Updated title" };
    window.localStorage.setItem(
      "smartbin-cms-content",
      JSON.stringify([existing]),
    );

    await expect(
      upsertContent({
        ...existing,
        title: "Saved title",
      }),
    ).resolves.toBe(true);

    expect(getContentItems()[0].title).toBe("Saved title");
  });

  it("adds a new content item", async () => {
    window.localStorage.setItem(
      "smartbin-cms-content",
      JSON.stringify(mockContents),
    );

    await expect(
      upsertContent({
        ...mockContents[0],
        id: "CONTENT-NEW",
      }),
    ).resolves.toBe(true);

    expect(getContentItems()[0].id).toBe("CONTENT-NEW");
  });

  it("migrates legacy image URLs to media references", async () => {
    const content = {
      ...mockContents[0],
      id: "CONTENT-URL",
      image: "https://cdn.example.com/hero.png",
      imageUrl: "https://cdn.example.com/hero.png",
    };
    window.localStorage.setItem(
      "smartbin-cms-content",
      JSON.stringify([content]),
    );

    await expect(
      migrateMediaUrlToReferenceInContent(
        "https://cdn.example.com/hero.png",
        "MEDIA-123",
      ),
    ).resolves.toBe(true);

    expect(getContentItems()[0]).toMatchObject({
      id: "CONTENT-URL",
      image: "media:MEDIA-123",
      imageUrl: "media:MEDIA-123",
    });
  });

  it("removes deleted media references from content items", async () => {
    const content = {
      ...mockContents[0],
      id: "CONTENT-MEDIA",
      image: "media:MEDIA-123",
      imageUrl: "media:MEDIA-123",
    };
    window.localStorage.setItem(
      "smartbin-cms-content",
      JSON.stringify([content]),
    );

    await expect(
      removeMediaReferenceFromContent(
        "MEDIA-123",
        "https://cdn.example.com/hero.png",
      ),
    ).resolves.toBe(true);

    expect(getContentItems()[0]).toMatchObject({
      id: "CONTENT-MEDIA",
      image: "",
      imageUrl: "",
    });
  });

  it("restores content snapshots after a failed media mutation", async () => {
    const snapshot = {
      ...mockContents[0],
      id: "CONTENT-RESTORE",
      image: "https://cdn.example.com/hero.png",
      imageUrl: "https://cdn.example.com/hero.png",
    };
    window.localStorage.setItem(
      "smartbin-cms-content",
      JSON.stringify([
        {
          ...snapshot,
          image: "media:MEDIA-123",
          imageUrl: "media:MEDIA-123",
        },
      ]),
    );

    await expect(
      restoreContentSnapshot(
        [snapshot],
        "MEDIA-123",
        "https://cdn.example.com/hero.png",
      ),
    ).resolves.toBe(true);

    expect(getContentItems()[0]).toMatchObject({
      id: "CONTENT-RESTORE",
      image: "https://cdn.example.com/hero.png",
      imageUrl: "https://cdn.example.com/hero.png",
    });
  });
  it("rejects stale content writes when the stored record already moved forward", () => {
    const original = {
      ...mockContents[0],
      id: "CONTENT-CONCURRENT",
      title: "Original title",
    };

    window.localStorage.setItem(
      "smartbin-cms-content",
      JSON.stringify({ version: 7, items: [original] }),
    );

    const updated = { ...original, title: "Stale title" };

    expect(saveContentItems([updated], 6)).toBe(false);
    expect(getContentItems()[0].title).toBe("Original title");
  });
});
