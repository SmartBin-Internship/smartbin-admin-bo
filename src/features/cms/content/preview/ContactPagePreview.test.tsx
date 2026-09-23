// @vitest-environment jsdom

import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import ContactPagePreview from "./ContactPagePreview";
import type { CmsContent } from "../types/content.type";

const getContentItems = vi.fn();
vi.mock("../data/contentStore", () => ({
  getContentItems: () => getContentItems(),
}));

afterEach(() => {
  vi.clearAllMocks();
});

/** A persisted Contact section as the editor's store returns it. */
function section(overrides: Partial<CmsContent> = {}): CmsContent {
  return {
    id: "11111111-1111-1111-1111-111111111111",
    type: "page",
    page: "contact",
    sectionKey: "hero",
    section: "Hero",
    title: "Contact — Hero",
    heading: "",
    body: "",
    fields: {},
    status: "published",
    updatedAt: "2026-01-01",
    version: 1,
    ...overrides,
  };
}

describe("ContactPagePreview", () => {
  it("renders the public Contact page copy, falling back to the live-site text", () => {
    render(<ContactPagePreview sections={{}} />);

    // Hero, info cards and the "Why Contact Us?" block all render from the
    // defaults mirrored from smartbin-fe, so the preview is never a blank page.
    expect(screen.getByRole("heading", { name: "Get in Touch" })).toBeTruthy();
    expect(screen.getByText("+855 12 345 678")).toBeTruthy();
    expect(screen.getByText("Phnom Penh, Cambodia")).toBeTruthy();
    expect(screen.getByText("Why Contact Us?")).toBeTruthy();
    expect(screen.getByText("Product Inquiries")).toBeTruthy();
  });

  it("shows the editor's own values over those defaults", () => {
    render(
      <ContactPagePreview
        sections={{
          hero: { title: "Talk to us", body: "We reply within a day." },
          info: { phone: "+855 99 000 111" },
          details: { title: "Let's plan your rollout" },
        }}
      />,
    );

    expect(screen.getByRole("heading", { name: "Talk to us" })).toBeTruthy();
    expect(screen.getByText("We reply within a day.")).toBeTruthy();
    expect(screen.getByText("+855 99 000 111")).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: "Let's plan your rollout" }),
    ).toBeTruthy();
    // Untouched fields keep showing what visitors get today.
    expect(screen.getByText("Mon-Fri: 8AM - 5PM")).toBeTruthy();
  });

  it("merges the section being edited on top of its saved siblings", async () => {
    getContentItems.mockResolvedValue([
      section({
        sectionKey: "info",
        section: "Contact Info Cards",
        fields: { phone: "+855 11 222 333", hours: "Mon-Sat: 9AM - 6PM" },
      }),
    ]);

    render(
      <ContactPagePreview
        content={section({ fields: { title: "Unsaved headline" } })}
      />,
    );

    // The edited section is live…
    expect(
      screen.getByRole("heading", { name: "Unsaved headline" }),
    ).toBeTruthy();
    // …and the sibling section's saved values load in alongside it.
    await waitFor(() =>
      expect(screen.getByText("+855 11 222 333")).toBeTruthy(),
    );
    expect(screen.getByText("Mon-Sat: 9AM - 6PM")).toBeTruthy();
  });

  it("still renders when the saved sections cannot be loaded", async () => {
    getContentItems.mockRejectedValue(new Error("offline"));

    render(<ContactPagePreview content={section()} />);

    await waitFor(() => expect(getContentItems).toHaveBeenCalled());
    expect(screen.getByRole("heading", { name: "Get in Touch" })).toBeTruthy();
  });
});
