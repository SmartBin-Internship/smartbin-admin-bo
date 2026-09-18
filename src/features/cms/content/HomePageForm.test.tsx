// @vitest-environment jsdom

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import HomePageForm from "./HomePageForm";

const listContentApi = vi.fn();
const getContentApi = vi.fn();
const createContentApi = vi.fn();
const updateContentApi = vi.fn();
const batchSaveContentApi = vi.fn();
const patchContentImageApi = vi.fn();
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
  batchSaveContentApi: (...args: unknown[]) => batchSaveContentApi(...args),
  patchContentImageApi: (...args: unknown[]) => patchContentImageApi(...args),
  deleteContentApi: (...args: unknown[]) => deleteContentApi(...args),
}));

const listMediaItemsApi = vi.fn().mockResolvedValue([]);
vi.mock("@/services/media.service", () => ({
  listMediaItemsApi: (...args: unknown[]) => listMediaItemsApi(...args),
}));

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  useSearchParams: () => ({ get: () => null }),
}));

vi.mock("next/image", () => ({ default: () => null }));
vi.mock("./preview/HomePagePreview", () => ({ default: () => null }));
vi.mock("../media/components/MediaPicker", () => ({ default: () => null }));
vi.mock("../products/components/ProductPicker", () => ({
  default: () => null,
}));
/**
 * Stand-in for the real picker: one button that hands back a FAQ carrying a
 * backend id, so the test can follow that id through to the saved payload.
 */
vi.mock("../faqs/components/FaqPicker", () => ({
  default: ({
    open,
    onSelectMany,
  }: {
    open: boolean;
    onSelectMany: (faqs: Array<{ id: string }>) => void;
  }) =>
    open ? (
      <button
        type="button"
        onClick={() =>
          onSelectMany([{ id: "66666666-6666-6666-6666-666666666666" }])
        }
      >
        pick-backend-faq
      </button>
    ) : null,
}));

afterEach(() => {
  vi.clearAllMocks();
  listMediaItemsApi.mockResolvedValue([]);
  window.localStorage.clear();
});

const HERO_ID = "11111111-1111-1111-1111-111111111111";
const OVERVIEW_ID = "22222222-2222-2222-2222-222222222222";
const HERO_MEDIA_ID = "33333333-3333-3333-3333-333333333333";

/** A persisted Home section as the backend returns it. */
function section(overrides: Record<string, unknown> = {}) {
  return {
    id: HERO_ID,
    type: "page",
    page: "home",
    sectionKey: "hero",
    section: "Hero / Banner",
    title: "Home — Hero / Banner",
    heading: "Original headline",
    body: "",
    image: "",
    imageUrl: "",
    fields: { title: "Original headline" },
    status: "draft",
    updatedAt: "2026-01-01",
    version: 2,
    ...overrides,
  };
}

/** The one batch request the save made: its creates and its versioned updates. */
function batchPayload(call = 0) {
  return (
    batchSaveContentApi.mock.calls[call] as [
      {
        creates: Array<Record<string, unknown>>;
        items: Array<Record<string, unknown>>;
      },
    ]
  )[0];
}

function batchItems(call = 0) {
  return batchPayload(call).items;
}

