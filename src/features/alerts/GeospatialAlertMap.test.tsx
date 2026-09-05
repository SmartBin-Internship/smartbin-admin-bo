// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import GeospatialAlertMap from "./GeospatialAlertMap";
import { AlertItem } from "@/services/alert.service";

const mockAlerts: AlertItem[] = [
  {
    id: "alert-1",
    binId: "bin-1",
    sourceType: "SMARTBIN",
    source: "Bin Central 1",
    subSource: "Fill Sensor",
    title: "Critical Fill Level",
    description: "Bin 001 exceeded 95%",
    severity: "CRITICAL",
    status: "NEW",
    timestamp: "2026-01-01T00:00:00Z",
    createdAt: "2026-01-01T00:00:00Z",
    latitude: 11.5564,
    longitude: 104.9282,
    locationName: "Central Market",
  },
  {
    id: "alert-2",
    binId: "bin-2",
    sourceType: "SMARTBIN",
    source: "Bin Riverside 2",
    subSource: "Battery Sensor",
    title: "Warning Battery Low",
    description: "Bin 002 battery is low",
    severity: "WARNING",
    status: "NEW",
    timestamp: "2026-01-01T00:00:00Z",
    createdAt: "2026-01-01T00:00:00Z",
    latitude: 11.56,
    longitude: 104.93,
    locationName: "Riverside",
  },
];

describe("GeospatialAlertMap Smoke Tests", () => {
  it("renders geospatial alert map with severity filter tabs and controls", () => {
    const handleSelectSeverity = vi.fn();
    const handleSelectAlert = vi.fn();

    render(
      <GeospatialAlertMap
        alerts={mockAlerts}
        selectedSeverity="all"
        onSelectSeverity={handleSelectSeverity}
        onSelectAlert={handleSelectAlert}
      />,
    );

    expect(screen.getByText(/All \(/i)).toBeInTheDocument();
    expect(screen.getByText(/Critical \(/i)).toBeInTheDocument();
    expect(screen.getByText(/Warning \(/i)).toBeInTheDocument();
  });

  it("handles clicking severity filter tab", () => {
    const handleSelectSeverity = vi.fn();

    render(
      <GeospatialAlertMap
        alerts={mockAlerts}
        selectedSeverity="all"
        onSelectSeverity={handleSelectSeverity}
      />,
    );

    const criticalBtn = screen.getByRole("button", { name: /Critical/i });
    fireEvent.click(criticalBtn);
    expect(handleSelectSeverity).toHaveBeenCalledWith("CRITICAL");
  });
});
