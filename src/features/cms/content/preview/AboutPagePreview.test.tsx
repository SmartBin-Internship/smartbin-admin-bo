// @vitest-environment jsdom

import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import AboutPagePreview from "./AboutPagePreview";
import { serializeCards } from "../schema/pageContentSchema";
import type { CmsContent } from "../types/content.type";

const getContentItems = vi.fn();
vi.mock("../data/contentStore", () => ({
  getContentItems: () => getContentItems(),
}));

afterEach(() => {
  vi.clearAllMocks();
});

/** A persisted About section as the editor's store returns it. */
function section(overrides: Partial<CmsContent> = {}): CmsContent {
  return {
    id: "22222222-2222-2222-2222-222222222222",
    type: "page",
    page: "about",
    sectionKey: "hero",
    section: "Hero",
    title: "About — Hero",
    heading: "",
    body: "",
    fields: {},
    status: "published",
    updatedAt: "2026-01-01",
    version: 1,
    ...overrides,
  };
}

describe("AboutPagePreview", () => {
  it("renders all four About sections from the live-site defaults", () => {
    render(<AboutPagePreview sections={{}} />);

    expect(
      screen.getByRole("heading", {
        name: "Building smarter and cleaner cities with connected waste intelligence",
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole("heading", {
        name: "Waste operations you can actually see",
      }),
    ).toBeTruthy();
    expect(screen.getByText("Sense")).toBeTruthy();
    expect(screen.getByText("Our vision")).toBeTruthy();
    expect(screen.getByText("Real-time monitoring")).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: "See SmartBin in action" }),
    ).toBeTruthy();
  });

  it("shows the editor's own values, including custom steps and benefits", () => {
    render(
      <AboutPagePreview
        sections={{
          hero: { title: "Cleaner Phnom Penh" },
          whatIs: {
            steps: serializeCards([
              { icon: "Radio", title: "Measure", description: "Read fill." },
            ]),
          },
          why: {
            mission: "Help every city collect smarter.",
            cards: serializeCards([
              { icon: "Leaf", title: "Less overflow", description: "Tidy." },
            ]),
          },
          cta: { title: "Try it today" },
        }}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Cleaner Phnom Penh" }),
    ).toBeTruthy();
    expect(screen.getByText("Measure")).toBeTruthy();
    expect(screen.queryByText("Sense")).toBeNull();
    expect(screen.getByText("Help every city collect smarter.")).toBeTruthy();
    expect(screen.getByText("Less overflow")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Try it today" })).toBeTruthy();
    // Untouched fields keep showing what visitors get today.
    expect(
      screen.getByText(
        "To contribute to cleaner, smarter, and more sustainable cities through connected waste management technology.",
      ),
    ).toBeTruthy();
  });

  it("merges the section being edited on top of its saved siblings", async () => {
    getContentItems.mockResolvedValue([
      section({
        sectionKey: "cta",
        section: "Call to Action",
        fields: { title: "Saved CTA title" },
      }),
    ]);

    render(
      <AboutPagePreview
        content={section({ fields: { title: "Unsaved headline" } })}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Unsaved headline" }),
    ).toBeTruthy();
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: "Saved CTA title" }),
      ).toBeTruthy(),
    );
  });

  it("still renders when the saved sections cannot be loaded", async () => {
    getContentItems.mockRejectedValue(new Error("offline"));

    render(<AboutPagePreview content={section()} />);

    await waitFor(() => expect(getContentItems).toHaveBeenCalled());
    expect(
      screen.getByRole("heading", { name: "See SmartBin in action" }),
    ).toBeTruthy();
  });
});