describe("HomePageForm publish", () => {
  it("publishes every section in one batch, including the ones this visit never edited", async () => {
    const hero = section({ status: "draft" });
    const overview = section({
      id: OVERVIEW_ID,
      sectionKey: "overview",
      section: "Overview",
      status: "draft",
      version: 7,
    });
    listContentApi.mockResolvedValue([hero, overview]);
    batchSaveContentApi.mockResolvedValue([hero, overview]);

    render(<HomePageForm />);

    const heroTitle = await screen.findByLabelText(/Headline/);
    fireEvent.change(heroTitle, { target: { value: "New hero headline" } });

    fireEvent.click(screen.getByText("Save and publish"));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/cms/content"));

    // One request for the whole page — not one per section, which is what
    // used to let a failure land a half-published page.
    expect(batchSaveContentApi).toHaveBeenCalledTimes(1);
    const items = batchItems();
    expect(items).toHaveLength(2);
    expect(items).toContainEqual(
      expect.objectContaining({ id: HERO_ID, version: 2, status: "published" }),
    );
    // The untouched section follows the publish with a status-only update,
    // carrying its own version.
    expect(items).toContainEqual({
      id: OVERVIEW_ID,
      version: 7,
      status: "published",
    });
  });

  it("still navigates when the local media usage cache cannot be written", async () => {
    const hero = section({ status: "draft" });
    listContentApi.mockResolvedValue([hero]);
    batchSaveContentApi.mockResolvedValue([hero]);

    render(<HomePageForm />);

    const heroTitle = await screen.findByLabelText(/Headline/);
    fireEvent.change(heroTitle, { target: { value: "New hero headline" } });

    // Browser privacy settings can make every storage access throw. The media
    // usage cache is browser-local only, so losing it must not strand the
    // editor on a page the backend has already saved.
    const getItem = vi
      .spyOn(Storage.prototype, "getItem")
      .mockImplementation(() => {
        throw new Error("storage disabled");
      });
    const setItem = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new Error("storage disabled");
      });

    try {
      fireEvent.click(screen.getByText("Save draft"));

      await waitFor(() => expect(push).toHaveBeenCalledWith("/cms/content"));
      expect(batchSaveContentApi).toHaveBeenCalledTimes(1);
    } finally {
      getItem.mockRestore();
      setItem.mockRestore();
    }
  });

  it("leaves no section published when the batch is rejected as a conflict", async () => {
    const hero = section({ status: "draft" });
    const overview = section({
      id: OVERVIEW_ID,
      sectionKey: "overview",
      section: "Overview",
      status: "draft",
      version: 7,
    });
    listContentApi.mockResolvedValue([hero, overview]);
    batchSaveContentApi.mockRejectedValue(
      new CmsConflictError("Content was updated by another user."),
    );

    render(<HomePageForm />);
    await screen.findByLabelText(/Headline/);

    fireEvent.click(screen.getByText("Save and publish"));

    await waitFor(() =>
      expect(
        screen.getByText(/changed by someone else since this page was loaded/i),
      ).toBeTruthy(),
    );

    // The save is not treated as partially done: nothing was navigated away
    // from, and the page is still the unpublished draft it was — its publish
    // button unchanged, not swapped for the "Save and unpublish" of a page
    // that had gone live.
    expect(push).not.toHaveBeenCalled();
    expect(screen.getByText("Save and publish")).toBeTruthy();
  });

  /**
   * The finding this covers: `savePageSections` resyncs `saved` from the
   * backend on a conflict, which adopts the newer versions of every section
   * while the form still holds this editor's pre-conflict field values. A
   * second click would then pass the backend's version check with those stale
   * values and overwrite the very edit the conflict protected — so saving has
   * to stay blocked until a reload rebuilds the form.
   */
  it("blocks a retry after a conflict instead of letting it overwrite the other admin's edit", async () => {
    const hero = section({ status: "draft", version: 2 });
    listContentApi
      // The load this editor started from...
      .mockResolvedValueOnce([hero])
      // ...and the resync after the conflict, carrying another admin's newer
      // heading at version 3.
      .mockResolvedValue([
        section({
          status: "draft",
          version: 3,
          heading: "Their headline",
          fields: { title: "Their headline" },
        }),
      ]);
    batchSaveContentApi.mockRejectedValue(
      new CmsConflictError("Content was updated by another user."),
    );

    render(<HomePageForm />);

    const heroTitle = await screen.findByLabelText(/Headline/);
    fireEvent.change(heroTitle, { target: { value: "My stale headline" } });

    fireEvent.click(screen.getByText("Save draft"));

    await waitFor(() =>
      expect(
        screen.getByText(/changed by someone else since this page was loaded/i),
      ).toBeTruthy(),
    );

    // Both save buttons are now disabled — only a reload can make this page
    // saveable again.
    const saveDraft = screen.getByText("Save draft") as HTMLButtonElement;
    expect(saveDraft.disabled).toBe(true);
    expect(
      (screen.getByText("Save and publish") as HTMLButtonElement).disabled,
    ).toBe(true);

    // And clicking anyway sends nothing: no second batch under the version
    // the resync just adopted.
    fireEvent.click(saveDraft);
    await waitFor(() =>
      expect(screen.getByText(/Reload the page/i)).toBeTruthy(),
    );
    expect(batchSaveContentApi).toHaveBeenCalledTimes(1);
    expect(push).not.toHaveBeenCalled();
  });

  it("refuses to save at all when the initial load failed", async () => {
    // Without the load there is no way to know which sections exist or which
    // version each is at, so saving would create duplicates — fail closed.
    listContentApi.mockRejectedValue(new Error("network down"));

    render(<HomePageForm />);

    await screen.findByText(/Could not load the Home page content/i);

    const saveDraft = screen.getByText("Save draft") as HTMLButtonElement;
    expect(saveDraft.disabled).toBe(true);

    fireEvent.click(saveDraft);

    expect(createContentApi).not.toHaveBeenCalled();
    expect(batchSaveContentApi).not.toHaveBeenCalled();
  });
});

