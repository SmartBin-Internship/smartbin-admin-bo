// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import ContentPreview from "./ContentPreview";
import { mockContents } from "./data/mockContents";
import type { CmsContent } from "./types/content.type";

vi.mock("next/image", () => ({
  default: ({ alt, src, fill, unoptimized, ...props }: any) => (
    <img alt={alt} src={src} {...props} />
  ),
}));

describe("ContentPreview", () => {
  it("renders the public home-page preview style with media-driven hero content", () => {
    const content: CmsContent = {
      ...mockContents[0],
      page: "home",
      heading: "Smarter cities start with smarter waste management.",
      body: "Smart Waste. Smarter Cities.",
      imageUrl: "https://cdn.example.com/home-hero.jpg",
      title: "Home Hero Section",
    };

    render(<ContentPreview content={content} />);

    expect(
      screen.getByRole("heading", {
        name: "Smarter cities start with smarter waste management.",
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: /Explore Solutions/i }),
    ).toBeTruthy();
    expect(screen.getByText(/Smart bins registered/i)).toBeTruthy();
    expect(screen.getByText("24/7")).toBeTruthy();
  });

  it("renders About content as the full-page About preview", () => {
    const content: CmsContent = {
      ...mockContents[1],
      page: "about",
      sectionKey: "whatIs",
      fields: { title: "Technology that keeps communities cleaner." },
    };

    render(<ContentPreview content={content} />);

    expect(
      screen.getByRole("heading", {
        name: "Technology that keeps communities cleaner.",
      }),
    ).toBeTruthy();
    // Sibling sections render from the site defaults.
    expect(
      screen.getByRole("heading", { name: "See SmartBin in action" }),
    ).toBeTruthy();
  });

  it("falls back to imageUrl when legacy content has an empty image", () => {
    const content: CmsContent = {
      ...mockContents[1],
      page: "products",
      heading: "Legacy content with a stale image slot",
      body: "SmartBin brings sensors, live data, and actionable insights together.",
      image: "",
      imageUrl: "https://cdn.example.com/legacy-about-hero.jpg",
      title: "Products hero",
    };

    render(<ContentPreview content={content} />);

    const images = screen.getAllByAltText(
      content.heading,
    ) as HTMLImageElement[];
    expect(images.length).toBeGreaterThan(0);
    for (const img of images) {
      expect(img.src).toBe("https://cdn.example.com/legacy-about-hero.jpg");
    }
  });
});
