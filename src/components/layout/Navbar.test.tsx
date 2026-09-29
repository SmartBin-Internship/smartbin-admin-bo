// @vitest-environment jsdom
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import Navbar, { isGatewayAlert } from "./Navbar";
import * as alertService from "@/services/alert.service";
import * as authService from "@/services/auth.service";

// Mock router
const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  useRouter: () => ({
    push: mockPush,
  }),
}));

const mockAlerts: alertService.AlertItem[] = [
  {
    id: "alert-1",
    severity: "CRITICAL",
    sourceType: "SMARTBIN",
    source: "Bin #104 - Central Market",
    subSource: "DEV-104",
    title: "Critical Fill Level Exceeded",
    description: "Fill level reached 96% at Central Market",
    timestamp: "2 mins ago",
    createdAt: new Date().toISOString(),
    status: "NEW",
    district: "Daun Penh",
  },
  {
    id: "alert-2",
    severity: "WARNING",
    sourceType: "GATEWAY",
    source: "Gateway #12 (Daun Penh)",
    subSource: "GW-12",
    title: "Packet Loss Spike",
    description: "Downlink reliability dropped below 85%",
    timestamp: "10 mins ago",
    createdAt: new Date().toISOString(),
    status: "NEW",
    district: "Daun Penh",
  },
  {
    id: "alert-3",
    severity: "INFO",
    sourceType: "SMARTBIN",
    source: "Bin #088",
    subSource: "DEV-088",
    title: "Firmware Updated",
    description: "OTA patch v2.4.1 installed",
    timestamp: "1 hour ago",
    createdAt: new Date().toISOString(),
    status: "ACK",
    acknowledgedAt: new Date().toISOString(),
    acknowledgedBy: "Elena Rodriguez",
    district: "Chamkar Mon",
  },
];

