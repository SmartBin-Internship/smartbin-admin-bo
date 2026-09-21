// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import AlertDetailsDrawer from "./AlertDetailsDrawer";
import { AlertItem } from "@/services/alert.service";

describe("AlertDetailsDrawer", () => {
  const mockAlert: AlertItem = {
    id: "57993236-39a0-411f-9dc1-bc0207f35c2a",
    binId: "45b1c207-6d9a-4d65-b329-4de8ba84cef3",
    severity: "CRITICAL",
    sourceType: "SMARTBIN",
    source: "TK ng ha",
    subSource: "0908070605040302",
    title: "Maintenance Requested",
    description:
      'Owner requested maintenance for bin "TK ng ha" (sensor): Cher klg haa puuu . thom ha pu',
    timestamp: "10 mins ago",
    createdAt: new Date().toISOString(),
    status: "ACK",
    ownerName: "Bong TK",
    stationName: "Khan Toul Kork • (Street 528)",
    locationName: "Khan Toul Kork • (Street 528)",
    latitude: 11.5809,
    longitude: 104.8989,
    telemetrySnapshot: {
      fillLevelPct: 0,
    },
  };

  it("renders owner under Maintenance Requested title and displays only the problem in the message block", () => {
    const onClose = vi.fn();
    const onAcknowledge = vi.fn();
    const onToggleMaintenance = vi.fn();
    const onOpenResolve = vi.fn();

    render(
      <AlertDetailsDrawer
        alert={mockAlert}
        onClose={onClose}
        onAcknowledge={onAcknowledge}
        onToggleMaintenance={onToggleMaintenance}
        onOpenResolve={onOpenResolve}
      />,
    );

    // Title
    expect(
      screen.getByRole("heading", { level: 2, name: "Maintenance Requested" }),
    ).toBeInTheDocument();

    // Owner shown under title and in details card
    expect(screen.getByText("Owner:")).toBeInTheDocument();
    expect(screen.getAllByText("Bong TK")).toHaveLength(2);

    // Problem only in the message block (stripping "Owner requested maintenance for bin ...: ")
    expect(
      screen.getByText("Cher klg haa puuu . thom ha pu"),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/Owner requested maintenance for bin "TK ng ha"/),
    ).not.toBeInTheDocument();

    // Affected source & device details
    expect(screen.getByText("AFFECTED SOURCE & DEVICE")).toBeInTheDocument();
    expect(screen.getByText("TK ng ha")).toBeInTheDocument();
    expect(screen.getByText("0908070605040302")).toBeInTheDocument();
  });

  it("handles alert closing when close button is clicked", () => {
    const onClose = vi.fn();

    render(
      <AlertDetailsDrawer
        alert={mockAlert}
        onClose={onClose}
        onAcknowledge={vi.fn()}
        onToggleMaintenance={vi.fn()}
        onOpenResolve={vi.fn()}
      />,
    );

    const closeButton = screen.getByRole("button", { name: "" });
    fireEvent.click(closeButton);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
