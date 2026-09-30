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
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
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
});
