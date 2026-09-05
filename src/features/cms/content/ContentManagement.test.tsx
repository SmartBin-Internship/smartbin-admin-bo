// @vitest-environment jsdom

import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import ContentManagement from "./ContentManagement";

vi.mock("next/link", () => ({
  default: ({
    children,
    href,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

describe("ContentManagement", () => {
  it("does not render stray merge artifacts in the list summary", async () => {
    render(<ContentManagement />);

    await waitFor(() => {
      expect(screen.getByText(/Showing .* content items/i)).toBeTruthy();
    });

    expect(screen.queryByText("updateMediaItems,")).toBeNull();
  });
});
