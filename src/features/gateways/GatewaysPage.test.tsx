// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import GatewaysPage from "./GatewaysPage";
import * as gatewayService from "@/services/gateway.service";
import * as binService from "@/services/bin.service";
import * as authService from "@/services/auth.service";

// Mock LocationPickerMap
vi.mock("@/components/map/LocationPickerMap", () => ({
  __esModule: true,
  default: () => <div data-testid="mock-location-picker-map" />,
}));

const mockGateways: gatewayService.GatewayRecord[] = [
  {
    id: "gw-1",
    name: "Daun Penh Gateway",
    eui: "1111222233334444",
    district: "Daun Penh",
    locationName: "Riverside Road, Daun Penh",
    isOnline: true,
    lastSeenAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    bins: [],
    connectedBinsCount: 0,
  },
  {
    id: "gw-2",
    name: "Daun Penh Gateway Mentioning Sen Sok",
    eui: "5555666677778888",
    district: "Daun Penh",
    locationName: "Route 5 • Near Sen Sok Border",
    isOnline: false,
    lastSeenAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    bins: [],
    connectedBinsCount: 0,
  },
  {
    id: "gw-3",
    name: "Sen Sok Gateway",
    eui: "9999000011112222",
    district: "Sen Sok",
    locationName: "Aeon 2, Sen Sok",
    isOnline: true,
    lastSeenAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    bins: [],
    connectedBinsCount: 0,
  },
];

