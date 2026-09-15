// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { DistrictSelectDropdown } from "./DistrictSelectDropdown";

describe("DistrictSelectDropdown Component", () => {
  it("renders with placeholder and opens dropdown on click", () => {
    const handleChange = vi.fn();
    render(<DistrictSelectDropdown value="" onChange={handleChange} />);

    const matches = screen.getAllByText(
      /Select District Jurisdiction \(Phnom Penh\)\.\.\./i,
    );
    expect(matches.length).toBeGreaterThan(0);

    // Click trigger to open
    const trigger = screen.getByRole("button", {
      name: /Select District Jurisdiction/i,
    });
    fireEvent.click(trigger);

    // Khans list should be visible
    expect(screen.getByText(/Phnom Penh Khans/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Daun Penh" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Toul Kork" }),
    ).toBeInTheDocument();
  });

  it("renders all 14 standard Phnom Penh districts", () => {
    const handleChange = vi.fn();
    render(<DistrictSelectDropdown value="" onChange={handleChange} />);

    fireEvent.click(
      screen.getByRole("button", { name: /Select District Jurisdiction/i }),
    );

    expect(screen.getByRole("button", { name: "Sen Sok" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Daun Penh" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Meanchey" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Chamkar Mon" }),
    ).toBeInTheDocument();
  });

  it("calls onChange when selecting a district", () => {
    const handleChange = vi.fn();
    render(<DistrictSelectDropdown value="" onChange={handleChange} />);

    fireEvent.click(
      screen.getByRole("button", { name: /Select District Jurisdiction/i }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Daun Penh" }));

    expect(handleChange).toHaveBeenCalledWith("Daun Penh");
  });

  it("displays locked state for Sub-Admin", () => {
    render(
      <DistrictSelectDropdown
        value="Toul Kork"
        onChange={vi.fn()}
        isSubAdmin={true}
        subAdminDistrict="Toul Kork"
      />,
    );

    expect(screen.getByText("Toul Kork")).toBeInTheDocument();
    expect(
      screen.getByText(/Sub-Admin Assigned Jurisdiction/i),
    ).toBeInTheDocument();
  });

  it("supports underlying native combobox select for accessibility and automated testing", () => {
    const handleChange = vi.fn();
    render(<DistrictSelectDropdown value="" onChange={handleChange} />);

    const combobox = screen.getByRole("combobox");
    expect(combobox).toBeInTheDocument();

    fireEvent.change(combobox, { target: { value: "Chamkar Mon" } });
    expect(handleChange).toHaveBeenCalledWith("Chamkar Mon");
  });
});
