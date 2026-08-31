import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  fetchPlatformStats,
  fetchDeviceUsage,
  fetchOwnerAnalytics,
  fetchPlatformPerformance,
  fetchReportKpis,
  fetchWeeklyTrends,
  fetchDistrictStats,
  downloadReportFile,
} from "./report.service";

describe("report.service", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("fetchPlatformStats makes GET request to /analytics/platform-stats", async () => {
    const mockData = {
      smartBins: { total: 100, available: 60 },
      gateways: { total: 10, online: 9 },
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: mockData }),
    });

    const result = await fetchPlatformStats({ range: "30d" });
    expect(result).toEqual(mockData);
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining("/analytics/platform-stats?range=30d"),
      expect.any(Object),
    );
  });

  it("fetchDeviceUsage makes GET request to /analytics/device-usage", async () => {
    const mockData = {
      smartBins: { total: 50, topUtilizedBins: [] },
      gateways: { total: 5, gatewayList: [] },
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: mockData }),
    });

    const result = await fetchDeviceUsage({
      range: "7d",
      district: "Daun Penh",
    });
    expect(result).toEqual(mockData);
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining(
        "/analytics/device-usage?range=7d&district=Daun+Penh",
      ),
      expect.any(Object),
    );
  });

  it("fetchOwnerAnalytics makes GET request to /analytics/owners", async () => {
    const mockData = {
      summary: { totalOwners: 12, totalBinsManaged: 140 },
      owners: [],
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: mockData }),
    });

    const result = await fetchOwnerAnalytics({ range: "90d" });
    expect(result).toEqual(mockData);
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining("/analytics/owners?range=90d"),
      expect.any(Object),
    );
  });

  it("fetchPlatformPerformance makes GET request to /analytics/performance", async () => {
    const mockData = {
      overflowPrevention: { overflowsPrevented: 40 },
      responseTime: { avgResponseTimeMins: 15 },
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: mockData }),
    });

    const result = await fetchPlatformPerformance({ range: "30d" });
    expect(result).toEqual(mockData);
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining("/analytics/performance?range=30d"),
      expect.any(Object),
    );
  });

  it("fetchReportKpis makes GET request to /analytics/kpis", async () => {
    const mockData = {
      wasteCollected: "25 Tons",
      collectionsDone: 400,
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: mockData }),
    });

    const result = await fetchReportKpis({ range: "30d" });
    expect(result).toEqual(mockData);
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining("/analytics/kpis?range=30d"),
      expect.any(Object),
    );
  });

  it("fetchWeeklyTrends makes GET request to /analytics/trends", async () => {
    const mockData = [
      { day: "Mon", date: "2026-08-25", fillLevel: 70, pickups: 15 },
    ];

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: mockData }),
    });

    const result = await fetchWeeklyTrends({ range: "7d" });
    expect(result).toEqual(mockData);
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining("/analytics/trends?range=7d"),
      expect.any(Object),
    );
  });

  it("fetchDistrictStats makes GET request to /analytics/districts", async () => {
    const mockData = [
      {
        district: "Chamkarmon",
        totalBins: 40,
        avgFillLevel: 55,
        status: "Optimal",
      },
    ];

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: mockData }),
    });

    const result = await fetchDistrictStats({ range: "30d" });
    expect(result).toEqual(mockData);
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining("/analytics/districts?range=30d"),
      expect.any(Object),
    );
  });

  it("downloadReportFile triggers browser download with Blob URL", async () => {
    const mockBlob = new Blob(["test-csv-content"], { type: "text/csv" });
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      blob: async () => mockBlob,
      headers: {
        get: (h: string) =>
          h === "Content-Disposition"
            ? 'attachment; filename="test.csv"'
            : null,
      },
    });

    if (typeof window !== "undefined") {
      window.URL.createObjectURL = vi
        .fn()
        .mockReturnValue("blob:http://localhost/test");
      window.URL.revokeObjectURL = vi.fn();
    }

    await downloadReportFile({ range: "30d" }, "csv");
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining("/analytics/export?range=30d&format=csv"),
      expect.any(Object),
    );
  });
});
