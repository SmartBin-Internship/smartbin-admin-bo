// @vitest-environment jsdom

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import FaqPicker from "./FaqPicker";
import type { CmsFaq } from "../types/faq.types";

const listFaqsApi = vi.fn();

vi.mock("@/services/cms.service", () => ({
  listFaqsApi: (...args: unknown[]) => listFaqsApi(...args),
  createFaqApi: vi.fn(),
  updateFaqApi: vi.fn(),
  deleteFaqApi: vi.fn(),
}));

afterEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
});

const LIVE_ID = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const DRAFT_ID = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";

const faq = (overrides: Partial<CmsFaq> & { id: string }): CmsFaq => ({
  order: 1,
  question: `Question ${overrides.id}`,
  answer: "Answer",
  category: "General",
  status: "published",
  updatedAt: "2026-09-01T00:00:00.000Z",
  version: 1,
  ...overrides,
});

describe("FaqPicker", () => {
  /**
   * The finding this covers: the picker used to read `getFaqItems()` out of
   * localStorage, so the ids it handed back — and which the Home editor then
   * persisted into shared CMS content — existed only in the saving admin's
   * browser. Anyone else, and the public site, could not resolve them.
   */
  it("offers the backend's published FAQs, ignoring anything left in browser storage", async () => {
    window.localStorage.setItem(
      "smartbin-cms-faqs",
      JSON.stringify({
        version: 1,
        items: [faq({ id: "faq-localonly", question: "Only in this browser" })],
      }),
    );
    listFaqsApi.mockResolvedValue([
      faq({ id: LIVE_ID, question: "Shared question", order: 2 }),
      faq({ id: DRAFT_ID, question: "Not ready yet", status: "draft" }),
    ]);

    const onSelectMany = vi.fn();
    render(<FaqPicker open onClose={vi.fn()} onSelectMany={onSelectMany} />);

    await screen.findByText("Shared question");
    expect(listFaqsApi).toHaveBeenCalled();
    // A browser-local record is not a shared one, so it must not be offerable.
    expect(screen.queryByText("Only in this browser")).toBeNull();
    // Nor is an unpublished one, which visitors would never see.
    expect(screen.queryByText("Not ready yet")).toBeNull();

    fireEvent.click(screen.getByText("Shared question"));
    fireEvent.click(screen.getByText("Use 1 FAQ"));

    // The id handed to the editor is the backend's, which is what makes the
    // reference resolvable for every other admin and for the public site.
    expect(onSelectMany).toHaveBeenCalledWith([
      expect.objectContaining({ id: LIVE_ID }),
    ]);
  });

  it("preselects the ids already saved on the section", async () => {
    listFaqsApi.mockResolvedValue([
      faq({ id: LIVE_ID, question: "Shared question" }),
    ]);

    render(
      <FaqPicker
        open
        selectedIds={[LIVE_ID]}
        onClose={vi.fn()}
        onSelectMany={vi.fn()}
      />,
    );

    await screen.findByText("Shared question");
    await waitFor(() =>
      expect(screen.getByText("1 of 3 selected")).toBeTruthy(),
    );
  });

  it("reports the backend's reason when the library cannot be loaded", async () => {
    listFaqsApi.mockRejectedValue(
      new Error("Failed to load FAQs (status 403)"),
    );

    render(<FaqPicker open onClose={vi.fn()} onSelectMany={vi.fn()} />);

    await screen.findByText("Failed to load FAQs (status 403)");
  });
});
