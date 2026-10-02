/* eslint-disable @typescript-eslint/no-explicit-any */
// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import React from "react";
import { render, screen, waitFor, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import DashboardPage from "./page";
import * as dashboardService from "../../services/dashboard.service";
import * as gatewayService from "../../services/gateway.service";
import * as authService from "../../services/auth.service";
import { websocketService } from "../../services/websocket.service";

// Mock next/navigation
const mockRouter = { push: vi.fn(), replace: vi.fn() };
vi.mock("next/navigation", () => ({
  useRouter: () => mockRouter,
  useSearchParams: () => ({ get: () => null }),
}));

// Mock next/dynamic
vi.mock("next/dynamic", () => ({
  default: () => {
    return function DynamicComponent(props: any) {
      return (
        <div
          data-testid="mock-smartbin-map"
          data-bins-count={props.bins?.length}
        >
          {props.bins?.map((b: any) => (
            <span
              key={b.id}
              data-testid={`map-bin-${b.id}`}
              data-status={b.status}
            >
              {b.name} - {b.status}
            </span>
          ))}
        </div>
      );
    };
  },
}));

// Mock sub-components
vi.mock("../../components/dashboard/AdminAnalyticsCharts", () => ({
  default: () => <div data-testid="mock-analytics-charts" />,
}));

vi.mock("../../components/dashboard/QuickExportTools", () => ({
  default: () => <div data-testid="mock-export-tools" />,
}));

describe("DashboardPage Real-time & Staleness Tests", () => {
  const initialStats: dashboardService.DashboardStats = {
    totalBins: 2,
    onlineCount: 2,
    offlineCount: 0,
    availableCount: 2,
    warningCount: 0,
    fullCount: 0,
    activeOwners: 3,
    activeAlerts: 0,
    systemUptime: "99.9%",
    onlinePercentage: "100%",
  };

  const initialBins: dashboardService.MapBin[] = [
    {
      id: "bin-1",
      deviceEui: "EUI-001",
      name: "Bin One",
      locationName: "Location One",
      district: "Daun Penh",
      latitude: 11.55,
      longitude: 104.92,
      fillLevelPct: 20,
      batteryPct: 90,
      status: "available",
      recordedAt: new Date().toISOString(),
    },
    {
      id: "bin-2",
      deviceEui: "EUI-002",
      name: "Bin Two",
      locationName: "Location Two",
      district: "Chamkarmon",
      latitude: 11.56,
      longitude: 104.93,
      fillLevelPct: 30,
      batteryPct: 80,
      status: "available",
      recordedAt: new Date().toISOString(),
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.setItem(
      authService.AUTH_TOKEN_STORAGE_KEY,
      "valid-jwt-token",
    );
    vi.spyOn(authService, "getStoredUser").mockReturnValue({
      id: "admin-1",
      name: "Admin User",
      email: "admin@saat.dev",
      role: "admin",
      district: null,
    });
    vi.spyOn(dashboardService, "fetchDashboardStats").mockResolvedValue(
      initialStats,
    );
    vi.spyOn(dashboardService, "fetchMapBins").mockResolvedValue(initialBins);
    vi.spyOn(dashboardService, "fetchDashboardAlerts").mockResolvedValue([]);
    vi.spyOn(dashboardService, "fetchDashboardActivities").mockResolvedValue(
      [],
    );
    vi.spyOn(dashboardService, "fetchDashboardAnalytics").mockResolvedValue(
      null as any,
    );
    vi.spyOn(gatewayService, "fetchGatewaysApi").mockResolvedValue([]);
  });

  afterEach(() => {
    websocketService.disconnect();
    window.localStorage.clear();
  });

  it("updates default dashboard KPI counts and map marker immediately when live bin:updated event arrives", async () => {
    let socketHandler: ((payload: any) => void) | null = null;
    vi.spyOn(websocketService, "on").mockImplementation((event, handler) => {
      if (event === "bin:updated") {
        socketHandler = handler as (payload: any) => void;
      }
      return () => {};
    });

    render(<DashboardPage />);

    // Wait for initial data to load
    await waitFor(() => {
      expect(screen.getByText("2 Online")).toBeInTheDocument();
      expect(screen.getByText("0 Offline")).toBeInTheDocument();
      expect(screen.getByTestId("map-bin-bin-1")).toHaveAttribute(
        "data-status",
        "available",
      );
    });

    // Emit live socket event turning bin-1 into offline
    act(() => {
      socketHandler?.({
        binId: "bin-1",
        fillLevelPct: 20,
        batteryPct: 10,
        status: "offline",
        recordedAt: new Date().toISOString(),
      });
    });

    // Default KPI counts & map status must re-derive from current live bin state immediately
    await waitFor(() => {
      expect(screen.getByText("1 Online")).toBeInTheDocument();
      expect(screen.getByText("1 Offline")).toBeInTheDocument();
      expect(screen.getByTestId("map-bin-bin-1")).toHaveAttribute(
        "data-status",
        "offline",
      );
    });
  });

  it("derives staleness on the dashboard: transitions >=15m inactive to warning and >=30m inactive to offline", async () => {
    const now = Date.now();
    const staleWarnTime = new Date(now - 16 * 60 * 1000).toISOString();
    const staleOfflineTime = new Date(now - 35 * 60 * 1000).toISOString();

    const staleBins: dashboardService.MapBin[] = [
      {
        id: "bin-warn",
        deviceEui: "EUI-WARN",
        name: "Stale Warn Bin",
        locationName: "Location Warn",
        district: "Daun Penh",
        latitude: 11.55,
        longitude: 104.92,
        fillLevelPct: 25,
        batteryPct: 95,
        status: "available",
        recordedAt: staleWarnTime,
      },
      {
        id: "bin-off",
        deviceEui: "EUI-OFF",
        name: "Stale Offline Bin",
        locationName: "Location Off",
        district: "Chamkarmon",
        latitude: 11.56,
        longitude: 104.93,
        fillLevelPct: 25,
        batteryPct: 95,
        status: "available",
        recordedAt: staleOfflineTime,
      },
    ];

    vi.spyOn(dashboardService, "fetchMapBins").mockResolvedValue(staleBins);

    render(<DashboardPage />);

    // On render, stale policy must project status: 15m -> warning, 30m -> offline
    await waitFor(() => {
      expect(screen.getByTestId("map-bin-bin-warn")).toHaveAttribute(
        "data-status",
        "warning",
      );
      expect(screen.getByTestId("map-bin-bin-off")).toHaveAttribute(
        "data-status",
        "offline",
      );
      // 1 offline, 1 online (the warning one is still communicating within 30m)
      expect(screen.getByText("1 Online")).toBeInTheDocument();
      expect(screen.getByText("1 Offline")).toBeInTheDocument();
    });
  });

  it("periodically re-evaluates staleness transitions via background 15-second ticker", async () => {
    let tickerCallback: (() => void) | null = null;
    vi.spyOn(window, "setInterval").mockImplementation(
      (fn: any, ms?: number) => {
        if (ms === 15000) {
          tickerCallback = fn;
        }
        return 123 as any;
      },
    );

    // Start with a bin that was recorded 14.9 minutes ago (still available)
    const initialRecordedAt = new Date(
      Date.now() - 14.9 * 60 * 1000,
    ).toISOString();
    const tickerBin: dashboardService.MapBin = {
      id: "bin-tick",
      deviceEui: "EUI-TICK",
      name: "Ticker Bin",
      locationName: "Location Ticker",
      district: "Daun Penh",
      latitude: 11.55,
      longitude: 104.92,
      fillLevelPct: 20,
      batteryPct: 90,
      status: "available",
      recordedAt: initialRecordedAt,
    };

    vi.spyOn(dashboardService, "fetchMapBins").mockResolvedValue([tickerBin]);

    render(<DashboardPage />);

    await waitFor(() => {
      expect(screen.getByTestId("map-bin-bin-tick")).toHaveAttribute(
        "data-status",
        "available",
      );
    });

    // Simulate time passing: Date.now() is now 1.5 minutes later (> 15 minutes elapsed since recordedAt)
    const realNow = Date.now();
    vi.spyOn(Date, "now").mockReturnValue(realNow + 90 * 1000);

    // Trigger the 15-second ticker callback
    act(() => {
      tickerCallback?.();
    });

    // Map and counts must update to warning without page reload or incoming socket message
    await waitFor(() => {
      expect(screen.getByTestId("map-bin-bin-tick")).toHaveAttribute(
        "data-status",
        "warning",
      );
    });

    vi.restoreAllMocks();
  });

  it("retains newer telemetry when two out-of-order events arrive during a reload (Finding 1)", async () => {
    let socketHandler: ((payload: any) => void) | null = null;
    vi.spyOn(websocketService, "on").mockImplementation((event, handler) => {
      if (event === "bin:updated") {
        socketHandler = handler as (payload: any) => void;
      }
      return () => {};
    });

    let resolveSecondFetch: ((bins: dashboardService.MapBin[]) => void) | null =
      null;
    let fetchCount = 0;
    vi.spyOn(dashboardService, "fetchMapBins").mockImplementation(() => {
      fetchCount++;
      if (fetchCount === 1) {
        return Promise.resolve(initialBins);
      }
      return new Promise<dashboardService.MapBin[]>((resolve) => {
        resolveSecondFetch = resolve;
      });
    });

    render(<DashboardPage />);

    await waitFor(() => {
      expect(screen.getByTestId("map-bin-bin-1")).toHaveAttribute(
        "data-status",
        "available",
      );
    });

    // Trigger reload by switching date range
    act(() => {
      screen.getByText("Today").click();
    });

    await waitFor(() => {
      expect(fetchCount).toBe(2);
    });

    const now = Date.now();
    const tNewer = new Date(now - 2_000).toISOString();
    const tOlder = new Date(now - 20_000).toISOString();

    // Event 1 (newer telemetry: offline) arrives first during reload
    act(() => {
      socketHandler?.({
        binId: "bin-1",
        fillLevelPct: 20,
        batteryPct: 80,
        status: "offline",
        recordedAt: tNewer,
      });
    });

    // Event 2 (delayed older telemetry: available) arrives second during reload
    act(() => {
      socketHandler?.({
        binId: "bin-1",
        fillLevelPct: 20,
        batteryPct: 80,
        status: "available",
        recordedAt: tOlder,
      });
    });

    // HTTP snapshot resolves with older baseline timestamp (now - 30s)
    const snapshotTime = new Date(now - 30_000).toISOString();
    act(() => {
      resolveSecondFetch?.([
        {
          ...initialBins[0],
          fillLevelPct: 20,
          status: "available",
          recordedAt: snapshotTime,
        },
        initialBins[1],
      ]);
    });

    // The newer telemetry (offline) must win over the delayed older event (available)
    await waitFor(() => {
      expect(screen.getByTestId("map-bin-bin-1")).toHaveAttribute(
        "data-status",
        "offline",
      );
      expect(screen.getByText("1 Offline")).toBeInTheDocument();
      expect(screen.getByText("1 Online")).toBeInTheDocument();
    });
  });

  it("restores live-update gate and flushes queued events when fetchMapBins fails (Finding 2)", async () => {
    let socketHandler: ((payload: any) => void) | null = null;
    vi.spyOn(websocketService, "on").mockImplementation((event, handler) => {
      if (event === "bin:updated") {
        socketHandler = handler as (payload: any) => void;
      }
      return () => {};
    });

    let rejectSecondFetch: ((err: any) => void) | null = null;
    let fetchCount = 0;
    vi.spyOn(dashboardService, "fetchMapBins").mockImplementation(() => {
      fetchCount++;
      if (fetchCount === 1) {
        return Promise.resolve(initialBins);
      }
      return new Promise<dashboardService.MapBin[]>((_, reject) => {
        rejectSecondFetch = reject;
      });
    });

    render(<DashboardPage />);

    // Wait for initial load
    await waitFor(() => {
      expect(screen.getByTestId("map-bin-bin-1")).toHaveAttribute(
        "data-status",
        "available",
      );
      expect(screen.getByText("2 Online")).toBeInTheDocument();
    });

    // Trigger reload
    act(() => {
      screen.getByText("Today").click();
    });

    await waitFor(() => {
      expect(fetchCount).toBe(2);
    });

    const now = Date.now();
    // Socket event arrives while fetch is in-flight (queued)
    act(() => {
      socketHandler?.({
        binId: "bin-1",
        fillLevelPct: 20,
        batteryPct: 75,
        status: "offline",
        recordedAt: new Date(now).toISOString(),
      });
    });

    // The fetch rejects
    act(() => {
      rejectSecondFetch?.(new Error("Network Error"));
    });

    // Service degraded notice appears and the queued event is merged into the displayed state
    await waitFor(() => {
      expect(
        screen.getByText("Service Degraded / API Outage"),
      ).toBeInTheDocument();
      expect(screen.getByText("1 Offline")).toBeInTheDocument();
      expect(screen.getByText("1 Online")).toBeInTheDocument();
    });

    // Live-update gate must be restored: a subsequent socket event must render immediately
    act(() => {
      socketHandler?.({
        binId: "bin-2",
        fillLevelPct: 15,
        batteryPct: 70,
        status: "offline",
        recordedAt: new Date(now + 1000).toISOString(),
      });
    });

    // Both bins are now offline (rendered immediately through reopened gate)
    await waitFor(() => {
      expect(screen.getByText("2 Offline")).toBeInTheDocument();
      expect(screen.getByText("0 Online")).toBeInTheDocument();
    });
  });
});
