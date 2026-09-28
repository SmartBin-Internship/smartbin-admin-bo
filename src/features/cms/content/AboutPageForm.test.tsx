// @vitest-environment jsdom

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import AboutPageForm from "./AboutPageForm";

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
const uploadMediaApi = vi.fn();
vi.mock("@/services/media.service", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/media.service")>()),
  listMediaItemsApi: (...args: unknown[]) => listMediaItemsApi(...args),
  uploadMediaApi: (...args: unknown[]) => uploadMediaApi(...args),
}));

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  useSearchParams: () => ({ get: () => null }),
}));

vi.mock("./preview/AboutPagePreview", () => ({ default: () => null }));

afterEach(() => {
  vi.clearAllMocks();
  listMediaItemsApi.mockResolvedValue([]);
  window.localStorage.clear();
});

const LEGACY_ID = "00000000-0000-0000-0000-000000000001";
const HERO_ID = "11111111-1111-1111-1111-111111111111";
const WHY_ID = "22222222-2222-2222-2222-222222222222";

/** A persisted About section as the backend returns it. */
function section(overrides: Record<string, unknown> = {}) {
  return {
    id: HERO_ID,
    type: "page",
    page: "about",
    sectionKey: "hero",
    section: "Hero",
    title: "About — Hero",
    heading: "Cleaner cities",
    body: "",
    image: "",
    imageUrl: "",
    fields: { title: "Cleaner cities" },
    status: "draft",
    updatedAt: "2026-01-01",
    version: 2,
    ...overrides,
  };
}