describe("HomePageForm first save", () => {
  /**
   * The finding this covers: sections with no row yet used to be created
   * one-by-one before the batch, so on a page being filled in for the first
   * time the first successful POST published immediately — and a later
   * failure left visitors on a partial page that only a best-effort
   * compensating delete could clean up. Creates now ride the same
   * transaction as the updates, so there is nothing to compensate.
   */
  it("sends brand-new sections inside the one transactional batch", async () => {
    // Nothing saved yet, so both edited sections are creates.
    listContentApi.mockResolvedValue([]);
    batchSaveContentApi.mockResolvedValue([
      section({ id: HERO_ID }),
      section({ id: OVERVIEW_ID, sectionKey: "overview" }),
    ]);

    render(<HomePageForm />);

    const heroTitle = await screen.findByLabelText(/Headline/);
    fireEvent.change(heroTitle, { target: { value: "New hero headline" } });

    fireEvent.change(screen.getByLabelText("Section"), {
      target: { value: "overview" },
    });
    const overviewTitle = await screen.findByLabelText(/^Title/);
    fireEvent.change(overviewTitle, {
      target: { value: "New overview title" },
    });

    fireEvent.click(screen.getByText("Save and publish"));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/cms/content"));

    // No section is POSTed ahead of the batch — one request carries them all.
    expect(createContentApi).not.toHaveBeenCalled();
    expect(batchSaveContentApi).toHaveBeenCalledTimes(1);
    const { creates, items } = batchPayload();
    expect(creates).toHaveLength(2);
    expect(items).toHaveLength(0);
  });

  it("leaves nothing to clean up when that first save fails", async () => {
    listContentApi.mockResolvedValue([]);
    batchSaveContentApi.mockRejectedValue(new Error("network down"));

    render(<HomePageForm />);

    const heroTitle = await screen.findByLabelText(/Headline/);
    fireEvent.change(heroTitle, { target: { value: "New hero headline" } });

    fireEvent.click(screen.getByText("Save and publish"));

    // The backend's own reason, not a generic retry prompt — it is the only
    // thing that names a reference the save is stale about ("Referenced media
    // 'x' no longer exists"), which is what tells the admin how to recover.
    await waitFor(() => expect(screen.getByText("network down")).toBeTruthy());

    // The backend rolled the inserts back with the rest of the transaction,
    // so the client has no compensating delete to attempt — and none to fail,
    // which is what used to leave a section published.
    expect(deleteContentApi).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });
});

describe("HomePageForm media sync", () => {
  it("drops a hero slide reference to media another admin deleted, instead of writing it back on an unrelated save", async () => {
    listContentApi.mockResolvedValue([
      section({
        fields: {
          title: "Original headline",
          slides: `media:${HERO_MEDIA_ID}`,
        },
      }),
    ]);
    batchSaveContentApi.mockImplementation(
      async ({ items }: { items: Array<Record<string, unknown>> }) => items,
    );

    // Mount hydrates the media cache while the slide's image still exists;
    // by the time this editor saves, another admin has deleted it — the
    // save's own re-hydrate call must see it gone.
    listMediaItemsApi
      .mockResolvedValueOnce([
        {
          id: HERO_MEDIA_ID,
          name: "hero.png",
          url: "https://cdn.example.com/hero.png",
          mimeType: "image/png",
          size: 100,
          uploadedAt: "2026-01-01",
          usedBy: [],
        },
      ])
      .mockResolvedValue([]);

    render(<HomePageForm />);

    const heroTitle = await screen.findByLabelText(/Headline/);
    fireEvent.change(heroTitle, { target: { value: "New hero headline" } });

    fireEvent.click(screen.getByText("Save draft"));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/cms/content"));

    expect(batchSaveContentApi).toHaveBeenCalledTimes(1);
    const [saved] = batchItems() as Array<{ fields: Record<string, string> }>;
    expect(saved.fields.slides).toBeUndefined();
  });
});

/**
 * The finding these cover: `legacyCmsMigration` imports a browser's stored
 * content as backend records that keep their authored copy on the top-level
 * `heading`/`body`/`image` slots and carry no structured `fields`. The editor
 * built its form state from `fields` alone, so such a section opened blank and
 * the first edit to any one of its fields saved the whole section back from
 * the site defaults — replacing the migrated copy with placeholder text.
 */
