// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import React from "react";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  act,
} from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import AnalyticsReportsPage from "./page";
import * as reportService from "@/services/report.service";
import * as pdfExport from "@/features/reports/utils/pdfExport";

// Mock pdfExport
vi.mock("@/features/reports/utils/pdfExport", () => ({
  generatePlatformAnalyticsPDF: vi.fn(),
}));

// Mock report services
vi.mock("@/services/report.service", () => ({
  fetchPlatformStats: vi.fn(),
  fetchDeviceUsage: vi.fn(),
  fetchOwnerAnalytics: vi.fn(),
  fetchPlatformPerformance: vi.fn(),
  fetchReportKpis: vi.fn(),
  fetchWeeklyTrends: vi.fn(),
  fetchDistrictStats: vi.fn(),
  downloadReportFile: vi.fn(),
}));

describe("AnalyticsReportsPage PDF Export & Synchronization", () => {
  const mockPlatformStats30d = {
    period: { range: "30d", startDate: "", endDate: "" },
    smartBins: {
      total: 200,
      available: 150,
      warning: 30,
      full: 20,
      offline: 0,
      maintenance: 0,
      avgFillLevelPct: 45,
    },
    gateways: { total: 10, online: 10, offline: 0, onlineRatePct: 100 },
    users: {
      totalOwners: 5,
      activeOwners: 5,
      totalCollectors: 10,
      activeCollectors: 10,
    },
    wasteAndOperations: {
      totalWasteKg: 50000,
      totalWasteTons: 50,
      wasteTrendPct: 5,
      collectionTrips: 100,
      tripsTrendPct: 2,
      overflowsPrevented: 10,
      overflowsTrendPct: 5,
      avgResponseTimeMins: 20,
      responseDiffMins: -2,
    },
    alerts: {
      total: 5,
      resolved: 5,
      active: 0,
      critical: 0,
      resolutionRatePct: 100,
    },
  };

  const mockPlatformStats7d = {
    ...mockPlatformStats30d,
    period: { range: "7d", startDate: "", endDate: "" },
    wasteAndOperations: {
      ...mockPlatformStats30d.wasteAndOperations,
      totalWasteTons: 12,
    },
  };

  const mockKpis7d = {
    wasteCollected: "12 Tons",
    wasteTrend: "+3%",
    collectionsDone: 25,
    collectionsTrend: "+1%",
    overflowPrevented: 2,
    overflowTrend: "+5%",
    avgPickupTime: "18 mins",
    pickupTrend: "-4 mins",
  };

  const mockDistricts7d = [
    {
      district: "Daun Penh",
      totalBins: 50,
      avgFillLevel: 60,
      status: "Optimal" as const,
      topWasteType: "Plastic",
      totalPickups: 30,
    },
  ];

  const mockOwners7d = {
    summary: {
      totalOwners: 5,
      activeOwners: 5,
      inactiveOwners: 0,
      totalBinsManaged: 200,
      avgBinsPerOwner: 40,
      totalWasteCollectedKg: 12000,
      totalWasteCollectedTons: 12,
      avgWastePerOwnerTons: 2.4,
    },
    owners: [],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(reportService.fetchPlatformStats).mockResolvedValue(
      mockPlatformStats30d,
    );
    vi.mocked(reportService.fetchReportKpis).mockResolvedValue({
      wasteCollected: "50 Tons",
      wasteTrend: "+5%",
      collectionsDone: 100,
      collectionsTrend: "+2%",
      overflowPrevented: 10,
      overflowTrend: "+5%",
      avgPickupTime: "20 mins",
      pickupTrend: "-2 mins",
    });
    vi.mocked(reportService.fetchWeeklyTrends).mockResolvedValue([]);
    vi.mocked(reportService.fetchDistrictStats).mockResolvedValue([]);
    vi.mocked(reportService.fetchDeviceUsage).mockResolvedValue({
      smartBins: {
        total: 200,
        fillLevelDistribution: {
          low_0_25: 50,
          moderate_26_50: 100,
          elevated_51_75: 30,
          critical_76_100: 20,
        },
        batteryHealthDistribution: {
          high_above_80: 180,
          medium_20_to_80: 20,
          low_below_20: 0,
        },
        statusDistribution: {
          available: 150,
          warning: 30,
          full: 20,
          offline: 0,
          maintenance: 0,
        },
        topUtilizedBins: [],
      },
      gateways: {
        total: 10,
        online: 10,
        offline: 0,
        onlineRatePct: 100,
        avgBinsPerGateway: 20,
        maxBinsConnected: 25,
        gatewayList: [],
      },
      telemetry: { totalReadings: 5000, avgRssi: -75, avgSnr: 9 },
    });
    vi.mocked(reportService.fetchOwnerAnalytics).mockResolvedValue(
      mockOwners7d,
    );
    vi.mocked(reportService.fetchPlatformPerformance).mockResolvedValue({
      overflowPrevention: {
        overflowsPrevented: 10,
        overflowsTrendPct: 5,
        efficiencyRatePct: 95,
      },
      responseTime: {
        avgResponseTimeMins: 20,
        prevResponseTimeMins: 22,
        diffMins: -2,
        status: "Normal",
      },
      alertResolution: {
        totalAlerts: 5,
        resolvedAlerts: 5,
        resolutionRatePct: 100,
        bySeverity: {
          critical: { total: 1, resolved: 1 },
          high: { total: 1, resolved: 1 },
          medium: { total: 2, resolved: 2 },
          low: { total: 1, resolved: 1 },
        },
      },
      collectionEfficiency: {
        totalCollections: 100,
        avgFillBeforePct: 80,
        optimalPickups: 90,
        standardPickups: 10,
        prematurePickups: 0,
        efficiencyRatePct: 90,
      },
      telemetryQuality: {
        totalPackets: 5000,
        avgRssi: -75,
        avgSnr: 9,
        signalQuality: "Good",
      },
    });
  });

  it("fetches all sections atomically for the selected filter during PDF export", async () => {
    render(<AnalyticsReportsPage />);

    // Wait for initial load to finish
    await waitFor(() => {
      expect(screen.queryByText("Loading...")).toBeNull();
      expect(screen.getByText("Export CSV/PDF")).toBeInTheDocument();
    });

    // Mock 7D specific responses for the export fetch
    vi.mocked(reportService.fetchPlatformStats).mockResolvedValue(
      mockPlatformStats7d,
    );
    vi.mocked(reportService.fetchReportKpis).mockResolvedValue(mockKpis7d);
    vi.mocked(reportService.fetchDistrictStats).mockResolvedValue(
      mockDistricts7d,
    );
    vi.mocked(reportService.fetchOwnerAnalytics).mockResolvedValue(
      mockOwners7d,
    );

    // Switch filter to 7D
    const btn7d = screen.getByRole("button", { name: "7D" });
    fireEvent.click(btn7d);

    // Wait for 7D filter load to finish
    await waitFor(() => {
      expect(screen.queryByText("Loading...")).toBeNull();
      expect(screen.getByText("Export CSV/PDF")).toBeInTheDocument();
    });

    // Open dropdown via keyboard
    const exportBtn = screen.getByText("Export CSV/PDF").closest("button")!;
    fireEvent.keyDown(exportBtn, { key: "Enter" });

    // Click Export PDF Document item
    const pdfItem = await screen.findByText("Export PDF Document");
    fireEvent.click(pdfItem);

    // Verify all endpoints were called with the active 7D filter atomically
    await waitFor(() => {
      expect(reportService.fetchPlatformStats).toHaveBeenCalledWith(
        expect.objectContaining({ range: "7d" }),
      );
      expect(reportService.fetchReportKpis).toHaveBeenCalledWith(
        expect.objectContaining({ range: "7d" }),
      );
      expect(reportService.fetchDistrictStats).toHaveBeenCalledWith(
        expect.objectContaining({ range: "7d" }),
      );
      expect(reportService.fetchOwnerAnalytics).toHaveBeenCalledWith(
        expect.objectContaining({ range: "7d" }),
      );
      expect(reportService.fetchDeviceUsage).toHaveBeenCalledWith(
        expect.objectContaining({ range: "7d" }),
      );
      expect(reportService.fetchPlatformPerformance).toHaveBeenCalledWith(
        expect.objectContaining({ range: "7d" }),
      );
    });

    // Verify generatePlatformAnalyticsPDF was called with the atomically resolved datasets
    await waitFor(() => {
      expect(pdfExport.generatePlatformAnalyticsPDF).toHaveBeenCalledWith(
        expect.objectContaining({
          timeRange: "7d",
          platformStats: mockPlatformStats7d,
          kpis: mockKpis7d,
          districts: mockDistricts7d,
          owners: mockOwners7d,
        }),
      );
    });
  }, 15000);

  it("disables export button while a filter request is loading", async () => {
    let resolvePlatformStats: (
      value:
        reportService.PlatformStats | PromiseLike<reportService.PlatformStats>,
    ) => void = () => {};
    vi.mocked(reportService.fetchPlatformStats).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolvePlatformStats = resolve;
        }),
    );

    render(<AnalyticsReportsPage />);

    // Export button should be disabled and show loading indicator
    const loadingSpan = screen.getByText("Loading...");
    const exportBtn = loadingSpan.closest("button");
    expect(exportBtn).toBeDisabled();

    // Resolve fetch
    await act(async () => {
      resolvePlatformStats(mockPlatformStats30d);
    });

    await waitFor(
      () => {
        expect(screen.queryByText("Loading...")).toBeNull();
      },
      { timeout: 3000 },
    );

    const readyExportBtn = screen
      .getAllByText("Export CSV/PDF")[0]
      .closest("button");
    expect(readyExportBtn).not.toBeDisabled();
  });

  it("blocks PDF generation when critical datasets fail to load", async () => {
    render(<AnalyticsReportsPage />);

    await waitFor(() => {
      expect(screen.queryByText("Loading...")).toBeNull();
    });

    // Make export fetches fail
    vi.mocked(reportService.fetchPlatformStats).mockRejectedValue(
      new Error("Network Error"),
    );
    vi.mocked(reportService.fetchReportKpis).mockRejectedValue(
      new Error("Network Error"),
    );
    vi.mocked(reportService.fetchDistrictStats).mockRejectedValue(
      new Error("Network Error"),
    );
    vi.mocked(reportService.fetchOwnerAnalytics).mockRejectedValue(
      new Error("Network Error"),
    );

    const exportBtn = screen
      .getAllByText("Export CSV/PDF")[0]
      .closest("button")!;
    fireEvent.keyDown(exportBtn, { key: "Enter" });

    const pdfItem = await screen.findByText("Export PDF Document");
    fireEvent.click(pdfItem);

    await waitFor(() => {
      expect(
        screen.getByText(/Failed to generate PDF export/i),
      ).toBeInTheDocument();
    });

    expect(pdfExport.generatePlatformAnalyticsPDF).not.toHaveBeenCalled();
  });

  it("surfaces error retry banner and clears stale state on complete platform request failure", async () => {
    vi.mocked(reportService.fetchPlatformStats).mockRejectedValue(
      new Error("Platform fetch error"),
    );
    vi.mocked(reportService.fetchReportKpis).mockRejectedValue(
      new Error("KPI fetch error"),
    );
    vi.mocked(reportService.fetchWeeklyTrends).mockRejectedValue(
      new Error("Trends fetch error"),
    );
    vi.mocked(reportService.fetchDistrictStats).mockRejectedValue(
      new Error("District fetch error"),
    );

    render(<AnalyticsReportsPage />);

    // Error banner should be displayed
    await waitFor(() => {
      expect(
        screen.getByText(/Failed to load platform analytics data/i),
      ).toBeInTheDocument();
    });

    const retryBtn = screen.getByRole("button", { name: /Retry/i });
    expect(retryBtn).toBeInTheDocument();

    // Re-mock success
    vi.mocked(reportService.fetchPlatformStats).mockResolvedValue(
      mockPlatformStats30d,
    );
    vi.mocked(reportService.fetchReportKpis).mockResolvedValue({
      wasteCollected: "50 Tons",
      wasteTrend: "+5%",
      collectionsDone: 100,
      collectionsTrend: "+2%",
      overflowPrevented: 10,
      overflowTrend: "+5%",
      avgPickupTime: "20 mins",
      pickupTrend: "-2 mins",
    });
    vi.mocked(reportService.fetchWeeklyTrends).mockResolvedValue([]);
    vi.mocked(reportService.fetchDistrictStats).mockResolvedValue([]);

    // Click retry
    fireEvent.click(retryBtn);

    // Error banner should disappear once resolved
    await waitFor(() => {
      expect(
        screen.queryByText(/Failed to load platform analytics data/i),
      ).toBeNull();
    });
  });

  it("surfaces partial failure warning when some platform sections fail", async () => {
    vi.mocked(reportService.fetchPlatformStats).mockResolvedValue(
      mockPlatformStats30d,
    );
    vi.mocked(reportService.fetchReportKpis).mockRejectedValue(
      new Error("KPI fetch failed"),
    );
    vi.mocked(reportService.fetchWeeklyTrends).mockResolvedValue([]);
    vi.mocked(reportService.fetchDistrictStats).mockResolvedValue([]);

    render(<AnalyticsReportsPage />);

    await waitFor(() => {
      expect(
        screen.getByText(
          /Partially failed to load platform analytics \(KPIs\)/i,
        ),
      ).toBeInTheDocument();
    });
  });

  it("surfaces error banner when tab request fails (e.g. device usage)", async () => {
    render(<AnalyticsReportsPage />);

    await waitFor(() => {
      expect(screen.queryByText("Loading...")).toBeNull();
    });

    vi.mocked(reportService.fetchDeviceUsage).mockRejectedValue(
      new Error("Usage fetch failed"),
    );

    const deviceTab = screen.getAllByRole("button", {
      name: /SmartBin & Gateway Usage/i,
    })[0];
    fireEvent.click(deviceTab);

    await waitFor(() => {
      expect(
        screen.getByText(/Failed to load device usage analytics/i),
      ).toBeInTheDocument();
    });
  });
});
