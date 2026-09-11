// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import LocationPickerMap from "./LocationPickerMap";

// Mock react-leaflet components
vi.mock("react-leaflet", () => ({
  MapContainer: ({
    children,
    className,
  }: {
    children: React.ReactNode;
    className?: string;
  }) => (
    <div data-testid="mock-picker-map" className={className}>
      {children}
    </div>
  ),
  TileLayer: () => <div data-testid="mock-tile-layer" />,
  Marker: ({
    children,
    position,
  }: {
    children?: React.ReactNode;
    position: [number, number];
  }) => (
    <div
      data-testid="mock-marker"
      data-lat={position[0]}
      data-lng={position[1]}
    >
      {children}
    </div>
  ),
  Popup: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="mock-popup">{children}</div>
  ),
  useMap: () => ({
    setView: vi.fn(),
    flyTo: vi.fn(),
    invalidateSize: vi.fn(),
  }),
  useMapEvents: () => ({}),
}));

describe("LocationPickerMap Smoke Tests", () => {
  it("renders location picker with search input, preset jumpers, and clear button", () => {
    const handleChange = vi.fn();
    const handleClear = vi.fn();

    render(
      <LocationPickerMap
        latitude={11.5564}
        longitude={104.9282}
        onChange={handleChange}
        onClear={handleClear}
      />,
    );

    expect(screen.getByTestId("mock-picker-map")).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText(/Search address, road, or area.../i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Detected Pin Address:/i)).toBeInTheDocument();
    expect(screen.getByText("Daun Penh")).toBeInTheDocument();

    const clearBtn = screen.getByTitle("Remove pinned coordinates");
    expect(clearBtn).toBeInTheDocument();
    fireEvent.click(clearBtn);
    expect(handleClear).toHaveBeenCalled();
  });

  it("renders preset zones when no location is chosen yet", () => {
    const handleChange = vi.fn();

    render(
      <LocationPickerMap
        latitude={null}
        longitude={null}
        onChange={handleChange}
      />,
    );
    expect(screen.getAllByText("Daun Penh")[0]).toBeInTheDocument();
    expect(screen.getAllByText("Chamkar Mon")[0]).toBeInTheDocument();
    expect(screen.getAllByText("GPS")[0]).toBeInTheDocument();
  });

  it("does not render a form element to prevent nested form hydration errors", () => {
    const handleChange = vi.fn();

    const { container } = render(
      <form data-testid="parent-form">
        <LocationPickerMap
          latitude={11.5564}
          longitude={104.9282}
          onChange={handleChange}
        />
      </form>,
    );

    // Verify only the parent form exists, and no nested form elements exist
    const forms = container.querySelectorAll("form");
    expect(forms.length).toBe(1);
    expect(forms[0]).toHaveAttribute("data-testid", "parent-form");
  });

  it("disables fill button and renders red warning when location is outside restrictedDistrict", async () => {
    const handleChange = vi.fn();
    const handleApply = vi.fn();

    // Mock reverse geocode fetch to return Daun Penh
    const originalFetch = global.fetch;
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        display_name: "Preah Sisowath Quay, Daun Penh, Phnom Penh",
        address: {
          city_district: "Daun Penh",
          road: "Preah Sisowath Quay",
          city: "Phnom Penh",
        },
      }),
    });

    try {
      render(
        <LocationPickerMap
          latitude={11.5564}
          longitude={104.9282}
          onChange={handleChange}
          onApplyAddress={handleApply}
          restrictedDistrict="Toul Kork"
        />,
      );

      // Wait for geocode result
      expect(
        await screen.findByText(
          /Outside District Jurisdiction \(Toul Kork\):/i,
        ),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          /Pinned location is outside your assigned district \(Toul Kork\)\. Address cannot be filled\./i,
        ),
      ).toBeInTheDocument();

      const fillBtns = screen.getAllByRole("button", {
        name: /Can't Fill Address/i,
      });
      expect(fillBtns.length).toBeGreaterThanOrEqual(1);
      fillBtns.forEach((btn) => {
        expect(btn).toBeDisabled();
      });

      // Clicking disabled button should not trigger onApplyAddress
      fireEvent.click(fillBtns[0]);
      expect(handleApply).not.toHaveBeenCalled();
    } finally {
      global.fetch = originalFetch;
    }
  });

  it("enables fill button when location matches restrictedDistrict", async () => {
    const handleChange = vi.fn();
    const handleApply = vi.fn();

    const originalFetch = global.fetch;
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        display_name: "Street 289, Toul Kork, Phnom Penh",
        address: {
          city_district: "Toul Kork",
          road: "Street 289",
          city: "Phnom Penh",
        },
      }),
    });

    try {
      render(
        <LocationPickerMap
          latitude={11.5768}
          longitude={104.8966}
          onChange={handleChange}
          onApplyAddress={handleApply}
          restrictedDistrict="Toul Kork"
        />,
      );

      expect(
        await screen.findByText(/Detected Pin Address:/i),
      ).toBeInTheDocument();
      expect(
        screen.queryByText(/Outside District Jurisdiction/i),
      ).not.toBeInTheDocument();

      const fillBtn = await screen.findByRole("button", {
        name: /Fill Address/i,
      });
      expect(fillBtn).toBeInTheDocument();
      expect(fillBtn).not.toBeDisabled();

      fireEvent.click(fillBtn);
      expect(handleApply).toHaveBeenCalledWith(
        expect.objectContaining({
          district: "Toul Kork",
          street: "Street 289",
        }),
      );
    } finally {
      global.fetch = originalFetch;
    }
  });
});
