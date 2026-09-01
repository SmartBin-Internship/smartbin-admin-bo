import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  getMediaItems,
  getSerializedMediaSize,
  saveMediaItems,
  syncContentMediaUsage,
  syncProductMediaUsage,
  updateMediaItems,
} from "./mediaStore";
import type { MediaItem } from "../types/media.types";

const mediaItem = (id: string): MediaItem => ({
  id,
  name: `${id}.png`,
  url: `https://example.com/${id}.png`,
  mimeType: "image/png",
  size: 100,
  uploadedAt: "2026-01-01",
  usedBy: [],
});

describe("mediaStore", () => {
  beforeEach(() => {
    const values = new Map<string, string>();
    let lockTail = Promise.resolve();

    vi.stubGlobal("window", {
      localStorage: {
        clear: () => values.clear(),
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => values.set(key, value),
        removeItem: (key: string) => values.delete(key),
      },
    });
    vi.stubGlobal("navigator", {
      locks: {
        request: async <T>(_name: string, callback: () => Promise<T> | T) => {
          const previous = lockTail;
          let release!: () => void;
          lockTail = new Promise<void>((resolve) => {
            release = resolve;
          });

          await previous;
          try {
            return await callback();
          } finally {
            release();
          }
        },
      },
    });
  });

  it("applies a mutation to the latest stored media", async () => {
    const first = mediaItem("first");
    const second = mediaItem("second");
    const third = mediaItem("third");

    expect(saveMediaItems([first])).toBe(true);
    const staleSnapshot = getMediaItems();
    expect(saveMediaItems([second, ...staleSnapshot])).toBe(true);

    await expect(
      updateMediaItems((latest) => [third, ...latest]),
    ).resolves.toBe(true);
    expect(getMediaItems().map((item) => item.id)).toEqual([
      "third",
      "second",
      "first",
    ]);
  });

  it("serializes overlapping writes so one tab cannot clobber another", async () => {
    const first = mediaItem("first");
    const second = mediaItem("second");
    const third = mediaItem("third");

    expect(saveMediaItems([first])).toBe(true);

    const firstWriteReady = vi.fn();
    const allowFirstWrite = vi.fn();

    const firstWrite = updateMediaItems(async (latest) => {
      firstWriteReady();
      await new Promise<void>((resolve) => {
        allowFirstWrite.mockImplementationOnce(resolve);
      });
      return [second, ...latest];
    });

    await vi.waitFor(() => {
      expect(firstWriteReady).toHaveBeenCalledTimes(1);
    });

    const secondWrite = updateMediaItems(async (latest) => [third, ...latest]);
    allowFirstWrite();

    expect(await firstWrite).toBe(true);
    expect(await secondWrite).toBe(true);
    expect(getMediaItems().map((item) => item.id)).toEqual([
      "third",
      "second",
      "first",
    ]);
  });

  it("syncs product usage through the guarded update path", async () => {
    const first = mediaItem("first");
    const second = mediaItem("second");

    expect(saveMediaItems([first, second])).toBe(true);

    const directUsage = await syncProductMediaUsage(
      "product-1",
      "SmartBin Pro",
      ["media:first"],
    );

    expect(directUsage).toBe(true);
    expect(getMediaItems().find((item) => item.id === "first")?.usedBy).toEqual(
      [
        {
          id: "product:product-1",
          label: "SmartBin Pro",
          module: "product",
        },
      ],
    );
    expect(
      getMediaItems().find((item) => item.id === "second")?.usedBy,
    ).toEqual([]);
  });

  it("keeps seeded media usage when a product still references the raw url", async () => {
    const first = mediaItem("first");
    const second = mediaItem("second");

    expect(saveMediaItems([first, second])).toBe(true);

    await expect(
      syncProductMediaUsage("product-1", "SmartBin Pro", [first.url]),
    ).resolves.toBe(true);

    expect(getMediaItems().find((item) => item.id === "first")?.usedBy).toEqual(
      [
        {
          id: "product:product-1",
          label: "SmartBin Pro",
          module: "product",
        },
      ],
    );
    expect(
      getMediaItems().find((item) => item.id === "second")?.usedBy,
    ).toEqual([]);
  });

  it("keeps seeded media usage when content still references the raw url", async () => {
    const first = mediaItem("first");
    const second = mediaItem("second");

    expect(saveMediaItems([first, second])).toBe(true);

    await expect(
      syncContentMediaUsage("content-1", "Legacy content", first.url),
    ).resolves.toBe(true);

    expect(getMediaItems().find((item) => item.id === "first")?.usedBy).toEqual(
      [
        {
          id: "content:content-1",
          label: "Legacy content",
          module: "content",
        },
      ],
    );
    expect(
      getMediaItems().find((item) => item.id === "second")?.usedBy,
    ).toEqual([]);
  });

  it("holds the fallback lock until the async update finishes", async () => {
    vi.stubGlobal("navigator", {});

    const first = mediaItem("first");
    expect(saveMediaItems([first])).toBe(true);

    let resolveUpdate!: () => void;
    const updateStarted = vi.fn();
    const updateFinished = vi.fn();

    const mutation = updateMediaItems(async (latest) => {
      updateStarted();
      await new Promise<void>((resolve) => {
        resolveUpdate = resolve;
      });
      updateFinished();
      return latest;
    });

    await vi.waitFor(() => {
      expect(updateStarted).toHaveBeenCalledTimes(1);
    });

    expect(
      window.localStorage.getItem("smartbin-cms-media-lock"),
    ).not.toBeNull();

    resolveUpdate();
    expect(await mutation).toBe(true);
    expect(updateFinished).toHaveBeenCalledTimes(1);
    expect(window.localStorage.getItem("smartbin-cms-media-lock")).toBeNull();
  });

  it("retries when a fallback writer saves during an async update", async () => {
    vi.stubGlobal("navigator", {});

    const first = mediaItem("first");
    const second = mediaItem("second");
    const third = mediaItem("third");

    expect(saveMediaItems([first])).toBe(true);

    let releaseFirstUpdate!: () => void;
    let isFirstUpdateAttempt = true;
    const firstUpdateStarted = vi.fn();

    const firstWrite = updateMediaItems(async (latest) => {
      firstUpdateStarted();
      if (isFirstUpdateAttempt) {
        isFirstUpdateAttempt = false;
        await new Promise<void>((resolve) => {
          releaseFirstUpdate = resolve;
        });
      }
      return [second, ...latest];
    });

    await vi.waitFor(() => {
      expect(firstUpdateStarted).toHaveBeenCalledTimes(1);
    });

    expect(saveMediaItems([third, ...getMediaItems()])).toBe(true);
    releaseFirstUpdate();

    expect(await firstWrite).toBe(true);
    expect(getMediaItems().map((item) => item.id)).toEqual([
      "second",
      "third",
      "first",
    ]);
  });

  it("measures the serialized media payload", () => {
    const media = [
      {
        ...mediaItem("first"),
        url: `data:image/png;base64,${"a".repeat(1_000)}`,
      },
    ];

    expect(getSerializedMediaSize(media)).toBeGreaterThan(media[0].size);
  });
});
