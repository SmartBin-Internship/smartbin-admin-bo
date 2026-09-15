// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import React from "react";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import ActivityLogsPage from "./ActivityLogsPage";
import * as activityLogService from "@/services/activity-log.service";

const mockLogs: activityLogService.ActivityLogRecord[] = [
  {
    id: "log-uuid-1",
    action: "CREATE",
    resource: "bins",
    resourceId: "BIN-001",
    userName: "Sokha Admin",
    userEmail: "sokha@smartbin.kh",
    userRole: "SUPER_ADMIN",
    district: "Daun Penh",
    details: "Registered new SmartBin in Daun Penh",
    status: "SUCCESS",
    metadata: { capacity: 240, type: "plastic" },
    ipAddress: "192.168.1.100",
    userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
    createdAt: new Date().toISOString(),
  },
  {
    id: "log-uuid-2",
    action: "DELETE",
    resource: "gateways",
    resourceId: "GW-002",
    userName: "Dara SubAdmin",
    userEmail: "dara@smartbin.kh",
    userRole: "SUB_ADMIN",
    district: "Chamkarmon",
    details: "Decommissioned gateway in Chamkarmon",
    status: "FAILED",
    errorMessage: "Gateway currently has 5 active bin links",
    metadata: { reason: "maintenance" },
    createdAt: new Date().toISOString(),
  },
];

const mockStats: activityLogService.ActivityLogStats = {
  totalLogs: 2,
  successfulLogs: 1,
  failedLogs: 1,
  logsToday: 2,
  byResource: { bins: 1, gateways: 1 },
  byAction: { CREATE: 1, DELETE: 1 },
};

