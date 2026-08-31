// @vitest-environment jsdom
import { render, screen, cleanup } from "@testing-library/react";
import { describe, it, expect, afterEach } from "vitest";
import { ChronoSelect } from "./chrono-select";

describe("ChronoSelect", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders with placeholder text when no date is selected", () => {
    render(<ChronoSelect placeholder="Pick a custom date" />);
    expect(screen.getByText("Pick a custom date")).toBeDefined();
  });

  it("renders with formatted date when value is provided", () => {
    const testDate = new Date(2026, 7, 31); // Aug 31, 2026
    render(<ChronoSelect value={testDate} />);
    expect(screen.getByText(/August 31/i)).toBeDefined();
  });
});
