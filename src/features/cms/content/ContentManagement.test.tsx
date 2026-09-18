// @vitest-environment jsdom

import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { CmsContent } from "./types/content.type";
import ContentManagement from "./ContentManagement";

vi.mock("next/link", () => ({
  default: ({ children, href, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const getContentItems = vi.fn();
const removeContentItem = vi.fn();

vi.mock("./data/contentStore", () => ({
  getContentItems: (...args: unknown[]) => getContentItems(...args),
  removeContentItem: (...args: unknown[]) => removeContentItem(...args),
}));

const content: CmsContent = {
  id: "11111111-1111-1111-1111-111111111111",
  type: "page",
  page: "home",
  section: "hero",
  sectionKey: "hero",
  title: "Hero",
  heading: "Welcome",
  body: "",
  status: "published",
  updatedAt: "2026-01-01",
  version: 1,
};

describe("ContentManagement", () => {
  afterEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it("does not render stray merge artifacts in the list summary", async () => {
    getContentItems.mockResolvedValue([content]);

    render(<ContentManagement />);

    await waitFor(() => {
      expect(screen.getByText(/Showing .* content items/i)).toBeTruthy();
    });

    expect(screen.queryByText("updateMediaItems,")).toBeNull();
  });

  it("shows an explicit error state with a retry action instead of stale mock content when the initial load fails", async () => {
    getContentItems.mockRejectedValueOnce(new Error("Network unavailable"));

    render(<ContentManagement />);

    await screen.findByText(/couldn.t load website content/i);
    expect(screen.getByText("Network unavailable")).toBeTruthy();

    // Seeded/mock content must not be shown as if it were live data.
    expect(screen.queryByText(/Showing .* content items/i)).toBeNull();

    getContentItems.mockResolvedValueOnce([content]);
    fireEvent.click(screen.getByRole("button", { name: /retry/i }));

    await waitFor(() => {
      expect(screen.getByText(/Showing .* content items/i)).toBeTruthy();
    });
    expect(
      screen.queryByText(/couldn.t load website content/i),
    ).not.toBeInTheDocument();
  });

  it("deletes content through the card's delete action after confirmation", async () => {
    getContentItems.mockResolvedValue([content]);
    removeContentItem.mockResolvedValue({
      contents: [],
      deleted: true,
      saved: true,
    });

    render(<ContentManagement />);

    await screen.findByText("Hero");

    fireEvent.click(
      screen.getByRole("button", { name: /delete content: hero/i }),
    );

    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: /^delete$/i }));

    // The version this row was loaded at travels with the delete, so the
    // backend can refuse it if another admin saved the section since.
    await waitFor(() =>
      expect(removeContentItem).toHaveBeenCalledWith(
        content.id,
        content.version,
      ),
    );
    await waitFor(() => expect(screen.queryByText("Hero")).toBeNull());
  });

  // The finding this covers: the DELETE used to carry no version, so a
  // confirm from a stale list destroyed whatever had been saved since. The
  // backend now rejects it, and the screen shows that reason rather than the
  // generic "try again" — retrying would only fail the same way.
  it("shows the backend's reason when a stale delete is rejected as a conflict", async () => {
    getContentItems.mockResolvedValue([content]);
    removeContentItem.mockResolvedValue({
      contents: [content],
      deleted: false,
      saved: false,
      conflict: true,
      error: "Refresh before deleting it.",
    });

    render(<ContentManagement />);

    await screen.findByText("Hero");
    fireEvent.click(
      screen.getByRole("button", { name: /delete content: hero/i }),
    );
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: /^delete$/i }));

    await waitFor(() =>
      expect(screen.getByText("Refresh before deleting it.")).toBeTruthy(),
    );
  });

  it("ignores a second confirm click while the delete request is in flight", async () => {
    getContentItems.mockResolvedValue([content]);
    let resolveRemoval: (value: {
      contents: CmsContent[];
      deleted: boolean;
      saved: boolean;
    }) => void = () => {};
    removeContentItem.mockReturnValue(
      new Promise((resolve) => {
        resolveRemoval = resolve;
      }),
    );

    render(<ContentManagement />);

    await screen.findByText("Hero");

    fireEvent.click(
      screen.getByRole("button", { name: /delete content: hero/i }),
    );

    const dialog = await screen.findByRole("dialog");
    const deleteButton = within(dialog).getByRole("button", {
      name: /delete/i,
    });
    fireEvent.click(deleteButton);
    fireEvent.click(deleteButton);

    resolveRemoval({ contents: [], deleted: true, saved: true });

    await waitFor(() => expect(screen.queryByText("Hero")).toBeNull());
    expect(removeContentItem).toHaveBeenCalledTimes(1);
  });

  it("shows an error and keeps the item when deletion fails", async () => {
    getContentItems.mockResolvedValue([content]);
    removeContentItem.mockResolvedValue({
      contents: [content],
      deleted: false,
      saved: false,
    });

    render(<ContentManagement />);

    await screen.findByText("Hero");

    fireEvent.click(
      screen.getByRole("button", { name: /delete content: hero/i }),
    );

    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: /^delete$/i }));

    await screen.findByText(/we could not delete that content item/i);
    expect(screen.getByText("Hero")).toBeTruthy();
  });

  /**
   * Upgrade path: an admin on the released build saved content into this
   * browser's localStorage, and the screen now reads the backend instead.
   * Their work has to stay reachable rather than silently disappear behind an
   * empty backend list.
   */
  describe("content left in this browser by the released build", () => {
    const legacyBlob = JSON.stringify({
      version: 4,
      items: [
        {
          id: "CONTENT-001",
          type: "page",
          page: "home",
          section: "Hero / Banner",
          sectionKey: "hero",
          title: "Hero",
          heading: "Copy the admin wrote before the upgrade",
          body: "",
          status: "published",
          updatedAt: "2026-01-01",
          version: 3,
          fields: { title: "Copy the admin wrote before the upgrade" },
        },
      ],
    });

    it("offers to import it when the backend has nothing for that section", async () => {
      window.localStorage.setItem("smartbin-cms-content", legacyBlob);
      getContentItems.mockResolvedValue([]);

      render(<ContentManagement />);

      await screen.findByText(/1 content section saved in this browser/i);
      expect(
        screen.getByRole("button", { name: /import 1 content section/i }),
      ).toBeTruthy();
    });

    it("stops offering once dismissed, without discarding the stored records", async () => {
      window.localStorage.setItem("smartbin-cms-content", legacyBlob);
      getContentItems.mockResolvedValue([]);

      render(<ContentManagement />);

      await screen.findByText(/1 content section saved in this browser/i);
      fireEvent.click(screen.getByRole("button", { name: /ask again/i }));

      await waitFor(() => {
        expect(screen.queryByText(/saved in this browser/i)).toBeNull();
      });
      expect(window.localStorage.getItem("smartbin-cms-content")).toBe(
        legacyBlob,
      );
    });

    it("stays quiet once the backend already holds that section", async () => {
      window.localStorage.setItem("smartbin-cms-content", legacyBlob);
      getContentItems.mockResolvedValue([content]);

      render(<ContentManagement />);

      await screen.findByText("Hero");
      expect(screen.queryByText(/saved in this browser/i)).toBeNull();
    });
  });
});
