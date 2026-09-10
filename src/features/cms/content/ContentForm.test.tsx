// @vitest-environment jsdom

import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";

import { mockContents } from "./data/mockContents";
import { restoreContentItemIfUnchanged } from "./data/contentStore";
import ContentForm from "./ContentForm";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("next/image", () => ({
  default: () => null,
}));

vi.mock("./ContentPreview", () => ({
  default: ({ content }: { content: { image?: string } }) => (
    <div data-testid="preview-image">{content.image ?? ""}</div>
  ),
}));

vi.mock("../media/components/MediaPicker", () => ({
  default: () => null,
}));

vi.mock("../shared/DeleteConfirmDialog", () => ({
  default: () => null,
}));

describe("ContentForm", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it("reconciles a delayed content storage event for a legacy image URL", async () => {
    const content = {
      ...mockContents[0],
      id: "CONTENT-STORAGE-EVENT",
      image: "https://cdn.example.com/legacy.png",
      imageUrl: "https://cdn.example.com/legacy.png",
    };
    const nextContent = { ...content, image: "", imageUrl: "" };

    window.localStorage.setItem(
      "smartbin-cms-content",
      JSON.stringify([content]),
    );
    render(<ContentForm mode="edit" contentId={content.id} />);

    await waitFor(
      () =>
        expect(screen.getByTestId("preview-image").textContent).toBe(
          content.image,
        ),
      { timeout: 3000 },
    );

    window.localStorage.setItem(
      "smartbin-cms-content",
      JSON.stringify([nextContent]),
    );
    window.dispatchEvent(
      new StorageEvent("storage", {
        key: "smartbin-cms-content",
        oldValue: JSON.stringify([content]),
        newValue: JSON.stringify([nextContent]),
      }),
    );

    await waitFor(
      () => expect(screen.getByTestId("preview-image").textContent).toBe(""),
      { timeout: 3000 },
    );
  });

  it("rolls back only the affected content item and preserves unrelated updates", async () => {
    const staleItem = {
      ...mockContents[0],
      id: "CONTENT-ROLLBACK-ONLY",
      title: "Old title",
      section: "Old section",
      heading: "Old heading",
      body: "Old body",
      updatedAt: "2024-01-01",
    };
    const latestItem = {
      ...staleItem,
      title: "New title",
      section: "New section",
      heading: "New heading",
      body: "New body",
      updatedAt: "2024-01-02",
    };
    const unrelatedItem = {
      ...mockContents[1],
      id: "CONTENT-OTHER-TAB",
      title: "Unrelated updated by another tab",
      section: "Shared section",
      heading: "Another heading",
      body: "Another body",
      updatedAt: "2024-01-03",
    };

    window.localStorage.setItem(
      "smartbin-cms-content",
      JSON.stringify([latestItem, unrelatedItem]),
    );

    const rolledBack = await restoreContentItemIfUnchanged(
      staleItem.id,
      latestItem,
      staleItem,
    );

    expect(rolledBack).toBe(true);

    const stored = JSON.parse(
      window.localStorage.getItem("smartbin-cms-content") ?? "[]",
    );
    expect(stored).toEqual([staleItem, unrelatedItem]);
  });
});
