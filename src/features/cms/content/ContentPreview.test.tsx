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
    expect(screen.getByText(/Live operational visibility/i)).toBeTruthy();
  });

  it("renders the public about-page preview style with a CTA and media panel", () => {
    const content: CmsContent = {
      ...mockContents[1],
      page: "about",
      heading:
        "Building smarter and cleaner cities with connected waste intelligence",
      body: "SmartBin brings sensors, live data, and actionable insights together.",
      imageUrl: "https://cdn.example.com/about-hero.jpg",
      title: "About Smart Bin Overview",
    };

    render(<ContentPreview content={content} />);

    expect(
      screen.getByRole("button", { name: /Talk to the team/i }),
    ).toBeTruthy();
    expect(screen.getByText(/Smart city innovation/i)).toBeTruthy();
    expect(screen.getByText(/What is Smart Bin/i)).toBeTruthy();
  });

  it("falls back to imageUrl when legacy content has an empty image", () => {
    const content: CmsContent = {
      ...mockContents[1],
      page: "about",
      heading: "Legacy content with a stale image slot",
      body: "SmartBin brings sensors, live data, and actionable insights together.",
      image: "",
      imageUrl: "https://cdn.example.com/legacy-about-hero.jpg",
      title: "About Smart Bin Overview",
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
