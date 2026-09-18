// @vitest-environment jsdom

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import FaqManagement from "./FaqManagement";
import type { CmsFaq } from "./types/faq.types";

const listFaqsApi = vi.fn();
const createFaqApi = vi.fn();
const updateFaqApi = vi.fn();
const deleteFaqApi = vi.fn();

vi.mock("@/services/cms.service", () => ({
  listFaqsApi: (...args: unknown[]) => listFaqsApi(...args),
  createFaqApi: (...args: unknown[]) => createFaqApi(...args),
  updateFaqApi: (...args: unknown[]) => updateFaqApi(...args),
  deleteFaqApi: (...args: unknown[]) => deleteFaqApi(...args),
  formatCmsUpdatedAt: (value: string) => (value ? value.slice(0, 10) : ""),
}));

vi.mock("next/link", () => ({
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

afterEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
});

const FAQ_ID = "cccccccc-cccc-cccc-cccc-cccccccccccc";

const faq = (overrides: Partial<CmsFaq> & { id: string }): CmsFaq => ({
  order: 1,
  question: `Question ${overrides.id}`,
  answer: "Answer",
  category: "General",
  status: "draft",
  updatedAt: "2026-09-01T00:00:00.000Z",
  version: 1,
  ...overrides,
});

function doubleClick(element: HTMLElement) {
  act(() => {
    element.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    element.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}

describe("FaqManagement", () => {
  it("lists the backend's FAQs instead of a browser-local seed", async () => {
    listFaqsApi.mockResolvedValue([
      faq({ id: FAQ_ID, question: "How do I empty a bin?" }),
    ]);

    render(<FaqManagement />);

    await screen.findAllByText("How do I empty a bin?");
    expect(listFaqsApi).toHaveBeenCalled();
  });

  it("publishes through the backend and adopts the list it reports back", async () => {
    listFaqsApi
      .mockResolvedValueOnce([faq({ id: FAQ_ID, question: "Live soon" })])
      .mockResolvedValue([
        faq({ id: FAQ_ID, question: "Live soon", status: "published" }),
      ]);
    updateFaqApi.mockResolvedValue(
      faq({ id: FAQ_ID, question: "Live soon", status: "published" }),
    );

    render(<FaqManagement />);
    await screen.findAllByText("Live soon");

    fireEvent.click(screen.getAllByLabelText("Publish FAQ: Live soon")[0]);
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(
      Array.from(dialog.querySelectorAll("button")).find(
        (button) => button.textContent === "Publish",
      )!,
    );

    await waitFor(() =>
      expect(updateFaqApi).toHaveBeenCalledWith(FAQ_ID, {
        status: "published",
        version: 1,
      }),
    );
    await waitFor(() =>
      expect(screen.getAllByText("Published").length).toBeGreaterThan(0),
    );
  });

  /**
   * The backend refuses to delete a FAQ that CMS content still features, so
   * a published page is never left pointing at a record that has gone. That
   * refusal is the admin's only cue to go and unpick it first, so it has to
   * reach the screen verbatim rather than as "please try again".
   */
  it("shows the backend's refusal to delete a featured FAQ", async () => {
    listFaqsApi.mockResolvedValue([faq({ id: FAQ_ID, question: "Featured" })]);
    deleteFaqApi.mockRejectedValue(
      new Error(
        `FAQ '${FAQ_ID}' is still featured by CMS content and cannot be deleted.`,
      ),
    );

    render(<FaqManagement />);
    await screen.findAllByText("Featured");

    fireEvent.click(screen.getAllByLabelText("Delete FAQ: Featured")[0]);
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(
      Array.from(dialog.querySelectorAll("button")).find(
        (button) => button.textContent === "Delete",
      )!,
    );

    await screen.findByText(
      `FAQ '${FAQ_ID}' is still featured by CMS content and cannot be deleted.`,
    );
  });

  it("issues one DELETE when the confirm is double-clicked", async () => {
    listFaqsApi.mockResolvedValue([faq({ id: FAQ_ID, question: "Doomed" })]);
    deleteFaqApi.mockResolvedValue(undefined);

    render(<FaqManagement />);
    await screen.findAllByText("Doomed");

    fireEvent.click(screen.getAllByLabelText("Delete FAQ: Doomed")[0]);
    const dialog = await screen.findByRole("dialog");
    doubleClick(
      Array.from(dialog.querySelectorAll("button")).find(
        (button) => button.textContent === "Delete",
      )!,
    );

    await waitFor(() => expect(deleteFaqApi).toHaveBeenCalledTimes(1));
    expect(deleteFaqApi).toHaveBeenCalledWith(FAQ_ID, 1);
  });

  /**
   * The finding this covers: two admins with the same FAQ open. The save
   * carries the version the *form* was opened at, so the backend can refuse a
   * write built on text the other admin has already replaced — and refuse it
   * again on a retry, since a failed save resyncs the list but deliberately
   * does not adopt the newer version into the open form.
   */
  it("keeps sending the version the form opened at, conflict and retry alike", async () => {
    listFaqsApi
      .mockResolvedValueOnce([
        faq({ id: FAQ_ID, question: "Original", version: 3 }),
      ])
      // Every read after the rejected save reports the other admin's record.
      .mockResolvedValue([faq({ id: FAQ_ID, question: "Theirs", version: 4 })]);
    updateFaqApi.mockRejectedValue(
      new Error("FAQ was updated by another user."),
    );

    render(<FaqManagement />);
    await screen.findAllByText("Original");

    fireEvent.click(screen.getAllByLabelText("Edit FAQ: Original")[0]);
    const form = await screen.findByRole("dialog");
    const save = Array.from(form.querySelectorAll("button")).find((button) =>
      /save/i.test(button.textContent ?? ""),
    )!;

    fireEvent.click(save);
    // The backend's reason shows in both the page banner and the open
    // dialog's alert, so match all of them rather than insisting on one.
    await screen.findAllByText("FAQ was updated by another user.");

    fireEvent.click(save);
    await waitFor(() => expect(updateFaqApi).toHaveBeenCalledTimes(2));
    for (const [, payload] of updateFaqApi.mock.calls) {
      expect(payload).toMatchObject({ version: 3 });
    }
  });

  /**
   * Upgrade path: FAQs the released build saved into this browser's
   * localStorage, now that the screen reads `/cms/faqs` instead.
   */
  describe("FAQs left in this browser by the released build", () => {
    const legacyBlob = JSON.stringify({
      version: 2,
      items: [
        {
          id: "FAQ-001",
          order: 1,
          question: "Written before the upgrade?",
          answer: "Yes, and still only in this browser.",
          category: "General",
          status: "published",
          updatedAt: "2026-01-01",
        },
      ],
    });

    it("imports them as drafts and keeps the stored copy", async () => {
      window.localStorage.setItem("smartbin-cms-faqs", legacyBlob);
      listFaqsApi.mockResolvedValue([]);
      createFaqApi.mockResolvedValue(
        faq({ id: FAQ_ID, question: "Written before the upgrade?" }),
      );

      render(<FaqManagement />);

      await screen.findByText(/1 FAQ saved in this browser/i);
      fireEvent.click(screen.getByRole("button", { name: /^import 1 FAQ$/i }));

      await waitFor(() => expect(createFaqApi).toHaveBeenCalledTimes(1));
      expect(createFaqApi).toHaveBeenCalledWith({
        question: "Written before the upgrade?",
        answer: "Yes, and still only in this browser.",
        category: "General",
        order: 1,
        status: "draft",
      });

      await screen.findByText(/imported 1 FAQ as drafts/i);
      expect(window.localStorage.getItem("smartbin-cms-faqs")).toBe(legacyBlob);
    });

    it("stays quiet when the backend already has that question", async () => {
      window.localStorage.setItem("smartbin-cms-faqs", legacyBlob);
      listFaqsApi.mockResolvedValue([
        faq({ id: FAQ_ID, question: "Written before the upgrade?" }),
      ]);

      render(<FaqManagement />);

      await screen.findAllByText("Written before the upgrade?");
      expect(screen.queryByText(/saved in this browser/i)).toBeNull();
      expect(createFaqApi).not.toHaveBeenCalled();
    });
  });
});