describe("Navbar Notifications Component", () => {
  const onMenuToggle = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mockPush.mockReset();
    localStorage.clear();

    // Default: Authenticated Super Admin
    vi.spyOn(authService, "getStoredToken").mockReturnValue("valid-token");
    vi.spyOn(authService, "getStoredUser").mockReturnValue({
      id: "admin-1",
      name: "Super Admin",
      email: "admin@smartbin.io",
      role: "SUPER_ADMIN",
    });

    vi.spyOn(alertService, "fetchUnresolvedAlertsApi").mockResolvedValue([
      ...mockAlerts,
    ]);
    vi.spyOn(alertService, "acknowledgeAlertApi").mockResolvedValue({
      ...mockAlerts[0],
      status: "ACK",
      acknowledgedBy: "Super Admin",
      acknowledgedAt: new Date().toISOString(),
    });
    vi.spyOn(alertService, "acknowledgeAlertsBatchApi").mockResolvedValue({
      count: 2,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders the notification bell icon with badge showing unread count", async () => {
    render(<Navbar isSidebarOpen={true} onMenuToggle={onMenuToggle} />);

    // 2 unread alerts (alert-1 and alert-2 are NEW)
    await waitFor(() => {
      expect(
        screen.getByLabelText(/View notifications \(2 unread\)/i),
      ).toBeInTheDocument();
      expect(screen.getByText("2")).toBeInTheDocument();
    });
  });

  it("opens the notifications popover upon clicking the bell icon and displays alerts", async () => {
    render(<Navbar isSidebarOpen={true} onMenuToggle={onMenuToggle} />);

    await waitFor(() => {
      expect(screen.getByText("2")).toBeInTheDocument();
    });

    const bellBtn = screen.getByLabelText(/View notifications/i);
    fireEvent.click(bellBtn);

    // Popover content
    expect(screen.getByText("Admin Notifications")).toBeInTheDocument();
    expect(screen.getByText("2 new")).toBeInTheDocument();
    expect(
      screen.getByText("Critical Fill Level Exceeded"),
    ).toBeInTheDocument();
    expect(screen.getByText("Packet Loss Spike")).toBeInTheDocument();
    expect(screen.getByText("Firmware Updated")).toBeInTheDocument();

    // Verify Problem label with bold font
    const problemLabels = screen.getAllByText(/Problem:/i);
    expect(problemLabels.length).toBe(3);
    expect(problemLabels[0].className).toContain("font-bold");
    expect(
      screen.getByText("Fill level reached 96% at Central Market"),
    ).toBeInTheDocument();
  });

  it("allows switching between All and Unread filter pills", async () => {
    render(<Navbar isSidebarOpen={true} onMenuToggle={onMenuToggle} />);

    await waitFor(() => {
      expect(screen.getByText("2")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByLabelText(/View notifications/i));

    // Initially "All" shows all 3 alerts
    expect(screen.getByText("All (3)")).toBeInTheDocument();
    expect(screen.getByText("Unread (2)")).toBeInTheDocument();
    expect(screen.getByText("Firmware Updated")).toBeInTheDocument();

    // Click "Unread" pill
    fireEvent.click(screen.getByText("Unread (2)"));

    // "Firmware Updated" is ACK, so it should not appear in Unread
    expect(screen.queryByText("Firmware Updated")).not.toBeInTheDocument();
    expect(
      screen.getByText("Critical Fill Level Exceeded"),
    ).toBeInTheDocument();
    expect(screen.getByText("Packet Loss Spike")).toBeInTheDocument();
  });

  it("marks all unread notifications as read when clicking 'Mark all read'", async () => {
    render(<Navbar isSidebarOpen={true} onMenuToggle={onMenuToggle} />);

    await waitFor(() => {
      expect(screen.getByText("2")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByLabelText(/View notifications/i));

    const markAllBtn = screen.getByText(/Mark all read/i);
    fireEvent.click(markAllBtn);

    expect(alertService.acknowledgeAlertsBatchApi).toHaveBeenCalledWith(
      ["alert-1", "alert-2"],
      "Super Admin",
    );

    // Unread count drops to 0 and shows "All caught up"
    await waitFor(() => {
      expect(screen.getByText("All caught up")).toBeInTheDocument();
      expect(screen.queryByText("2 new")).not.toBeInTheDocument();
    });
  });

  it("acknowledges individual alert when clicking quick check button", async () => {
    render(<Navbar isSidebarOpen={true} onMenuToggle={onMenuToggle} />);

    await waitFor(() => {
      expect(screen.getByText("2")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByLabelText(/View notifications/i));

    const checkButtons = screen.getAllByTitle(/Mark as read \(Acknowledge\)/i);
    expect(checkButtons.length).toBeGreaterThan(0);

    fireEvent.click(checkButtons[0]);

    expect(alertService.acknowledgeAlertApi).toHaveBeenCalledWith(
      "alert-1",
      "Super Admin",
      expect.objectContaining({ id: "alert-1" }),
    );
  });

  it("navigates to /alerts with search parameter when an alert card is clicked", async () => {
    render(<Navbar isSidebarOpen={true} onMenuToggle={onMenuToggle} />);

    await waitFor(() => {
      expect(screen.getByText("2")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByLabelText(/View notifications/i));

    const alertCard = screen.getByText("Critical Fill Level Exceeded");
    fireEvent.click(alertCard);

    expect(mockPush).toHaveBeenCalledWith(
      `/alerts?search=${encodeURIComponent("Critical Fill Level Exceeded")}`,
    );
  });

  it("navigates to /gateways when a gateway alert card is clicked", async () => {
    render(<Navbar isSidebarOpen={true} onMenuToggle={onMenuToggle} />);

    await waitFor(() => {
      expect(screen.getByText("2")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByLabelText(/View notifications/i));

    const gatewayCard = screen.getByText("Packet Loss Spike");
    fireEvent.click(gatewayCard);

    expect(mockPush).toHaveBeenCalledWith("/gateways");
  });

  it("navigates to /alerts search and NOT /gateways when an integration alert with 'gateway' in the title is clicked", async () => {
    const integrationAlert: alertService.AlertItem = {
      id: "int-gateway-1",
      severity: "CRITICAL",
      sourceType: "INTEGRATION",
      source: "Kong API Gateway",
      subSource: "WH-KONG-GATEWAY",
      title: "API Gateway timeout",
      description: "Gateway response timeout on upstream microservice",
      timestamp: "5 mins ago",
      createdAt: new Date().toISOString(),
      status: "NEW",
      district: "Daun Penh",
    };

    vi.spyOn(alertService, "fetchUnresolvedAlertsApi").mockResolvedValue([
      integrationAlert,
    ]);

    render(<Navbar isSidebarOpen={true} onMenuToggle={onMenuToggle} />);

    await waitFor(() => {
      expect(screen.getByText("1")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByLabelText(/View notifications/i));

    const alertCard = screen.getByText("API Gateway timeout");
    fireEvent.click(alertCard);

    expect(mockPush).toHaveBeenCalledWith(
      `/alerts?search=${encodeURIComponent("API Gateway timeout")}`,
    );
    expect(mockPush).not.toHaveBeenCalledWith("/gateways");
  });

  it("navigates to /alerts search and NOT /gateways when a smartbin alert with 'gateway' in the title is clicked", async () => {
    const smartbinAlert: alertService.AlertItem = {
      id: "bin-gateway-1",
      severity: "WARNING",
      sourceType: "SMARTBIN",
      source: "Bin #105",
      subSource: "DEV-105",
      title: "LoRaWAN Gateway Disconnected From Sensor",
      description: "Sensor unable to reach uplink gateway",
      timestamp: "3 mins ago",
      createdAt: new Date().toISOString(),
      status: "NEW",
      district: "Daun Penh",
    };

    vi.spyOn(alertService, "fetchUnresolvedAlertsApi").mockResolvedValue([
      smartbinAlert,
    ]);

    render(<Navbar isSidebarOpen={true} onMenuToggle={onMenuToggle} />);

    await waitFor(() => {
      expect(screen.getByText("1")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByLabelText(/View notifications/i));

    const alertCard = screen.getByText(
      "LoRaWAN Gateway Disconnected From Sensor",
    );
    fireEvent.click(alertCard);

    expect(mockPush).toHaveBeenCalledWith(
      `/alerts?search=${encodeURIComponent(
        "LoRaWAN Gateway Disconnected From Sensor",
      )}`,
    );
    expect(mockPush).not.toHaveBeenCalledWith("/gateways");
  });

  it("navigates to /alerts when 'View All Alerts →' is clicked", async () => {
    render(<Navbar isSidebarOpen={true} onMenuToggle={onMenuToggle} />);

    await waitFor(() => {
      expect(screen.getByText("2")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByLabelText(/View notifications/i));

    const viewAllBtn = screen.getByText(/View All Alerts →/i);
    fireEvent.click(viewAllBtn);

    expect(mockPush).toHaveBeenCalledWith("/alerts");
  });

  it("scopes notifications to the assigned district when user is a SUB_ADMIN", async () => {
    vi.spyOn(authService, "getStoredUser").mockReturnValue({
      id: "subadmin-1",
      name: "Daun Penh Sub-Admin",
      email: "subadmin@smartbin.io",
      role: "SUB_ADMIN",
      district: "Daun Penh",
    });

    render(<Navbar isSidebarOpen={true} onMenuToggle={onMenuToggle} />);

    // In mockAlerts, alert-1 and alert-2 are in "Daun Penh", alert-3 is in "Chamkar Mon"
    await waitFor(() => {
      expect(screen.getByText("2")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByLabelText(/View notifications/i));

    // Should only see Daun Penh alerts
    expect(screen.getByText("All (2)")).toBeInTheDocument();
    expect(
      screen.getByText("Critical Fill Level Exceeded"),
    ).toBeInTheDocument();
    expect(screen.getByText("Packet Loss Spike")).toBeInTheDocument();
    expect(screen.queryByText("Firmware Updated")).not.toBeInTheDocument();
  });

  it("re-fetches notifications when 'smartbin-alert-updated' window event is fired", async () => {
    const fetchSpy = vi.spyOn(alertService, "fetchUnresolvedAlertsApi");

    render(<Navbar isSidebarOpen={true} onMenuToggle={onMenuToggle} />);

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(1);
    });

    // Fire custom event
    fireEvent(window, new CustomEvent("smartbin-alert-updated"));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(2);
    });
  });

  it("clears an individual alert when clicking its clear button", async () => {
    render(<Navbar isSidebarOpen={true} onMenuToggle={onMenuToggle} />);

    await waitFor(() => {
      expect(screen.getByText("2")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByLabelText(/View notifications/i));

    const clearButtons = screen.getAllByTitle(/Clear notification/i);
    expect(clearButtons.length).toBe(3);

    // Clear the first alert (alert-1)
    fireEvent.click(clearButtons[0]);

    // Critical Fill Level Exceeded should be removed
    await waitFor(() => {
      expect(
        screen.queryByText("Critical Fill Level Exceeded"),
      ).not.toBeInTheDocument();
    });

    // Unread count should now be 1
    expect(screen.getByText("Unread (1)")).toBeInTheDocument();
  });

  it("clears all notifications when clicking 'Clear All' in the footer", async () => {
    render(<Navbar isSidebarOpen={true} onMenuToggle={onMenuToggle} />);

    await waitFor(() => {
      expect(screen.getByText("2")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByLabelText(/View notifications/i));

    const clearAllBtn = screen.getByRole("button", {
      name: /Clear all notifications/i,
    });
    expect(clearAllBtn).toBeInTheDocument();
    expect(clearAllBtn).not.toBeDisabled();

    fireEvent.click(clearAllBtn);

    // All notifications should disappear and empty state shown
    await waitFor(() => {
      expect(screen.getByText("All notifications cleared")).toBeInTheDocument();
      expect(screen.getByText("All (0)")).toBeInTheDocument();
      expect(screen.getByText("Unread (0)")).toBeInTheDocument();
    });

    // Clear All button should now be disabled
    expect(clearAllBtn).toBeDisabled();
  });

  it("closes notifications popover when clicking outside", async () => {
    render(
      <div>
        <Navbar isSidebarOpen={true} onMenuToggle={onMenuToggle} />
        <div data-testid="outside-area">Outside content</div>
      </div>,
    );

    await waitFor(() => {
      expect(screen.getByText("2")).toBeInTheDocument();
    });

    // Open notifications
    fireEvent.click(screen.getByLabelText(/View notifications/i));
    expect(screen.getByText("Admin Notifications")).toBeInTheDocument();

    // Click outside
    fireEvent.mouseDown(screen.getByTestId("outside-area"));

    // Popover should be closed
    await waitFor(() => {
      expect(screen.queryByText("Admin Notifications")).not.toBeInTheDocument();
    });
  });

  it("closes notifications popover when pressing Escape key", async () => {
    render(<Navbar isSidebarOpen={true} onMenuToggle={onMenuToggle} />);

    await waitFor(() => {
      expect(screen.getByText("2")).toBeInTheDocument();
    });

    // Open notifications
    fireEvent.click(screen.getByLabelText(/View notifications/i));
    expect(screen.getByText("Admin Notifications")).toBeInTheDocument();

    // Press Escape
    fireEvent.keyDown(document, { key: "Escape" });

    // Popover should be closed
    await waitFor(() => {
      expect(screen.queryByText("Admin Notifications")).not.toBeInTheDocument();
    });
  });

  it("applies natural non-scrolling styling when notifications count is 3 or less", async () => {
    // mockAlerts has 3 items
    render(<Navbar isSidebarOpen={true} onMenuToggle={onMenuToggle} />);

    await waitFor(() => {
      expect(screen.getByText("2")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByLabelText(/View notifications/i));

    const list = screen.getByTestId("notifications-list");
    expect(list.className).toContain("max-h-none");
    expect(list.className).toContain("overflow-y-visible");
  });

  it("applies scrollable styling when notifications count is greater than 3", async () => {
    const fourAlerts = [
      ...mockAlerts,
      {
        id: "alert-4",
        severity: "WARNING" as const,
        sourceType: "SMARTBIN" as const,
        source: "Bin #005",
        subSource: "DEV-005",
        title: "Battery Level Below 15%",
        description: "Ultrasonic sensor battery critical",
        timestamp: "5 mins ago",
        createdAt: new Date().toISOString(),
        status: "NEW" as const,
        district: "Daun Penh",
      },
    ];

    vi.spyOn(alertService, "fetchUnresolvedAlertsApi").mockResolvedValue(
      fourAlerts,
    );

    render(<Navbar isSidebarOpen={true} onMenuToggle={onMenuToggle} />);

    await waitFor(() => {
      expect(screen.getByText("3")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByLabelText(/View notifications/i));

    const list = screen.getByTestId("notifications-list");
    expect(list.className).toContain("max-h-[335px]");
    expect(list.className).toContain("overflow-y-auto");
    expect(list.className).toContain("scrollbar-thin");
  });

  it("discards older out-of-order notification responses when a newer request resolves first", async () => {
    let resolveFirstReq: (value: alertService.AlertItem[]) => void;
    let resolveSecondReq: (value: alertService.AlertItem[]) => void;

    const firstPromise = new Promise<alertService.AlertItem[]>((resolve) => {
      resolveFirstReq = resolve;
    });
    const secondPromise = new Promise<alertService.AlertItem[]>((resolve) => {
      resolveSecondReq = resolve;
    });

    let callCount = 0;
    vi.spyOn(alertService, "fetchUnresolvedAlertsApi").mockImplementation(
      () => {
        callCount++;
        if (callCount === 1) return firstPromise;
        return secondPromise;
      },
    );

    render(<Navbar isSidebarOpen={true} onMenuToggle={onMenuToggle} />);

    // Trigger second request before first finishes
    fireEvent(window, new CustomEvent("smartbin-alert-updated"));

    // Second request resolves first with only 1 unread alert
    resolveSecondReq!([mockAlerts[1]]);

    await waitFor(() => {
      expect(screen.getByText("1")).toBeInTheDocument();
    });

    // Older first request resolves later with 2 unread alerts
    resolveFirstReq!([mockAlerts[0], mockAlerts[1]]);

    // Should NOT revert to 2 unread alerts
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByText("2")).not.toBeInTheDocument();
    expect(screen.getByText("1")).toBeInTheDocument();
  });

  it("prevents an in-flight request from overwriting an optimistic acknowledgement", async () => {
    // Initial fetch returns both unread alerts
    vi.spyOn(alertService, "fetchUnresolvedAlertsApi").mockResolvedValueOnce([
      mockAlerts[0],
      mockAlerts[1],
    ]);

    render(<Navbar isSidebarOpen={true} onMenuToggle={onMenuToggle} />);

    await waitFor(() => {
      expect(screen.getByText("2")).toBeInTheDocument();
    });

    // Open notifications popover
    fireEvent.click(screen.getByLabelText(/View notifications/i));
    expect(
      screen.getByText("Critical Fill Level Exceeded"),
    ).toBeInTheDocument();

    // Setup an in-flight slow request for the next trigger
    let resolveSlowReq: (value: alertService.AlertItem[]) => void;
    const slowPromise = new Promise<alertService.AlertItem[]>((resolve) => {
      resolveSlowReq = resolve;
    });

    vi.spyOn(alertService, "fetchUnresolvedAlertsApi").mockImplementation(
      () => slowPromise,
    );

    // Trigger a refresh (e.g. window focus)
    fireEvent(window, new Event("focus"));

    // Before slow request finishes, user marks all read (optimistic update)
    const markAllBtn = screen.getByText("Mark all read");
    fireEvent.click(markAllBtn);

    // Unread count should now be 0 (badge gone)
    await waitFor(() => {
      expect(screen.queryByText("2")).not.toBeInTheDocument();
      expect(screen.getByText("All caught up")).toBeInTheDocument();
    });

    // Now slow request finishes with old unread alerts
    resolveSlowReq!([mockAlerts[0], mockAlerts[1]]);

    // Stale slow response should NOT overwrite the optimistic acknowledgement
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.getByText("All caught up")).toBeInTheDocument();
    expect(screen.queryByText("2")).not.toBeInTheDocument();
  });

  it("aborts previous request's AbortSignal when a new request is triggered", async () => {
    const signals: AbortSignal[] = [];

    vi.spyOn(alertService, "fetchUnresolvedAlertsApi").mockImplementation(
      (options?: { signal?: AbortSignal }) => {
        if (options?.signal) signals.push(options.signal);
        return new Promise(() => {}); // never resolves
      },
    );

    render(<Navbar isSidebarOpen={true} onMenuToggle={onMenuToggle} />);

    await waitFor(() => {
      expect(signals.length).toBe(1);
    });
    expect(signals[0].aborted).toBe(false);

    // Trigger second request
    fireEvent(window, new CustomEvent("smartbin-alert-updated"));

    await waitFor(() => {
      expect(signals.length).toBe(2);
    });

    // First request should now be aborted
    expect(signals[0].aborted).toBe(true);
    expect(signals[1].aborted).toBe(false);
  });

  it("renders visible unavailable state, offline badge, and retry action when initial fetch fails during outage", async () => {
    vi.spyOn(alertService, "fetchUnresolvedAlertsApi").mockRejectedValue(
      new Error("Backend outage: 503 Service Unavailable"),
    );

    render(<Navbar isSidebarOpen={true} onMenuToggle={onMenuToggle} />);

    // Notification bell button shows offline badge and updated aria-label
    await waitFor(() => {
      expect(
        screen.getByTestId("notifications-offline-badge"),
      ).toBeInTheDocument();
      expect(
        screen.getByLabelText(
          /View notifications \(Alerts service unavailable\)/i,
        ),
      ).toBeInTheDocument();
    });

    // Open notifications popover
    const bellBtn = screen.getByLabelText(/View notifications/i);
    fireEvent.click(bellBtn);

    // Header badge shows Unavailable
    expect(screen.getByTestId("notification-status-badge")).toHaveTextContent(
      "Unavailable",
    );
    expect(screen.queryByText("All caught up")).not.toBeInTheDocument();

    // Visible warning banner is rendered
    expect(
      screen.getByTestId("notifications-unavailable-banner"),
    ).toHaveTextContent("Alerts service unavailable");

    // Empty state explains outage and offers retry rather than saying healthy
    expect(
      screen.getByTestId("notifications-unavailable-empty-state"),
    ).toBeInTheDocument();
    expect(screen.getByText("Alerts Service Unavailable")).toBeInTheDocument();
    expect(
      screen.queryByText("No active system alerts"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(
        "All monitored units and network stations are healthy.",
      ),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Retry Connection")).toBeInTheDocument();
  });

  it("renders visible stale-data state and banner when background refresh fails after notifications loaded", async () => {
    // Initial fetch succeeds
    vi.spyOn(alertService, "fetchUnresolvedAlertsApi").mockResolvedValueOnce([
      mockAlerts[0],
    ]);

    render(<Navbar isSidebarOpen={true} onMenuToggle={onMenuToggle} />);

    await waitFor(() => {
      expect(screen.getByText("1")).toBeInTheDocument();
    });

    // Subsequent fetch fails
    vi.spyOn(alertService, "fetchUnresolvedAlertsApi").mockRejectedValueOnce(
      new Error("Network connection dropped"),
    );

    // Trigger refresh
    fireEvent(window, new CustomEvent("smartbin-alert-updated"));

    // Open notifications popover
    await waitFor(() => {
      const bellBtn = screen.getByLabelText(/View notifications/i);
      expect(bellBtn.getAttribute("aria-label")).toContain(
        "alerts service unavailable",
      );
    });

    const bellBtn = screen.getByLabelText(/View notifications/i);
    fireEvent.click(bellBtn);

    // Popover header status badge shows Stale Data
    expect(screen.getByTestId("notification-status-badge")).toHaveTextContent(
      "Stale Data",
    );

    // Stale data banner is displayed
    expect(
      screen.getByTestId("notifications-unavailable-banner"),
    ).toHaveTextContent("Live alert updates unavailable (showing stale data)");

    // Cached alert is still displayed so context isn't lost
    expect(
      screen.getByText("Critical Fill Level Exceeded"),
    ).toBeInTheDocument();
  });

  it("recovers from unavailable state when operator clicks retry and API call succeeds", async () => {
    const fetchSpy = vi.spyOn(alertService, "fetchUnresolvedAlertsApi");
    fetchSpy.mockRejectedValueOnce(new Error("503 Service Unavailable"));

    render(<Navbar isSidebarOpen={true} onMenuToggle={onMenuToggle} />);

    await waitFor(() => {
      expect(
        screen.getByTestId("notifications-offline-badge"),
      ).toBeInTheDocument();
    });

    // Open popover
    fireEvent.click(screen.getByLabelText(/View notifications/i));
    expect(
      screen.getByTestId("notifications-unavailable-empty-state"),
    ).toBeInTheDocument();

    // Now service recovers
    fetchSpy.mockResolvedValueOnce([mockAlerts[0]]);

    // Click retry connection button
    const retryBtn = screen.getByText("Retry Connection");
    fireEvent.click(retryBtn);

    // State recovers: error banner disappears, alert appears, unread badge shows 1
    await waitFor(() => {
      expect(
        screen.queryByTestId("notifications-unavailable-empty-state"),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByTestId("notifications-unavailable-banner"),
      ).not.toBeInTheDocument();
      expect(
        screen.getByText("Critical Fill Level Exceeded"),
      ).toBeInTheDocument();
      expect(screen.getByText("1 new")).toBeInTheDocument();
    });
  });
});

describe("isGatewayAlert helper", () => {
  it("returns true for authoritative GATEWAY sourceType", () => {
    expect(isGatewayAlert({ sourceType: "GATEWAY" })).toBe(true);
    expect(
      isGatewayAlert({
        sourceType: "GATEWAY",
        subSource: "0908070605040302",
      }),
    ).toBe(true);
  });

  it("returns false for non-GATEWAY sourceTypes even if title or subsource contains gateway", () => {
    expect(
      isGatewayAlert({
        sourceType: "INTEGRATION",
        subSource: "WH-KONG-GATEWAY",
      }),
    ).toBe(false);
    expect(
      isGatewayAlert({
        sourceType: "SMARTBIN",
        subSource: "GW-MOCK",
      }),
    ).toBe(false);
    expect(
      isGatewayAlert({
        sourceType: "SERVER",
      }),
    ).toBe(false);
    expect(
      isGatewayAlert({
        sourceType: "NETWORK",
      }),
    ).toBe(false);
  });

  it("returns true when sourceType is unspecified but has a validated GW- prefix subSource", () => {
    expect(
      isGatewayAlert({
        sourceType: undefined,
        subSource: "GW-12",
      }),
    ).toBe(true);
  });

  it("returns false when sourceType is unspecified and subSource is not a gateway prefix", () => {
    expect(
      isGatewayAlert({
        sourceType: undefined,
        subSource: "DEV-104",
      }),
    ).toBe(false);
  });
});