/** A row for a section the old About schema had and the page no longer shows. */
function retiredSection(status: "draft" | "published") {
  return section({
    id: LEGACY_ID,
    sectionKey: "problems",
    section: "Problems",
    title: "About — Problems",
    heading: "Overflowing bins",
    fields: { title: "Overflowing bins" },
    status,
    version: 9,
  });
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

describe("AboutPageForm", () => {
  it("ignores a published retired section when deciding and applying the page status", async () => {
    // The retired row comes back first and is published, while every section
    // the public page renders is still a draft.
    const legacy = retiredSection("published");
    const hero = section({ status: "draft" });
    const why = section({
      id: WHY_ID,
      sectionKey: "why",
      section: "Why it matters",
      title: "About — Why it matters",
      heading: "Practical benefits",
      fields: { title: "Practical benefits" },
      status: "draft",
      version: 5,
    });
    listContentApi.mockResolvedValue([legacy, hero, why]);
    batchSaveContentApi.mockResolvedValue([legacy, hero, why]);

    render(<AboutPageForm />);

    await screen.findByLabelText(/Headline/);

    // The page is a draft, so the editor offers to publish — not unpublish.
    expect(screen.getByText(/currently draft/)).toBeTruthy();
    expect(screen.queryByText("Save and unpublish")).toBeNull();

    fireEvent.click(screen.getByText("Save and publish"));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/cms/content"));

    const { items } = batchPayload();
    // The current sections follow the publish action…
    expect(items).toContainEqual(
      expect.objectContaining({ id: HERO_ID, status: "published" }),
    );
    expect(items).toContainEqual(
      expect.objectContaining({ id: WHY_ID, status: "published" }),
    );
    // …and the retired row is left exactly as it was.
    expect(items.some((item) => item.id === LEGACY_ID)).toBe(false);
  });

  it("uploads an image from the device to the Media Library and saves it on the section", async () => {
    const hero = section({ status: "draft" });
    listContentApi.mockResolvedValue([hero]);
    batchSaveContentApi.mockResolvedValue([hero]);
    const uploaded = {
      key: "about-hero.png",
      url: "https://minio.example.com/smartbin/about-hero.png",
      name: "about-hero.png",
      mimeType: "image/png",
      size: 1024,
    };
    uploadMediaApi.mockResolvedValue(uploaded);

    render(<AboutPageForm />);
    await screen.findByLabelText(/Headline/);

    // Once uploaded, the image is part of the bucket the Media Library lists.
    listMediaItemsApi.mockResolvedValue([
      {
        id: uploaded.key,
        name: uploaded.name,
        url: uploaded.url,
        mimeType: uploaded.mimeType,
        size: uploaded.size,
        uploadedAt: "2026-09-26",
        usedBy: [],
        storageKey: uploaded.key,
      },
    ]);

    const file = new File(["png"], "about-hero.png", { type: "image/png" });
    fireEvent.change(screen.getByLabelText(/Upload from device/), {
      target: { files: [file] },
    });

    await waitFor(() => expect(uploadMediaApi).toHaveBeenCalledWith(file));
    // The field now shows the uploaded image instead of the site default.
    expect(
      ((await screen.findByAltText("Banner image")) as HTMLImageElement).src,
    ).toContain("about-hero.png");

    fireEvent.click(screen.getByText("Save draft"));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/cms/content"));

    const { items } = batchPayload();
    const savedHero = items.find((item) => item.id === HERO_ID) as {
      fields: Record<string, string>;
    };
    expect(savedHero.fields.image).toBe("media:about-hero.png");
  });

  it("rejects a non-image file without uploading it", async () => {
    listContentApi.mockResolvedValue([section()]);

    render(<AboutPageForm />);
    await screen.findByLabelText(/Headline/);

    fireEvent.change(screen.getByLabelText(/Upload from device/), {
      target: {
        files: [new File(["x"], "notes.pdf", { type: "application/pdf" })],
      },
    });

    expect(
      await screen.findByText("Only image files can be uploaded."),
    ).toBeTruthy();
    expect(uploadMediaApi).not.toHaveBeenCalled();
  });

  it("shows the backend's reason when a device upload fails", async () => {
    listContentApi.mockResolvedValue([section()]);
    uploadMediaApi.mockRejectedValue(new Error("MinIO is unavailable"));

    render(<AboutPageForm />);
    await screen.findByLabelText(/Headline/);

    fireEvent.change(screen.getByLabelText(/Upload from device/), {
      target: {
        files: [new File(["png"], "hero.png", { type: "image/png" })],
      },
    });

    expect(await screen.findByText("MinIO is unavailable")).toBeTruthy();
    // Nothing was set, so the field still falls back to the site image.
    expect(screen.getByText("Site default image")).toBeTruthy();
  });

  it("asks before saving a live page as a draft, then takes it offline", async () => {
    const hero = section({ status: "published" });
    listContentApi.mockResolvedValue([hero]);
    batchSaveContentApi.mockResolvedValue([hero]);

    render(<AboutPageForm />);

    const headline = await screen.findByLabelText(/Headline/);
    fireEvent.change(headline, { target: { value: "Work in progress" } });
    fireEvent.click(screen.getByText("Save draft"));

    // Nothing is saved until the admin confirms.
    expect(
      await screen.findByText("Save the About page as a draft?"),
    ).toBeTruthy();
    expect(batchSaveContentApi).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText("Save as draft"));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/cms/content"));
    expect(batchPayload().items).toContainEqual(
      expect.objectContaining({
        id: HERO_ID,
        status: "draft",
        heading: "Work in progress",
      }),
    );
  });

  it("saves a draft page as a draft without asking", async () => {
    const hero = section({ status: "draft" });
    listContentApi.mockResolvedValue([hero]);
    batchSaveContentApi.mockResolvedValue([hero]);

    render(<AboutPageForm />);

    const headline = await screen.findByLabelText(/Headline/);
    fireEvent.change(headline, { target: { value: "Still drafting" } });
    fireEvent.click(screen.getByText("Save draft"));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/cms/content"));
    expect(screen.queryByText("Save the About page as a draft?")).toBeNull();
    expect(screen.queryByText("Unpublish")).toBeNull();
  });

  it("does not unpublish a retired draft section alongside the live page", async () => {
    const legacy = retiredSection("draft");
    const hero = section({ status: "published" });
    listContentApi.mockResolvedValue([legacy, hero]);
    batchSaveContentApi.mockResolvedValue([legacy, hero]);

    render(<AboutPageForm />);

    await screen.findByLabelText(/Headline/);

    // The current section is published, so that is the page's status.
    expect(screen.getByText(/currently published/)).toBeTruthy();

    fireEvent.click(screen.getByText("Unpublish"));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/cms/content"));

    const { items } = batchPayload();
    expect(items).toContainEqual(
      expect.objectContaining({ id: HERO_ID, status: "unpublished" }),
    );
    expect(items.some((item) => item.id === LEGACY_ID)).toBe(false);
  });

  it("publishes edits to an already-published page without taking it offline", async () => {
    const hero = section({ status: "published" });
    const why = section({
      id: WHY_ID,
      sectionKey: "why",
      section: "Why it matters",
      title: "About — Why it matters",
      heading: "Practical benefits",
      fields: { title: "Practical benefits" },
      status: "published",
      version: 5,
    });
    listContentApi.mockResolvedValue([hero, why]);
    batchSaveContentApi.mockResolvedValue([hero, why]);

    render(<AboutPageForm />);

    const headline = await screen.findByLabelText(/Headline/);

    // A live page offers publish, draft and unpublish.
    expect(screen.getByText("Save draft")).toBeTruthy();
    expect(screen.getByText("Unpublish")).toBeTruthy();
    expect(screen.queryByText("Save and unpublish")).toBeNull();
    // "Save and publish" stays available on a live page, before and after edits.
    const publish = screen.getByText("Save and publish") as HTMLButtonElement;
    expect(publish.disabled).toBe(false);

    fireEvent.change(headline, {
      target: { value: "Cleaner, smarter cities" },
    });
    expect(publish.disabled).toBe(false);
    fireEvent.click(publish);

    await waitFor(() => expect(push).toHaveBeenCalledWith("/cms/content"));

    const { items } = batchPayload();
    expect(items).toContainEqual(
      expect.objectContaining({
        id: HERO_ID,
        status: "published",
        heading: "Cleaner, smarter cities",
      }),
    );
    // The untouched, already-live section is not sent at all.
    expect(items.some((item) => item.id === WHY_ID)).toBe(false);
  });
});