describe("HomePageForm legacy imported sections", () => {
  /** A migrated Home section: authored copy, but no structured fields yet. */
  function legacySection(overrides: Record<string, unknown> = {}) {
    return section({
      heading: "Our migrated headline",
      body: "The paragraph the admin wrote before the upgrade.",
      image: `media:${HERO_MEDIA_ID}`,
      imageUrl: `media:${HERO_MEDIA_ID}`,
      fields: undefined,
      ...overrides,
    });
  }

  function mediaLibrary() {
    return [
      {
        id: HERO_MEDIA_ID,
        name: "hero.png",
        url: "https://cdn.example.com/hero.png",
        mimeType: "image/png",
        size: 100,
        uploadedAt: "2026-01-01",
        usedBy: [],
      },
    ];
  }

  it("opens a migrated section showing its own copy, not the site defaults", async () => {
    listContentApi.mockResolvedValue([legacySection()]);
    listMediaItemsApi.mockResolvedValue(mediaLibrary());

    render(<HomePageForm />);

    const heroTitle = (await screen.findByLabelText(
      /Headline/,
    )) as HTMLInputElement;
    expect(heroTitle.value).toBe("Our migrated headline");
    expect(
      (screen.getByLabelText(/Subtitle/) as HTMLTextAreaElement).value,
    ).toBe("The paragraph the admin wrote before the upgrade.");
  });

  it("keeps the migrated copy when an unrelated field in that section is edited", async () => {
    listContentApi.mockResolvedValue([legacySection()]);
    listMediaItemsApi.mockResolvedValue(mediaLibrary());
    batchSaveContentApi.mockImplementation(
      async ({ items }: { items: Array<Record<string, unknown>> }) => items,
    );

    render(<HomePageForm />);
    await screen.findByLabelText(/Headline/);

    // The reproduction: touch one field — the eyebrow — and save.
    fireEvent.change(screen.getByLabelText(/Eyebrow/), {
      target: { value: "Since 2026" },
    });
    fireEvent.click(screen.getByText("Save draft"));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/cms/content"));

    const [saved] = batchItems() as Array<{
      heading: string;
      body: string;
      image: string;
      fields: Record<string, string>;
    }>;
    expect(saved.fields.eyebrow).toBe("Since 2026");
    // The headline, paragraph and image the migration carried across survive
    // the save instead of being overwritten by `HOME_SECTION_FIELD_DEFAULTS`.
    expect(saved.fields.title).toBe("Our migrated headline");
    expect(saved.fields.subtitle).toBe(
      "The paragraph the admin wrote before the upgrade.",
    );
    expect(saved.fields.slides).toBe(`media:${HERO_MEDIA_ID}`);
    expect(saved.heading).toBe("Our migrated headline");
    expect(saved.image).toBe(`media:${HERO_MEDIA_ID}`);
  });

  /**
   * The other half of the fix: a section saved by *this* editor stores only
   * overrides, and its `heading` is whatever the summary derived — the default
   * text, for a field nobody has overridden. Recovering that as though it were
   * authored would freeze today's default copy into the record and stop the
   * field tracking the live site.
   */
  it("leaves a field on the site default rather than freezing the default text into it", async () => {
    listContentApi.mockResolvedValue([
      section({
        // What `handleSave` writes for a section whose title was never
        // overridden: the derived summary echoes the default back.
        heading: "Cleaner, smarter flows.",
        body: "",
        fields: { eyebrow: "Since 2026" },
      }),
    ]);
    batchSaveContentApi.mockImplementation(
      async ({ items }: { items: Array<Record<string, unknown>> }) => items,
    );

    render(<HomePageForm />);

    const heroTitle = (await screen.findByLabelText(
      /Headline/,
    )) as HTMLInputElement;
    // Blank, with the default offered as placeholder — not adopted as an edit.
    expect(heroTitle.value).toBe("");
    expect(heroTitle.placeholder).toBe("Cleaner, smarter flows.");

    fireEvent.change(screen.getByLabelText(/Eyebrow/), {
      target: { value: "Since 2027" },
    });
    fireEvent.click(screen.getByText("Save draft"));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/cms/content"));

    const [saved] = batchItems() as Array<{ fields: Record<string, string> }>;
    expect(saved.fields.title).toBeUndefined();
  });
});

describe("HomePageForm featured FAQs", () => {
  const FAQ_ID = "66666666-6666-6666-6666-666666666666";

  /**
   * The finding this covers: the Home editor persists the ids of the FAQs an
   * admin features, into content every admin and the public site reads. While
   * the picker sourced those ids from localStorage they resolved in exactly
   * one browser — and the backend's reference check had no row to match them
   * against. What is saved has to be an id the backend knows.
   */
  it("saves the picked FAQ's backend id into the section's fields", async () => {
    listContentApi.mockResolvedValue([]);
    batchSaveContentApi.mockResolvedValue([]);

    render(<HomePageForm />);
    await screen.findByLabelText(/Headline/);

    fireEvent.change(screen.getByLabelText("Section"), {
      target: { value: "faq" },
    });
    fireEvent.click(await screen.findByText("Choose FAQs"));
    fireEvent.click(await screen.findByText("pick-backend-faq"));

    fireEvent.click(screen.getByText("Save draft"));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/cms/content"));

    // `batchSaveContentApi` is mocked, so `creates` arrives as the editor's
    // own `CmsContent` records (the real service maps them to payloads).
    const { creates } = batchPayload() as unknown as {
      creates: Array<{ sectionKey: string; fields: Record<string, string> }>;
    };
    const faqSection = creates.find((item) => item.sectionKey === "faq");
    expect(faqSection?.fields.faqs).toBe(FAQ_ID);
  });
});
