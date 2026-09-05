// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import BinLocationPreviewMap from "./BinLocationPreviewMap";

// Mock react-leaflet components to avoid canvas / webgl / DOM sizing issues in JSDOM
vi.mock("react-leaflet", () => ({
  MapContainer: ({
    children,
    className,
  }: {
    children: React.ReactNode;
    className?: string;
  }) => (
    <div data-testid="mock-map-container" className={className}>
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
    getZoom: () => 14,
    invalidateSize: vi.fn(),
  }),
  useMapEvents: () => ({}),
}));

describe("BinLocationPreviewMap Smoke Tests", () => {
  it("renders location preview map with bin information and coordinates", () => {
    render(
      <BinLocationPreviewMap
        latitude={11.5564}
        longitude={104.9282}
        binName="SMART-BIN-001"
        locationName="Riverside Park Zone A"
        fillLevelPct={85}
        height="320px"
      />,
    );

    expect(screen.getByTestId("mock-map-container")).toBeInTheDocument();
    expect(screen.getByTestId("mock-marker")).toHaveAttribute(
      "data-lat",
      "11.5564",
    );
    expect(screen.getByTestId("mock-marker")).toHaveAttribute(
      "data-lng",
      "104.9282",
    );
    expect(screen.getByText("SMART-BIN-001")).toBeInTheDocument();
    expect(screen.getAllByText("Riverside Park Zone A")[0]).toBeInTheDocument();
    expect(screen.getByText(/Fill Level:\s*85%/i)).toBeInTheDocument();
  });

  it("renders fallback for missing location name gracefully", () => {
    render(
      <BinLocationPreviewMap
        latitude={11.56}
        longitude={104.92}
        binName="SMART-BIN-002"
        locationName={null}
      />,
    );

    expect(screen.getByText("SMART-BIN-002")).toBeInTheDocument();
    expect(screen.getByText("11.560000, 104.920000")).toBeInTheDocument();
  });
});