describe("ActivityLogsPage", () => {
  beforeEach(() => {
    vi.restoreAllMocks();

    vi.spyOn(activityLogService, "fetchActivityLogs").mockResolvedValue({
      data: mockLogs,
      meta: {
        total: 2,
        page: 1,
        limit: 10,
        totalPages: 1,
      },
    });

    vi.spyOn(activityLogService, "fetchActivityLogStats").mockResolvedValue(
      mockStats,
    );

    vi.spyOn(activityLogService, "fetchActivityLogById").mockImplementation(
      async (id: string) => {
        const found = mockLogs.find((l) => l.id === id);
        if (found) return found;
        throw new Error("Not found");
      },
    );

    vi.spyOn(activityLogService, "exportActivityLogsFile").mockResolvedValue({
      filename: "test-export.csv",
      totalCount: 2,
    });
  });

  it("renders page header, KPI cards, and table with audit data", async () => {
    render(<ActivityLogsPage />);

    expect(screen.getByText("Activity Logs")).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText("Sokha Admin")).toBeInTheDocument();
      expect(screen.getByText("Dara SubAdmin")).toBeInTheDocument();
      expect(screen.getByText("BIN-001")).toBeInTheDocument();
      expect(screen.getByText("GW-002")).toBeInTheDocument();
    });

    // Check KPI counts and cards
    expect(screen.getByText("Activities Today")).toBeInTheDocument();
    expect(screen.getByText("Failed Attempts")).toBeInTheDocument();
    expect(screen.getByText("Active Admins")).toBeInTheDocument();
    expect(screen.getByText("High-Impact Actions")).toBeInTheDocument();

    expect(activityLogService.fetchActivityLogs).toHaveBeenCalledWith(
      expect.objectContaining({
        page: 1,
        limit: 10,
      }),
    );
  });

  it("opens inspection details drawer when clicking on an activity log row", async () => {
    render(<ActivityLogsPage />);

    await waitFor(() => {
      expect(screen.getByText("Sokha Admin")).toBeInTheDocument();
    });

    // Click inspect button
    const inspectBtns = screen.getAllByTitle("Inspect activity log");
    expect(inspectBtns.length).toBeGreaterThan(0);
    fireEvent.click(inspectBtns[0]);

    await waitFor(() => {
      expect(screen.getByText("Activity Audit Record")).toBeInTheDocument();
      expect(screen.getByText("Actor / User Context")).toBeInTheDocument();
      expect(screen.getByText("Target Resource Details")).toBeInTheDocument();
      expect(
        screen.getAllByText("Registered new SmartBin in Daun Penh").length,
      ).toBe(2);
    });

    // Close drawer
    const closeBtn = screen.getByText("Close Details");
    fireEvent.click(closeBtn);

    await waitFor(() => {
      expect(
        screen.queryByText("Activity Audit Record"),
      ).not.toBeInTheDocument();
    });
  });

  it("triggers status filter when clicking Failed Attempts KPI card", async () => {
    render(<ActivityLogsPage />);

    await waitFor(() => {
      expect(screen.getByText("Failed Attempts")).toBeInTheDocument();
    });

    const failedKpiBtn = screen.getByText("Failed Attempts").closest("button");
    expect(failedKpiBtn).not.toBeNull();
    fireEvent.click(failedKpiBtn!);

    await waitFor(() => {
      expect(activityLogService.fetchActivityLogs).toHaveBeenCalledWith(
        expect.objectContaining({
          status: "FAILED",
        }),
      );
    });
  });

  it("triggers action filter when clicking High-Impact Actions KPI card", async () => {
    render(<ActivityLogsPage />);

    await waitFor(() => {
      expect(screen.getByText("High-Impact Actions")).toBeInTheDocument();
    });

    const highImpactBtn = screen
      .getByText("High-Impact Actions")
      .closest("button");
    expect(highImpactBtn).not.toBeNull();
    fireEvent.click(highImpactBtn!);

    await waitFor(() => {
      expect(activityLogService.fetchActivityLogs).toHaveBeenCalledWith(
        expect.objectContaining({
          action: "HIGH_IMPACT",
        }),
      );
    });
  });

  it("does not reopen drawer when closed before fetchActivityLogById resolves", async () => {
    let resolveDetailFetch: (
      value: activityLogService.ActivityLogRecord,
    ) => void;
    const detailPromise = new Promise<activityLogService.ActivityLogRecord>(
      (resolve) => {
        resolveDetailFetch = resolve;
      },
    );

    vi.spyOn(activityLogService, "fetchActivityLogById").mockImplementation(
      () => detailPromise,
    );

    render(<ActivityLogsPage />);

    await waitFor(() => {
      expect(screen.getByText("Sokha Admin")).toBeInTheDocument();
    });

    const inspectBtns = screen.getAllByTitle("Inspect activity log");
    fireEvent.click(inspectBtns[0]);

    // Drawer is initially opened with row data
    await waitFor(() => {
      expect(screen.getByText("Activity Audit Record")).toBeInTheDocument();
    });

    // Close the drawer before network request resolves
    const closeBtn = screen.getByText("Close Details");
    fireEvent.click(closeBtn);

    await waitFor(() => {
      expect(
        screen.queryByText("Activity Audit Record"),
      ).not.toBeInTheDocument();
    });

    // Now resolve the late fetch
    resolveDetailFetch!(mockLogs[0]);

    // Wait a tick to ensure no state re-opens the drawer
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByText("Activity Audit Record")).not.toBeInTheDocument();
  });

  it("displays stats unavailable and not fake zero errors when stats API fails", async () => {
    vi.spyOn(activityLogService, "fetchActivityLogStats").mockRejectedValue(
      new Error("Database connection timeout"),
    );

    render(<ActivityLogsPage />);

    await waitFor(() => {
      expect(screen.getByText("Stats unavailable")).toBeInTheDocument();
    });

    // Verify "Zero errors reported" is NOT shown
    expect(screen.queryByText("Zero errors reported")).not.toBeInTheDocument();
  });

  it("triggers today date filter when clicking Activities Today KPI card", async () => {
    render(<ActivityLogsPage />);

    await waitFor(() => {
      expect(screen.getByText("Activities Today")).toBeInTheDocument();
    });

    const todayKpiBtn = screen.getByText("Activities Today").closest("button");
    expect(todayKpiBtn).not.toBeNull();
    fireEvent.click(todayKpiBtn!);

    await waitFor(() => {
      expect(activityLogService.fetchActivityLogs).toHaveBeenCalledWith(
        expect.objectContaining({
          startDate: expect.any(String),
          endDate: expect.any(String),
        }),
      );
    });
  });

  it("handles export action when triggered", async () => {
    render(<ActivityLogsPage />);

    await waitFor(() => {
      expect(screen.getByText("Export Audit Log")).toBeInTheDocument();
    });

    const exportBtn = screen.getByText("Export Audit Log").closest("button")!;
    fireEvent.keyDown(exportBtn, { key: "Enter" });

    const csvItem = await screen.findByText("Download as CSV");
    fireEvent.click(csvItem);

    await waitFor(() => {
      expect(activityLogService.exportActivityLogsFile).toHaveBeenCalledWith(
        expect.objectContaining({
          format: "csv",
        }),
      );
    });
  });

  it("does not leave refresh button disabled or skeletons stuck when filters change during refresh", async () => {
    let resolveRefreshLogs: (
      value: activityLogService.PaginatedActivityLogsResponse,
    ) => void;
    const refreshPromise =
      new Promise<activityLogService.PaginatedActivityLogsResponse>(
        (resolve) => {
          resolveRefreshLogs = resolve;
        },
      );

    render(<ActivityLogsPage />);

    await waitFor(() => {
      expect(screen.getByText("Activity Logs")).toBeInTheDocument();
    });

    const refreshBtn = screen.getByTitle("Refresh logs");
    expect(refreshBtn).not.toBeDisabled();

    // Mock fetch for the upcoming refresh call
    vi.spyOn(activityLogService, "fetchActivityLogs").mockImplementationOnce(
      () => refreshPromise,
    );

    // Click refresh
    fireEvent.click(refreshBtn);

    // Now click a filter while refresh is in flight (e.g. Failed Attempts KPI)
    const failedKpi = screen.getByText("Failed Attempts").closest("button")!;
    fireEvent.click(failedKpi);

    // Now resolve the late refresh call
    resolveRefreshLogs!({
      data: mockLogs,
      meta: { total: 2, page: 1, limit: 10, totalPages: 1 },
    });

    // Verify refresh button is re-enabled and not stuck
    await waitFor(() => {
      expect(refreshBtn).not.toBeDisabled();
    });
  });

  it("cancels pending search debounce on reset to prevent ghost search from returning", async () => {
    render(<ActivityLogsPage />);

    await waitFor(() => {
      expect(
        screen.getByPlaceholderText(
          "Search by actor, action, resource, details, or ID...",
        ),
      ).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText(
      "Search by actor, action, resource, details, or ID...",
    );
    fireEvent.change(searchInput, { target: { value: "ghost-gateway" } });

    // Click Reset Filters immediately before 350ms debounce fires
    const resetBtn = screen.getByTitle("Reset all filters");
    fireEvent.click(resetBtn);

    expect(searchInput).toHaveValue("");

    // Wait for debounce timer window to pass
    await new Promise((r) => setTimeout(r, 400));

    // Ensure fetch was not invoked with the ghost search term
    const lastCall = vi.mocked(activityLogService.fetchActivityLogs).mock
      .lastCall?.[0];
    expect(lastCall?.search).toBeUndefined();
    expect(searchInput).toHaveValue("");
  });

  it("counts distinct admins with identical userName (e.g. different Alex users) as separate active admins", async () => {
    const todayISO = new Date().toISOString();
    const alexLogs: activityLogService.ActivityLogRecord[] = [
      {
        id: "log-alex-1",
        action: "UPDATE",
        resource: "bins",
        userName: "Alex",
        userEmail: "alex.smith@smartbin.kh",
        userId: "user-uuid-1",
        status: "SUCCESS",
        createdAt: todayISO,
      },
      {
        id: "log-alex-2",
        action: "CREATE",
        resource: "gateways",
        userName: "Alex",
        userEmail: "alex.wong@smartbin.kh",
        userId: "user-uuid-2",
        status: "SUCCESS",
        createdAt: todayISO,
      },
    ];

    vi.spyOn(activityLogService, "fetchActivityLogs").mockResolvedValue({
      data: alexLogs,
      meta: { total: 2, page: 1, limit: 10, totalPages: 1 },
    });
    vi.spyOn(activityLogService, "fetchActivityLogStats").mockResolvedValue({
      totalLogs: 2,
      successfulLogs: 2,
      failedLogs: 0,
      logsToday: 2,
      byResource: { bins: 1, gateways: 1 },
      byAction: { UPDATE: 1, CREATE: 1 },
    });

    render(<ActivityLogsPage />);

    // Should count 2 distinct active admins, not 1
    await waitFor(() => {
      const activeAdminsCard = screen
        .getByText("Active Admins")
        .closest(".space-y-2")!;
      expect(activeAdminsCard).toHaveTextContent("2");
    });
  });

  it("evaluates system UPDATE and user STATUS_CHANGE as high impact logs", async () => {
    const highImpactLogs: activityLogService.ActivityLogRecord[] = [
      {
        id: "log-system-upd",
        action: "UPDATE",
        resource: "system",
        userName: "Super Admin",
        details: "Modified ChirpStack network server configuration",
        status: "SUCCESS",
        createdAt: "2026-09-09T08:00:00.000Z",
      },
      {
        id: "log-user-status",
        action: "STATUS_CHANGE",
        resource: "users",
        userName: "Super Admin",
        details: "Suspended inactive sub-admin account",
        status: "SUCCESS",
        createdAt: "2026-09-09T08:10:00.000Z",
      },
      {
        id: "log-bin-create",
        action: "CREATE",
        resource: "bins",
        userName: "Regular Admin",
        status: "SUCCESS",
        createdAt: "2026-09-09T08:20:00.000Z",
      },
    ];

    vi.spyOn(activityLogService, "fetchActivityLogs").mockResolvedValue({
      data: highImpactLogs,
      meta: { total: 3, page: 1, limit: 10, totalPages: 1 },
    });
    vi.spyOn(activityLogService, "fetchActivityLogStats").mockResolvedValue({
      totalLogs: 3,
      successfulLogs: 3,
      failedLogs: 0,
      logsToday: 3,
      byResource: { system: 1, users: 1, bins: 1 },
      byAction: { UPDATE: 1, STATUS_CHANGE: 1, CREATE: 1 },
      highImpactActionsCount: 2,
    });

    render(<ActivityLogsPage />);

    await waitFor(() => {
      expect(screen.getByText("High-Impact Actions")).toBeInTheDocument();
    });

    // Filter to high-impact actions
    const highImpactBtn = screen
      .getByText("High-Impact Actions")
      .closest("button")!;
    fireEvent.click(highImpactBtn);

    // Both system UPDATE and user STATUS_CHANGE should be visible in the table
    await waitFor(() => {
      expect(
        screen.getByText("Modified ChirpStack network server configuration"),
      ).toBeInTheDocument();
      expect(
        screen.getByText("Suspended inactive sub-admin account"),
      ).toBeInTheDocument();
    });
  });

  it("closes details drawer when Escape key is pressed and restores scroll lock", async () => {
    render(<ActivityLogsPage />);

    await waitFor(() => {
      expect(screen.getByText("Sokha Admin")).toBeInTheDocument();
    });

    // Body overflow should initially not be hidden
    expect(document.body.style.overflow).not.toBe("hidden");

    // Click inspect button to open drawer
    const inspectBtns = screen.getAllByTitle("Inspect activity log");
    fireEvent.click(inspectBtns[0]);

    await waitFor(() => {
      expect(screen.getByText("Activity Audit Record")).toBeInTheDocument();
    });

    // Scroll lock should now be active
    expect(document.body.style.overflow).toBe("hidden");

    // Press Escape key
    fireEvent.keyDown(window, { key: "Escape", code: "Escape" });

    // Drawer should close
    await waitFor(() => {
      expect(
        screen.queryByText("Activity Audit Record"),
      ).not.toBeInTheDocument();
    });

    // Scroll lock should be restored
    expect(document.body.style.overflow).not.toBe("hidden");
  });
});
