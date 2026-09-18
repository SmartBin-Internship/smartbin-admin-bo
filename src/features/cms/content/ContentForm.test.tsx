// @vitest-environment jsdom

import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { mockContents } from "./data/mockContents";
import type { CmsContent } from "./types/content.type";
import ContentForm from "./ContentForm";

const listContentApi = vi.fn();
const getContentApi = vi.fn();
const updateContentApi = vi.fn();
const createContentApi = vi.fn();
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
  // The guarded variant is exercised via `updateContentApi` in these tests —
  // the concurrency check itself is covered by cms.service.test.ts.
  updateContentApiGuarded: (id: string, content: unknown) =>
    updateContentApi(id, content),
  setContentStatusApi: vi.fn(),
  deleteContentApi: (...args: unknown[]) => deleteContentApi(...args),
}));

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

afterEach(() => {
  vi.clearAllMocks();
});

describe("ContentForm", () => {
  it("hydrates the editor from the backend content list", async () => {
    const content = {
      ...mockContents[0],
      id: "11111111-1111-1111-1111-111111111111",
      image: "https://cdn.example.com/legacy.png",
      imageUrl: "https://cdn.example.com/legacy.png",
    };
    listContentApi.mockResolvedValue([content]);

    render(<ContentForm mode="edit" contentId={content.id} />);

    await waitFor(
      () =>
        expect(screen.getByTestId("preview-image").textContent).toBe(
          content.image,
        ),
      { timeout: 3000 },
    );
  });

  it("shows a missing-content notice when the backend has no record for that id", async () => {
    listContentApi.mockResolvedValue([]);

    render(<ContentForm mode="edit" contentId="does-not-exist" />);

    await waitFor(() =>
      expect(
        screen.getByText("This content item could not be found."),
      ).toBeTruthy(),
    );
  });

  it("preserves an existing page record's title/heading/body on save when its page type has no section schema (e.g. a retired 'livemap' page)", async () => {
    // The backend still accepts a wider set of `page` values than this admin
    // UI's schema currently covers (see CmsPublishPage in smartbin-be) — a
    // record like this, saved before "livemap" was dropped from the schema,
    // must still round-trip its real content rather than being silently
    // collapsed to empty strings because no section schema matches it.
    const legacyContent: CmsContent = {
      id: "22222222-2222-2222-2222-222222222222",
      type: "page",
      title: "Live map header",
      page: "livemap" as CmsContent["page"],
      section: "header",
      sectionKey: "header",
      fields: {},
      heading: "Live status for all connected bins",
      body: "Tap a marker, list card, or filter to focus on a bin.",
      status: "published",
      updatedAt: "2026-01-01",
      version: 1,
      image: "",
      imageUrl: "",
    };
    listContentApi.mockResolvedValue([legacyContent]);
    updateContentApi.mockResolvedValue(legacyContent);

    render(<ContentForm mode="edit" contentId={legacyContent.id} />);

    await screen.findByDisplayValue("Live map header");

    // The structured per-section editor has no fields for an unknown page,
    // so it must not be shown for this record.
    expect(
      screen.queryByText("Choose a section to start editing its content."),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /save draft/i }));

    await waitFor(() => expect(updateContentApi).toHaveBeenCalled());

    const [, savedPayload] = updateContentApi.mock.calls[0] as [
      string,
      CmsContent,
    ];
    expect(savedPayload.title).toBe("Live map header");
    expect(savedPayload.heading).toBe("Live status for all connected bins");
    expect(savedPayload.body).toBe(
      "Tap a marker, list card, or filter to focus on a bin.",
    );
  });

  it("blocks saving a record whose page is schema-managed but whose section key the schema doesn't define, instead of overwriting it with empty values", async () => {
    // Sibling of the case above, one level down: the *page* is one the schema
    // covers, the *section* is not (retired from PAGE_CONTENT_SCHEMA, or
    // written by another client). The structured editor renders no fields for
    // it, so a save would derive heading/body from an empty field map and
    // wipe the stored copy — it has to be refused, not silently applied.
    const unknownSectionContent: CmsContent = {
      id: "33333333-3333-3333-3333-333333333333",
      type: "page",
      title: "Home — Banner",
      page: "home",
      section: "banner",
      sectionKey: "banner",
      fields: {},
      heading: "Smarter cities start with smarter waste management.",
      body: "Smart Waste. Smarter Cities.",
      status: "published",
      updatedAt: "2026-01-01",
      version: 1,
      image: "",
      imageUrl: "",
    };
    listContentApi.mockResolvedValue([unknownSectionContent]);

    render(<ContentForm mode="edit" contentId={unknownSectionContent.id} />);

    await screen.findByText(/no longer one this page defines/i);

    const saveDraft = screen.getByRole("button", { name: /save draft/i });
    expect(saveDraft).toBeDisabled();

    fireEvent.click(saveDraft);

    await waitFor(() => expect(listContentApi).toHaveBeenCalled());
    expect(updateContentApi).not.toHaveBeenCalled();
  });

  it("leaves sections that already have a record out of the create form's section picker", async () => {
    const homeHero: CmsContent = {
      id: "44444444-4444-4444-4444-444444444444",
      type: "page",
      title: "Home — Hero / Banner",
      page: "home",
      section: "Hero / Banner",
      sectionKey: "hero",
      fields: { title: "Smart Waste. Smarter Cities." },
      heading: "Smart Waste. Smarter Cities.",
      body: "",
      status: "published",
      updatedAt: "2026-01-01",
      version: 1,
      image: "",
      imageUrl: "",
    };
    listContentApi.mockResolvedValue([homeHero]);

    const { container } = render(<ContentForm mode="create" />);

    await waitFor(() => expect(listContentApi).toHaveBeenCalled());

    // The page control is labelled by a <span>, not a <label for=…>, so it's
    // reached by id rather than by label text.
    const pageSelect = container.querySelector("#content-page");
    fireEvent.change(pageSelect as HTMLSelectElement, {
      target: { value: "home" },
    });

    const sectionSelect = await screen.findByLabelText("Section");
    // Home already has a hero record, so offering it again would create a
    // second card for the same section.
    expect(
      within(sectionSelect).queryByRole("option", { name: "Hero / Banner" }),
    ).toBeNull();
    expect(
      within(sectionSelect).getByRole("option", { name: "Overview" }),
    ).toBeTruthy();
  });

  it("refuses to create a second record for a section another admin filled while the form was open", async () => {
    const homeHero: CmsContent = {
      id: "55555555-5555-5555-5555-555555555555",
      type: "page",
      title: "Home — Hero / Banner",
      page: "home",
      section: "Hero / Banner",
      sectionKey: "hero",
      fields: { title: "Smart Waste. Smarter Cities." },
      heading: "Smart Waste. Smarter Cities.",
      body: "",
      status: "published",
      updatedAt: "2026-01-01",
      version: 1,
      image: "",
      imageUrl: "",
    };
    // Empty when the form loads (so "Hero / Banner" is still offered), taken
    // by the time it saves — the picker's filter alone can't catch this.
    listContentApi.mockResolvedValueOnce([]);
    listContentApi.mockResolvedValue([homeHero]);

    const { container } = render(<ContentForm mode="create" />);

    await waitFor(() => expect(listContentApi).toHaveBeenCalled());

    fireEvent.change(
      container.querySelector("#content-page") as HTMLSelectElement,
      {
        target: { value: "home" },
      },
    );
    fireEvent.change(await screen.findByLabelText("Section"), {
      target: { value: "hero" },
    });
    fireEvent.change(await screen.findByLabelText(/Headline/), {
      target: { value: "Smarter cities start here." },
    });

    fireEvent.click(screen.getByRole("button", { name: /save draft/i }));

    await screen.findByText(/already has a "Hero \/ Banner" section/i);
    expect(createContentApi).not.toHaveBeenCalled();
  });

  // The pre-save check above runs before the POST it guards, so two admins
  // creating the same section at the same moment can both pass it. The
  // backend's unique (page, section) constraint rejects the loser with a 409;
  // what the form owes the admin is that reason, not a generic failure.
  it("surfaces the backend's rejection when the same section is created concurrently", async () => {
    listContentApi.mockResolvedValue([]);
    createContentApi.mockRejectedValue(
      new Error(
        "The 'home' page already has a 'hero' section. Refresh the content list and edit that section instead of adding a second one.",
      ),
    );

    const { container } = render(<ContentForm mode="create" />);

    await waitFor(() => expect(listContentApi).toHaveBeenCalled());

    fireEvent.change(
      container.querySelector("#content-page") as HTMLSelectElement,
      { target: { value: "home" } },
    );
    fireEvent.change(await screen.findByLabelText("Section"), {
      target: { value: "hero" },
    });
    fireEvent.change(await screen.findByLabelText(/Headline/), {
      target: { value: "Smarter cities start here." },
    });

    fireEvent.click(screen.getByRole("button", { name: /save draft/i }));

    await waitFor(() => expect(createContentApi).toHaveBeenCalled());
    await screen.findByText(
      /already has a 'hero' section\. Refresh the content list/i,
    );
  });

  /**
   * Sibling of the Home-page case in `HomePageForm.test.tsx`: a record on a
   * schema-managed page whose authored copy still sits on the legacy
   * `heading`/`body`/`image` slots, with no structured `fields` — the shape
   * `legacyCmsMigration` imports. The structured editor renders from `fields`
   * and the save derives the summary back from them, so without recovering
   * those slots first, opening and saving such a record would blank the copy.
   */
  it("recovers a pre-`fields` record's copy into the structured editor instead of blanking it on save", async () => {
    const migrated: CmsContent = {
      id: "33333333-3333-3333-3333-333333333333",
      type: "page",
      title: "About — What is Smart Bin?",
      page: "about",
      section: "What is Smart Bin?",
      sectionKey: "whatIs",
      // Imported from localStorage: nothing in `fields` yet.
      fields: {},
      heading: "Technology that keeps communities cleaner.",
      body: "Learn how Smart Bin technology improves waste management.",
      status: "draft",
      updatedAt: "2026-01-01",
      version: 4,
      image: "",
      imageUrl: "",
    };
    listContentApi.mockResolvedValue([migrated]);
    updateContentApi.mockResolvedValue(migrated);

    render(<ContentForm mode="edit" contentId={migrated.id} />);

    // The form opens on the admin's own copy, not on empty inputs.
    await screen.findByDisplayValue(
      "Technology that keeps communities cleaner.",
    );

    fireEvent.change(screen.getByLabelText(/Eyebrow/), {
      target: { value: "What is Smart Bin?" },
    });
    fireEvent.click(screen.getByRole("button", { name: /save draft/i }));

    await waitFor(() => expect(updateContentApi).toHaveBeenCalled());

    const [, savedPayload] = updateContentApi.mock.calls[0] as [
      string,
      CmsContent,
    ];
    expect(savedPayload.fields?.eyebrow).toBe("What is Smart Bin?");
    expect(savedPayload.fields?.title).toBe(
      "Technology that keeps communities cleaner.",
    );
    expect(savedPayload.heading).toBe(
      "Technology that keeps communities cleaner.",
    );
    expect(savedPayload.body).toBe(
      "Learn how Smart Bin technology improves waste management.",
    );
  });
});

// `restoreContentItemIfUnchanged` was tested here. It undid the sections a
// failed Home save had already created outside the transactional batch;
// creates now ride that transaction, so the backend rolls them back and
// there is nothing left for the client to compensate.