describe("GatewaysPage District Jurisdiction & Access Control", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(gatewayService, "fetchGatewaysApi").mockResolvedValue(
      mockGateways,
    );
    vi.spyOn(gatewayService, "fetchGatewayStatsApi").mockResolvedValue({
      total: 3,
      online: 2,
      offline: 1,
      totalConnectedBins: 0,
    });
  });

  it("shows nothing and disables all actions when Sub-Admin has no district assigned", async () => {
    vi.spyOn(authService, "getStoredUser").mockReturnValue({
      id: "sub-nodistrict",
      name: "No District SubAdmin",
      email: "subadmin@test.com",
      role: "SUB_ADMIN",
      district: null,
    });

    render(<GatewaysPage />);

    // Warning banner should be rendered
    expect(
      await screen.findByText(/No District Jurisdiction Assigned/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /Your Sub-Administrator account does not have a designated municipal district assigned/i,
      ),
    ).toBeInTheDocument();

    // Should show "No Gateways Found" (empty state)
    expect(screen.getByText(/No Gateways Found/i)).toBeInTheDocument();

    // Register Gateway button should NOT be rendered
    expect(
      screen.queryByRole("button", { name: /Register Gateway/i }),
    ).not.toBeInTheDocument();

    // Filter bar shows "No District Assigned" badge
    expect(screen.getByText(/No District Assigned/i)).toBeInTheDocument();
  });

  it("filters gateways by district and denies gateway with location text mismatch", async () => {
    vi.spyOn(authService, "getStoredUser").mockReturnValue({
      id: "sub-sensok",
      name: "Sen Sok SubAdmin",
      email: "sensok@test.com",
      role: "SUB_ADMIN",
      district: "Sen Sok",
    });

    render(<GatewaysPage />);

    // Should display Sen Sok gateway
    expect(await screen.findByText("Sen Sok Gateway")).toBeInTheDocument();

    // Should NOT display Daun Penh gateway
    expect(screen.queryByText("Daun Penh Gateway")).not.toBeInTheDocument();

    // CRITICAL FIX TEST: Should NOT display "Daun Penh Gateway Mentioning Sen Sok"
    // even though its locationName contains "Sen Sok"
    expect(
      screen.queryByText("Daun Penh Gateway Mentioning Sen Sok"),
    ).not.toBeInTheDocument();

    // Register Gateway button is allowed for Sub-Admin with assigned district
    expect(
      screen.getByRole("button", { name: /Register Gateway/i }),
    ).toBeInTheDocument();
  });

  it("allows Super-Admin to see all gateways and register gateways", async () => {
    vi.spyOn(authService, "getStoredUser").mockReturnValue({
      id: "super-admin",
      name: "Global Admin",
      email: "admin@test.com",
      role: "SUPER_ADMIN",
    });

    render(<GatewaysPage />);

    expect(await screen.findByText("Daun Penh Gateway")).toBeInTheDocument();
    expect(
      screen.getByText("Daun Penh Gateway Mentioning Sen Sok"),
    ).toBeInTheDocument();
    expect(screen.getByText("Sen Sok Gateway")).toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: /Register Gateway/i }),
    ).toBeInTheDocument();
  });

  it("restricts bin loading to Sub-Admin district when opening assign bins modal", async () => {
    vi.spyOn(authService, "getStoredUser").mockReturnValue({
      id: "sub-sensok",
      name: "Sen Sok SubAdmin",
      email: "sensok@test.com",
      role: "SUB_ADMIN",
      district: "Sen Sok",
    });

    const fetchBinsSpy = vi
      .spyOn(binService, "fetchBinsApi")
      .mockResolvedValue([
        {
          id: "bin-ss-1",
          name: "Sen Sok Bin 1",
          deviceEui: "SS001",
          district: "Sen Sok",
          ownerId: "o1",
          binDepthCm: 100,
          warningThreshold: 80,
          criticalThreshold: 90,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        {
          id: "bin-dp-rogue",
          name: "Daun Penh Rogue Bin",
          deviceEui: "DP999",
          district: "Daun Penh",
          ownerId: "o1",
          binDepthCm: 100,
          warningThreshold: 80,
          criticalThreshold: 90,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ]);

    vi.spyOn(gatewayService, "fetchGatewayByIdApi").mockResolvedValue(
      mockGateways[2],
    );

    render(<GatewaysPage />);

    expect(await screen.findByText("Sen Sok Gateway")).toBeInTheDocument();

    // Open action menu for Sen Sok Gateway
    const actionMenuBtns = screen.getAllByRole("button", {
      name: /Gateway actions/i,
    });
    fireEvent.click(actionMenuBtns[0]);

    // Click Manage Bins
    const manageBinsBtn = await screen.findByText("Manage Bins");
    fireEvent.click(manageBinsBtn);

    // Verify fetchBinsApi was invoked with Sub-Admin's assigned district
    await waitFor(() => {
      expect(fetchBinsSpy).toHaveBeenCalledWith({ district: "Sen Sok" });
    });

    // In modal, only Sen Sok bin is shown, rogue Daun Penh bin is filtered out
    expect(await screen.findByText("Sen Sok Bin 1")).toBeInTheDocument();
    expect(screen.queryByText("Daun Penh Rogue Bin")).not.toBeInTheDocument();
  });

  it("re-validates every selected bin ID and rejects cross-district bin in handleAssignBins", async () => {
    vi.spyOn(authService, "getStoredUser").mockReturnValue({
      id: "sub-sensok",
      name: "Sen Sok SubAdmin",
      email: "sensok@test.com",
      role: "SUB_ADMIN",
      district: "Sen Sok",
    });

    // Simulate returning a foreign bin in allBins
    vi.spyOn(binService, "fetchBinsApi").mockResolvedValue([
      {
        id: "bin-foreign",
        name: "Foreign Bin",
        deviceEui: "FR001",
        district: "Daun Penh",
        ownerId: "o1",
        binDepthCm: 100,
        warningThreshold: 80,
        criticalThreshold: 90,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ]);

    const assignSpy = vi
      .spyOn(gatewayService, "assignBinsToGatewayApi")
      .mockResolvedValue({
        id: "gw-3",
      } as unknown as gatewayService.GatewayRecord);

    vi.spyOn(gatewayService, "fetchGatewayByIdApi").mockResolvedValue({
      ...mockGateways[2],
      bins: [
        { id: "bin-foreign", name: "Foreign Bin" },
      ] as unknown as gatewayService.GatewayRecord["bins"],
    });

    render(<GatewaysPage />);

    expect(await screen.findByText("Sen Sok Gateway")).toBeInTheDocument();

    // Open action menu
    const actionMenuBtns = screen.getAllByRole("button", {
      name: /Gateway actions/i,
    });
    fireEvent.click(actionMenuBtns[0]);

    const manageBinsBtn = await screen.findByText("Manage Bins");
    fireEvent.click(manageBinsBtn);

    // Click Save Bin Assignments
    const saveBtn = await screen.findByRole("button", {
      name: /Save Bin Assignments/i,
    });
    fireEvent.click(saveBtn);

    // API must NOT be called and error message must be displayed
    expect(assignSpy).not.toHaveBeenCalled();
    expect(
      await screen.findByText(
        /Forbidden: Cannot assign smart bins outside your assigned district jurisdiction \(Sen Sok\)\./i,
      ),
    ).toBeInTheDocument();
  });
});
