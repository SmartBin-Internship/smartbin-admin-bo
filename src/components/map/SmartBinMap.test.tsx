// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import SmartBinMap, { BinMarker } from "./SmartBinMap";

// Mock react-leaflet
vi.mock("react-leaflet", () => ({
  MapContainer: ({
    children,
    className,
  }: {
    children: React.ReactNode;
    className?: string;
  }) => (
    <div data-testid="mock-smartbin-map" className={className}>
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
    fitBounds: vi.fn(),
    getZoom: () => 14,
    invalidateSize: vi.fn(),
  }),
}));

const mockMarkers: BinMarker[] = [
  {
    id: "bin-map-1",
    latitude: 11.5564,
    longitude: 104.9282,
    status: "online",
    name: "Bin Central 101",
    locationName: "Central Market",
    batteryPct: 88,
  },
  {
    id: "bin-map-2",
    latitude: 11.56,
    longitude: 104.92,
    status: "offline",
    name: "Bin Riverside 202",
    locationName: "Riverside Zone B",
    batteryPct: 20,
  },
];

describe("SmartBinMap Smoke Tests", () => {
  it("renders the dashboard map with markers and status filter tags", () => {
    const handleSelectBin = vi.fn();

    render(
      <SmartBinMap
        bins={mockMarkers}
        unmappedCount={3}
        onSelectBin={handleSelectBin}
      />,
    );

    expect(screen.getByTestId("mock-smartbin-map")).toBeInTheDocument();
    expect(screen.getAllByTestId("mock-marker")).toHaveLength(2);
    expect(screen.getByText("Central Market")).toBeInTheDocument();
    expect(screen.getByText(/3\s*Unmapped Bins/i)).toBeInTheDocument();
  });

  it("renders status legend cards with counts and handles card interaction", () => {
    render(<SmartBinMap bins={mockMarkers} />);

    // Click offline filter card
    const offlineCard = screen.getAllByRole("button", { name: /Offline/i })[0];
    expect(offlineCard).toBeInTheDocument();
    fireEvent.click(offlineCard);

    expect(screen.getAllByTestId("mock-marker")).toHaveLength(2);
    expect(screen.getByText("Riverside Zone B")).toBeInTheDocument();
  });
});
