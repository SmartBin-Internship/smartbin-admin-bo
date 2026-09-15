// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import GatewayLocationPreviewMap from "./GatewayLocationPreviewMap";

// Mock react-leaflet components to avoid canvas / DOM sizing issues in JSDOM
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
  Circle: ({
    center,
    radius,
  }: {
    center: [number, number];
    radius: number;
  }) => (
    <div
      data-testid="mock-circle"
      data-lat={center[0]}
      data-lng={center[1]}
      data-radius={radius}
    />
  ),
  useMap: () => ({
    setView: vi.fn(),
    flyTo: vi.fn(),
    getZoom: () => 15,
    invalidateSize: vi.fn(),
  }),
  useMapEvents: () => ({}),
}));

describe("GatewayLocationPreviewMap Smoke Tests", () => {
  const defaultProps = {
    latitude: 11.5448,
    longitude: 104.9123,
    gatewayName: "Mean Chey - #001",
    eui: "AA555A0000000006",
    locationName: "Khan Mean Chey • (Street 10MC)",
    district: "Meanchey",
    isOnline: true,
  };

  it("renders gateway location map container and markers", () => {
    render(<GatewayLocationPreviewMap {...defaultProps} />);

    expect(screen.getByTestId("mock-map-container")).toBeInTheDocument();
    expect(screen.getByTestId("mock-circle")).toHaveAttribute(
      "data-radius",
      "450",
    );
    expect(screen.getByText("Mean Chey - #001")).toBeInTheDocument();
    expect(screen.getByText(/AA555A0000000006/i)).toBeInTheDocument();
    expect(screen.getByText(/LoRa ~450m/i)).toBeInTheDocument();
    expect(screen.getAllByText("11.54480, 104.91230").length).toBeGreaterThan(
      0,
    );
  });

  it("renders connected SmartBin markers when provided", () => {
    const connectedBins = [
      {
        id: "bin-001",
        name: "MeanChey-01",
        latitude: 11.5452,
        longitude: 104.9128,
        status: { fillLevelPct: 75, status: "AVAILABLE" },
      },
      {
        id: "bin-002",
        name: "MeanChey-02",
        latitude: 11.546,
        longitude: 104.913,
        status: { fillLevelPct: 92, status: "FULL" },
      },
    ];

    render(
      <GatewayLocationPreviewMap
        {...defaultProps}
        connectedBins={connectedBins}
      />,
    );

    const markers = screen.getAllByTestId("mock-marker");
    // 1 gateway marker + 2 bin markers = 3 total markers
    expect(markers.length).toBe(3);
    expect(screen.getByText("MeanChey-01")).toBeInTheDocument();
    expect(screen.getByText("MeanChey-02")).toBeInTheDocument();
    expect(screen.getByText(/2 linked/i)).toBeInTheDocument();
  });

  it("provides Google Maps navigation link with correct query coordinates", () => {
    render(<GatewayLocationPreviewMap {...defaultProps} />);

    const link = screen.getByRole("link", { name: /open in google maps/i });
    expect(link).toHaveAttribute(
      "href",
      "https://www.google.com/maps?q=11.5448,104.9123",
    );
  });
});
