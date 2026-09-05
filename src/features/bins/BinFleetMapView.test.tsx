// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import BinFleetMapView from "./BinFleetMapView";
import { SmartBinRecord, BinStatusEnum } from "@/services/bin.service";

// Mock react-leaflet
vi.mock("react-leaflet", () => ({
  MapContainer: ({
    children,
    className,
  }: {
    children: React.ReactNode;
    className?: string;
  }) => (
    <div data-testid="mock-fleet-map" className={className}>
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
    fitBounds: vi.fn(),
    flyTo: vi.fn(),
    setView: vi.fn(),
    invalidateSize: vi.fn(),
  }),
}));

const mockBins: SmartBinRecord[] = [
  {
    id: "bin-1",
    ownerId: "owner-1",
    name: "Bin Chamkar Mon 01",
    deviceEui: "EUI-001",
    latitude: 11.54,
    longitude: 104.92,
    locationName: "Chamkar Mon Zone",
    binDepthCm: 100,
    warningThreshold: 80,
    criticalThreshold: 90,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
    status: {
      id: "stat-1",
      binId: "bin-1",
      fillLevelPct: 45,
      batteryPct: 90,
      status: BinStatusEnum.AVAILABLE,
    },
  },
  {
    id: "bin-2",
    ownerId: "owner-1",
    name: "Bin Daun Penh 02",
    deviceEui: "EUI-002",
    latitude: 11.57,
    longitude: 104.93,
    locationName: "Riverside",
    binDepthCm: 100,
    warningThreshold: 80,
    criticalThreshold: 90,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
    status: {
      id: "stat-2",
      binId: "bin-2",
      fillLevelPct: 95,
      batteryPct: 75,
      status: BinStatusEnum.FULL,
    },
  },
];

describe("BinFleetMapView Smoke Tests", () => {
  it("renders fleet map with markers and fleet sidebar summary", () => {
    const handleViewDetails = vi.fn();
    const handleEdit = vi.fn();
    const handleLocate = vi.fn();

    render(
      <BinFleetMapView
        bins={mockBins}
        onViewDetails={handleViewDetails}
        onEdit={handleEdit}
        onLocateOnMap={handleLocate}
      />,
    );

    expect(screen.getByTestId("mock-fleet-map")).toBeInTheDocument();
    expect(screen.getAllByTestId("mock-marker")).toHaveLength(2);
    expect(screen.getAllByText("Bin Chamkar Mon 01")[0]).toBeInTheDocument();
    expect(screen.getAllByText("Bin Daun Penh 02")[0]).toBeInTheDocument();
  });

  it("filters fleet bins by clicking status filter buttons", () => {
    render(
      <BinFleetMapView
        bins={mockBins}
        onViewDetails={vi.fn()}
        onEdit={vi.fn()}
        onLocateOnMap={vi.fn()}
      />,
    );

    // Filter by Full
    const fullBtn = screen.getAllByRole("button", { name: /Full/ })[0];
    fireEvent.click(fullBtn);

    expect(screen.getAllByText("Bin Daun Penh 02")[0]).toBeInTheDocument();
  });
});
