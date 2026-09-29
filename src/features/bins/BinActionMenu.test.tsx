// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import BinActionMenu from "./BinActionMenu";
import { SmartBinRecord, BinStatusEnum } from "@/services/bin.service";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

const mockBin: SmartBinRecord = {
  id: "bin-101",
  ownerId: "owner-1",
  deviceEui: "1213141516171819",
  name: "DuanPenh #01",
  locationName: "Khan Daun Penh",
  latitude: 11.572,
  longitude: 104.024,
  binDepthCm: 100,
  warningThreshold: 80,
  criticalThreshold: 90,
  createdAt: "2026-09-01T00:00:00Z",
  updatedAt: "2026-09-01T00:00:00Z",
  status: {
    id: "stat-1",
    binId: "bin-101",
    status: BinStatusEnum.AVAILABLE,
    fillLevelPct: 45,
    batteryPct: 88,
    recordedAt: "2026-09-05T00:00:00Z",
  },
};

describe("BinActionMenu Component", () => {
  const onViewDetails = vi.fn();
  const onEdit = vi.fn();
  const onAssignOwner = vi.fn();
  const onToggleMaintenance = vi.fn();
  const onDelete = vi.fn();
  const onLocateOnMap = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders trigger button and opens menu with actions when clicked", () => {
    render(
      <BinActionMenu
        bin={mockBin}
        onViewDetails={onViewDetails}
        onEdit={onEdit}
        onAssignOwner={onAssignOwner}
        onToggleMaintenance={onToggleMaintenance}
        onDelete={onDelete}
        onLocateOnMap={onLocateOnMap}
      />,
    );

    const triggerBtn = screen.getByTitle("Bin Actions");
    expect(triggerBtn).toBeDefined();

    // Menu should not be open initially
    expect(screen.queryByText("Telemetry, fill history & status")).toBeNull();

    // Click trigger
    fireEvent.click(triggerBtn);

    // Menu header displays bin info
    expect(screen.getByText("DuanPenh #01")).toBeDefined();
    expect(screen.getByText("1213141516171819")).toBeDefined();
    expect(screen.getByText("45% fill")).toBeDefined();

    // Menu items are rendered
    expect(screen.getByText("View Details")).toBeDefined();
    expect(screen.getByText("Locate on Map")).toBeDefined();
    expect(screen.getByText("Edit Configuration")).toBeDefined();
    expect(screen.getByText("Assign Owner")).toBeDefined();
    expect(screen.getByText("Maintenance Mode")).toBeDefined();
    expect(screen.getByText("Delete Bin")).toBeDefined();
  });

  it("invokes callbacks when clicking action items", () => {
    render(
      <BinActionMenu
        bin={mockBin}
        onViewDetails={onViewDetails}
        onEdit={onEdit}
        onAssignOwner={onAssignOwner}
        onToggleMaintenance={onToggleMaintenance}
        onDelete={onDelete}
        onLocateOnMap={onLocateOnMap}
      />,
    );

    fireEvent.click(screen.getByTitle("Bin Actions"));

    // Click View Details
    fireEvent.click(screen.getByText("View Details"));
    expect(onViewDetails).toHaveBeenCalledWith(mockBin);

    // Reopen menu and click Edit
    fireEvent.click(screen.getByTitle("Bin Actions"));
    fireEvent.click(screen.getByText("Edit Configuration"));
    expect(onEdit).toHaveBeenCalledWith(mockBin);

    // Reopen menu and click Locate on Map
    fireEvent.click(screen.getByTitle("Bin Actions"));
    fireEvent.click(screen.getByText("Locate on Map"));
    expect(onLocateOnMap).toHaveBeenCalledWith(mockBin);

    // Reopen menu and click Assign Owner
    fireEvent.click(screen.getByTitle("Bin Actions"));
    fireEvent.click(screen.getByText("Assign Owner"));
    expect(onAssignOwner).toHaveBeenCalledWith(mockBin);

    // Reopen menu and click Maintenance Mode
    fireEvent.click(screen.getByTitle("Bin Actions"));
    fireEvent.click(screen.getByText("Maintenance Mode"));
    expect(onToggleMaintenance).toHaveBeenCalledWith(mockBin);

    // Reopen menu and click Delete Bin
    fireEvent.click(screen.getByTitle("Bin Actions"));
    fireEvent.click(screen.getByText("Delete Bin"));
    expect(onDelete).toHaveBeenCalledWith(mockBin);
  });

  it("closes on Escape key press", () => {
    render(
      <BinActionMenu
        bin={mockBin}
        onViewDetails={onViewDetails}
        onEdit={onEdit}
        onAssignOwner={onAssignOwner}
        onToggleMaintenance={onToggleMaintenance}
        onDelete={onDelete}
        onLocateOnMap={onLocateOnMap}
      />,
    );

    fireEvent.click(screen.getByTitle("Bin Actions"));
    expect(screen.getByText("View Details")).toBeDefined();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByText("View Details")).toBeNull();
  });
});
