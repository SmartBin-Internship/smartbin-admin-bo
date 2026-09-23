// @vitest-environment jsdom

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import ContactPageForm from "./ContactPageForm";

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
const searchParam = { value: null as string | null };
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  useSearchParams: () => ({ get: () => searchParam.value }),
}));

vi.mock("./preview/ContactPagePreview", () => ({ default: () => null }));

afterEach(() => {
  vi.clearAllMocks();
  searchParam.value = null;
  window.localStorage.clear();
});

const HERO_ID = "11111111-1111-1111-1111-111111111111";
const DETAILS_ID = "22222222-2222-2222-2222-222222222222";

/** A persisted Contact section as the backend returns it. */
function section(overrides: Record<string, unknown> = {}) {
  return {
    id: HERO_ID,
    type: "page",
    page: "contact",
    sectionKey: "hero",
    section: "Hero",
    title: "Contact — Hero",
    heading: "Get in Touch",
    body: "",
    image: "",
    imageUrl: "",
    fields: { title: "Get in Touch" },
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

describe("ContactPageForm", () => {
  it("loads its sections from the backend and publishes them in one batch", async () => {
    const hero = section({ status: "draft" });
    const details = section({
      id: DETAILS_ID,
      sectionKey: "details",
      section: "Why Contact Us",
      title: "Contact — Why Contact Us",
      heading: "Talk to the SmartBin team",
      fields: { title: "Talk to the SmartBin team" },
      status: "draft",
      version: 7,
    });
    listContentApi.mockResolvedValue([hero, details]);
    batchSaveContentApi.mockResolvedValue([hero, details]);

    render(<ContactPageForm />);

    // Saved copy, not the site default, is what the editor opens on.
    const headline = (await screen.findByLabelText(
      /Headline/,
    )) as HTMLInputElement;
    expect(headline.value).toBe("Get in Touch");

    fireEvent.change(headline, { target: { value: "Talk to us" } });
    fireEvent.click(screen.getByText("Save and publish"));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/cms/content"));

    expect(batchSaveContentApi).toHaveBeenCalledTimes(1);
    const { creates, items } = batchPayload();
    expect(creates).toHaveLength(0);
    expect(items).toContainEqual(
      expect.objectContaining({
        id: HERO_ID,
        version: 2,
        status: "published",
        heading: "Talk to us",
      }),
    );
    // The untouched section follows the publish with a status-only update,
    // carrying its own version rather than this editor's snapshot of it.
    expect(items).toContainEqual({
      id: DETAILS_ID,
      version: 7,
      status: "published",
    });
  });

  it("recovers a legacy section's copy so saving it does not wipe the live text", async () => {
    // The seeded "Contact details" record predates the field-based editor: its
    // copy lives on `heading`/`body` with no `fields` at all.
    const legacyDetails = {
      ...section({
        id: DETAILS_ID,
        sectionKey: "details",
        section: "Contact Details",
        title: "Contact details",
        heading: "Talk to the SmartBin team",
        body: "Phone: +855 12 345 678",
        version: 3,
      }),
      fields: undefined,
    };
    listContentApi.mockResolvedValue([legacyDetails]);
    batchSaveContentApi.mockResolvedValue([legacyDetails]);

    searchParam.value = "details";
    render(<ContactPageForm />);

    const heading = (await screen.findByLabelText(
      /Heading/,
    )) as HTMLInputElement;
    expect(heading.value).toBe("Talk to the SmartBin team");
    expect((screen.getByLabelText(/Intro/) as HTMLTextAreaElement).value).toBe(
      "Phone: +855 12 345 678",
    );

    fireEvent.change(heading, { target: { value: "Talk to our team" } });
    fireEvent.click(screen.getByText("Save draft"));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/cms/content"));

    const { items } = batchPayload();
    expect(items[0]).toEqual(
      expect.objectContaining({
        id: DETAILS_ID,
        version: 3,
        heading: "Talk to our team",
        // The body it never touched is written back unchanged, not blanked.
        body: "Phone: +855 12 345 678",
      }),
    );
  });

  it("carries a retired-schema Contact record's details onto the fields that render them", async () => {
    // What the released build wrote: the contact information itself lived on
    // `details` as address/phone/email/hours, none of which the current
    // `details` section defines.
    const legacyDetails = section({
      id: DETAILS_ID,
      sectionKey: "details",
      section: "Contact Details",
      title: "Contact — Contact Details",
      heading: "Phnom Penh, Cambodia",
      body: "",
      fields: {
        address: "Street 271, Phnom Penh",
        phone: "+855 77 000 111",
        email: "hello@smartbin.example",
        hours: "Mon–Fri, 8:00–17:00",
      },
      version: 4,
    });
    listContentApi.mockResolvedValue([legacyDetails]);
    batchSaveContentApi.mockResolvedValue([legacyDetails]);

    searchParam.value = "info";
    render(<ContactPageForm />);

    // The admin's own details open the editor, not the site defaults.
    const phone = (await screen.findByLabelText(/Phone/)) as HTMLInputElement;
    expect(phone.value).toBe("+855 77 000 111");
    expect((screen.getByLabelText(/Location/) as HTMLInputElement).value).toBe(
      "Street 271, Phnom Penh",
    );
    expect(
      (screen.getByLabelText(/Office hours/) as HTMLInputElement).value,
    ).toBe("Mon–Fri, 8:00–17:00");
    // Email has no card on the live page, so the admin is told where it went
    // rather than finding it gone.
    expect(screen.getByText(/Email/)).toBeTruthy();

    fireEvent.click(screen.getByText("Save draft"));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/cms/content"));

    // `info` had no record of its own, so the recovered values are created.
    const { creates } = batchPayload();
    expect(creates).toContainEqual(
      expect.objectContaining({
        sectionKey: "info",
        fields: {
          phone: "+855 77 000 111",
          location: "Street 271, Phnom Penh",
          hours: "Mon–Fri, 8:00–17:00",
        },
      }),
    );
  });

  it("keeps a legacy field the current schema has no input for when its section is saved", async () => {
    const legacyDetails = section({
      id: DETAILS_ID,
      sectionKey: "details",
      section: "Contact Details",
      title: "Contact — Contact Details",
      heading: "Phnom Penh, Cambodia",
      body: "",
      fields: {
        address: "Street 271, Phnom Penh",
        phone: "+855 77 000 111",
        email: "hello@smartbin.example",
        hours: "Mon–Fri, 8:00–17:00",
      },
      version: 4,
    });
    listContentApi.mockResolvedValue([legacyDetails]);
    batchSaveContentApi.mockResolvedValue([legacyDetails]);

    searchParam.value = "details";
    render(<ContactPageForm />);

    const heading = (await screen.findByLabelText(
      /Heading/,
    )) as HTMLInputElement;
    fireEvent.change(heading, { target: { value: "Why contact us" } });
    fireEvent.click(screen.getByText("Save draft"));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/cms/content"));

    const { items } = batchPayload();
    const details = items.find((item) => item.id === DETAILS_ID) as {
      fields: Record<string, string>;
    };
    // Editing one heading must not delete the values this editor cannot show.
    expect(details.fields.email).toBe("hello@smartbin.example");
    expect(details.fields.address).toBe("Street 271, Phnom Penh");
    expect(details.fields.title).toBe("Why contact us");
  });

  it("leaves current Contact Info values alone when a legacy record also has them", async () => {
    const legacyDetails = section({
      id: DETAILS_ID,
      sectionKey: "details",
      section: "Contact Details",
      title: "Contact — Contact Details",
      fields: { phone: "+855 77 000 111", address: "Street 271, Phnom Penh" },
      version: 4,
    });
    const info = section({
      id: "33333333-3333-3333-3333-333333333333",
      sectionKey: "info",
      section: "Contact Info Cards",
      title: "Contact — Contact Info Cards",
      fields: { phone: "+855 12 999 888" },
      version: 1,
    });
    listContentApi.mockResolvedValue([legacyDetails, info]);

    searchParam.value = "info";
    render(<ContactPageForm />);

    // What an admin typed into the current editor wins over the retired one.
    const phone = (await screen.findByLabelText(/Phone/)) as HTMLInputElement;
    expect(phone.value).toBe("+855 12 999 888");
    // The value with no counterpart is still carried across.
    expect((screen.getByLabelText(/Location/) as HTMLInputElement).value).toBe(
      "Street 271, Phnom Penh",
    );
  });

  it("blocks a second save after a conflict instead of overwriting the other admin", async () => {
    const hero = section({ status: "draft" });
    listContentApi.mockResolvedValue([hero]);
    batchSaveContentApi.mockRejectedValue(
      new CmsConflictError("Content was updated by another user."),
    );

    render(<ContactPageForm />);

    const headline = await screen.findByLabelText(/Headline/);
    fireEvent.change(headline, { target: { value: "Talk to us" } });
    fireEvent.click(screen.getByText("Save and publish"));

    await waitFor(() =>
      expect(
        screen.getByText(/changed by someone else since this page was loaded/i),
      ).toBeTruthy(),
    );

    expect(push).not.toHaveBeenCalled();
    // Saving stays locked until a reload rebuilds the form from the newer
    // records — a retry would pass the version check with stale fields.
    expect(
      (screen.getByText("Save and publish") as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  /**
   * The finding this covers: a save can fail for a reason that is *not* a
   * conflict (network drop, 5xx) while another admin's edit lands in the same
   * window. `savePageSections` re-reads the backend on every failure, so the
   * form ends up holding that newer record. Retrying must still submit the
   * version this editor loaded — otherwise the retry satisfies the backend's
   * concurrency check and writes fields that predate the other admin's edit
   * straight over it.
   */
  it("retries a transient save failure at the loaded version, not the resynced one", async () => {
    const hero = section({ status: "draft", version: 2 });
    // The other admin's edit, live by the time our failed save re-reads.
    const heroMovedOn = section({
      status: "draft",
      version: 9,
      heading: "Reach the SmartBin team",
      fields: { title: "Reach the SmartBin team" },
    });
    listContentApi
      .mockResolvedValueOnce([hero]) // initial load
      .mockResolvedValue([heroMovedOn]); // resync after the failed save
    batchSaveContentApi.mockRejectedValueOnce(new Error("Network error"));

    render(<ContactPageForm />);

    const headline = await screen.findByLabelText(/Headline/);
    fireEvent.change(headline, { target: { value: "Talk to us" } });
    fireEvent.click(screen.getByText("Save draft"));

    await waitFor(() => expect(batchSaveContentApi).toHaveBeenCalledTimes(1));
    expect(batchPayload(0).items[0]).toEqual(
      expect.objectContaining({ id: HERO_ID, version: 2 }),
    );

    // A non-conflict failure is retryable — the button stays live.
    const retry = screen.getByText("Save draft") as HTMLButtonElement;
    await waitFor(() => expect(retry.disabled).toBe(false));

    batchSaveContentApi.mockResolvedValueOnce([heroMovedOn]);
    fireEvent.click(retry);

    await waitFor(() => expect(batchSaveContentApi).toHaveBeenCalledTimes(2));
    // Version 2, not the 9 the resync brought in: the backend rejects this as
    // the conflict it is instead of accepting our pre-edit copy over theirs.
    expect(batchPayload(1).items[0]).toEqual(
      expect.objectContaining({
        id: HERO_ID,
        version: 2,
        heading: "Talk to us",
      }),
    );
  });
});
