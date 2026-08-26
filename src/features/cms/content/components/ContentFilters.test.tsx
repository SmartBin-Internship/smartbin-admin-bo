// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import ContentFilters from "./ContentFilters";

describe("ContentFilters", () => {
  it("closes an open filter popup when Tab moves focus away", () => {
    render(
      <ContentFilters
        search=""
        page="all"
        status="all"
        onSearchChange={vi.fn()}
        onPageChange={vi.fn()}
        onStatusChange={vi.fn()}
      />,
    );

    const pageFilter = screen.getByRole("combobox", {
      name: "Filter by page",
    });

    fireEvent.keyDown(pageFilter, { key: "Enter" });
    expect(
      screen.getByRole("listbox", { name: "Filter by page" }),
    ).not.toBeNull();

    fireEvent.keyDown(pageFilter, { key: "Tab" });

    expect(
      screen.queryByRole("listbox", { name: "Filter by page" }),
    ).toBeNull();
  });
});
