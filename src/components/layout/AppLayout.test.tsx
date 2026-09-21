// @vitest-environment jsdom
import {
  render,
  screen,
  cleanup,
  waitFor,
  fireEvent,
} from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import AppLayout from "./AppLayout";
import * as authService from "@/services/auth.service";
import * as settingsService from "@/services/settings.service";

const mockPush = vi.fn();
const mockReplace = vi.fn();

vi.mock("next/navigation", () => ({
  usePathname: vi.fn().mockReturnValue("/dashboard"),
  useRouter: vi.fn(() => ({
    push: mockPush,
    replace: mockReplace,
  })),
}));

vi.mock("@/services/auth.service", async (importOriginal) => {
  const actual = await importOriginal<typeof authService>();
  return {
    ...actual,
    getStoredToken: vi.fn(),
    getStoredUser: vi.fn(),
    hasPortalAccess: vi.fn(),
    isSuperAdminRole: vi.fn(),
    isSubAdminRole: vi.fn(),
    canAccessRoute: vi.fn(),
    isMaintenanceRestricted: vi.fn(),
    logout: vi.fn(),
    fetchProfileService: vi.fn().mockResolvedValue(null),
    updateStoredUser: vi.fn(),
    getProfileMutationVersion: vi.fn().mockReturnValue(1),
  };
});

vi.mock("@/services/settings.service", async (importOriginal) => {
  const actual = await importOriginal<typeof settingsService>();
  return {
    ...actual,
    fetchPublicMaintenance: vi.fn(),
    fetchCategorySettings: vi.fn(),
    updateCategorySettings: vi.fn(),
  };
});

vi.mock("./Sidebar", () => ({
  default: () => <aside data-testid="portal-sidebar">Sidebar Mock</aside>,
}));

vi.mock("./Navbar", () => ({
  default: () => <nav data-testid="portal-navbar">Navbar Mock</nav>,
}));

vi.mock("@/features/settings/components/MaintenanceBanner", () => ({
  MaintenanceBanner: () => (
    <div data-testid="maintenance-banner">Maintenance Banner Mock</div>
  ),
}));

describe("AppLayout - Maintenance Mode Sub-Admin Enforcement (Finding 2)", () => {
  const mockSubAdminUser: authService.AuthUser = {
    id: "sub-admin-1",
    name: "Alex SubAdmin",
    email: "alex@smartbin.io",
    role: "SUB_ADMIN",
    district: "District 1",
  };

  const mockSuperAdminUser: authService.AuthUser = {
    id: "super-admin-1",
    name: "Sarah SuperAdmin",
    email: "sarah@smartbin.io",
    role: "SUPER_ADMIN",
  };

  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(authService.getStoredToken).mockReturnValue("mock-valid-jwt");
    vi.mocked(authService.hasPortalAccess).mockReturnValue(true);
    vi.mocked(authService.isMaintenanceRestricted).mockImplementation(
      (role, isMaint) => Boolean(isMaint && role !== "SUPER_ADMIN"),
    );
    vi.mocked(authService.getProfileMutationVersion).mockReturnValue(1);
    vi.mocked(settingsService.fetchPublicMaintenance).mockResolvedValue({
      isMaintenanceMode: false,
      maintenanceMessage: "System operational.",
      estimatedEndTime: null,
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("renders portal route content and navigation for SUB_ADMIN when maintenance mode is inactive", async () => {
    vi.mocked(authService.getStoredUser).mockReturnValue(mockSubAdminUser);
    vi.mocked(authService.isSuperAdminRole).mockReturnValue(false);
    vi.mocked(authService.isSubAdminRole).mockReturnValue(true);
    vi.mocked(authService.canAccessRoute).mockReturnValue(true);

    render(
      <AppLayout>
        <div data-testid="dashboard-content">Protected Dashboard Content</div>
      </AppLayout>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("dashboard-content")).toBeDefined();
    });

    expect(screen.getByTestId("portal-sidebar")).toBeDefined();
    expect(screen.getByTestId("portal-navbar")).toBeDefined();
    expect(
      screen.queryByRole("region", { name: "Maintenance Lockdown" }),
    ).toBeNull();
  });

  it("blocks SUB_ADMIN from accessing portal route content during maintenance mode and displays lockdown screen", async () => {
    vi.mocked(authService.getStoredUser).mockReturnValue(mockSubAdminUser);
    vi.mocked(authService.isSuperAdminRole).mockReturnValue(false);
    vi.mocked(authService.isSubAdminRole).mockReturnValue(true);
    vi.mocked(authService.canAccessRoute).mockReturnValue(false);

    vi.mocked(settingsService.fetchPublicMaintenance).mockResolvedValue({
      isMaintenanceMode: true,
      maintenanceMessage: "Scheduled platform upgrade in progress.",
      estimatedEndTime: "2026-09-16T18:00:00.000Z",
    });

    render(
      <AppLayout>
        <div data-testid="dashboard-content">Protected Dashboard Content</div>
      </AppLayout>,
    );

    // Maintenance lockdown screen should be displayed with remote message
    await waitFor(() => {
      expect(
        screen.getByRole("region", { name: "Maintenance Lockdown" }),
      ).toBeDefined();
      expect(
        screen.getByText("Scheduled platform upgrade in progress."),
      ).toBeDefined();
    });

    expect(screen.getByText("System Maintenance in Progress")).toBeDefined();
    expect(screen.getByText(/Alex SubAdmin/)).toBeDefined();
    expect(screen.getByText(/SUB_ADMIN/)).toBeDefined();

    // Route content and portal navigation MUST be blocked
    expect(screen.queryByTestId("dashboard-content")).toBeNull();
    expect(screen.queryByTestId("portal-sidebar")).toBeNull();
    expect(screen.queryByTestId("portal-navbar")).toBeNull();
  });

  it("allows SUPER_ADMIN to continue accessing portal content and routes during maintenance mode", async () => {
    vi.mocked(authService.getStoredUser).mockReturnValue(mockSuperAdminUser);
    vi.mocked(authService.isSuperAdminRole).mockReturnValue(true);
    vi.mocked(authService.isSubAdminRole).mockReturnValue(false);
    vi.mocked(authService.isMaintenanceRestricted).mockReturnValue(false);
    vi.mocked(authService.canAccessRoute).mockReturnValue(true);

    vi.mocked(settingsService.fetchPublicMaintenance).mockResolvedValue({
      isMaintenanceMode: true,
      maintenanceMessage: "Scheduled platform upgrade in progress.",
      estimatedEndTime: "2026-09-16T18:00:00.000Z",
    });

    render(
      <AppLayout>
        <div data-testid="dashboard-content">Protected Dashboard Content</div>
      </AppLayout>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("dashboard-content")).toBeDefined();
    });

    expect(screen.getByTestId("portal-sidebar")).toBeDefined();
    expect(screen.getByTestId("portal-navbar")).toBeDefined();
    expect(screen.getByTestId("maintenance-banner")).toBeDefined();
    expect(
      screen.queryByRole("region", { name: "Maintenance Lockdown" }),
    ).toBeNull();
  });

  it("allows SUB_ADMIN to sign out from the maintenance lockdown screen", async () => {
    vi.mocked(authService.getStoredUser).mockReturnValue(mockSubAdminUser);
    vi.mocked(authService.isSuperAdminRole).mockReturnValue(false);
    vi.mocked(authService.isSubAdminRole).mockReturnValue(true);
    vi.mocked(authService.isMaintenanceRestricted).mockReturnValue(true);
    vi.mocked(authService.canAccessRoute).mockReturnValue(false);

    vi.mocked(settingsService.fetchPublicMaintenance).mockResolvedValue({
      isMaintenanceMode: true,
      maintenanceMessage: "Scheduled platform upgrade.",
      estimatedEndTime: null,
    });

    render(
      <AppLayout>
        <div data-testid="dashboard-content">Protected Dashboard Content</div>
      </AppLayout>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("region", { name: "Maintenance Lockdown" }),
      ).toBeDefined();
    });

    const signOutButton = screen.getByRole("button", { name: /Sign Out/i });
    fireEvent.click(signOutButton);

    expect(authService.logout).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith("/login");
  });

  it("dynamically locks out SUB_ADMIN when maintenance status event fires", async () => {
    vi.mocked(authService.getStoredUser).mockReturnValue(mockSubAdminUser);
    vi.mocked(authService.isSuperAdminRole).mockReturnValue(false);
    vi.mocked(authService.isSubAdminRole).mockReturnValue(true);
    // Initially not restricted
    vi.mocked(authService.isMaintenanceRestricted).mockImplementation(
      (_role, isMaint) => Boolean(isMaint),
    );
    vi.mocked(authService.canAccessRoute).mockReturnValue(true);

    render(
      <AppLayout>
        <div data-testid="dashboard-content">Protected Dashboard Content</div>
      </AppLayout>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("dashboard-content")).toBeDefined();
    });

    // Fire maintenance status event indicating maintenance is activated
    window.dispatchEvent(
      new CustomEvent(settingsService.MAINTENANCE_STATUS_EVENT, {
        detail: {
          isMaintenanceMode: true,
          maintenanceMessage: "Emergency maintenance activated remotely.",
        },
      }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole("region", { name: "Maintenance Lockdown" }),
      ).toBeDefined();
    });

    expect(screen.queryByTestId("dashboard-content")).toBeNull();
    expect(
      screen.getByText("Emergency maintenance activated remotely."),
    ).toBeDefined();
  });

  it("withholds protected content and child effects until maintenance status is resolved (Finding 1)", async () => {
    vi.mocked(authService.getStoredUser).mockReturnValue(mockSubAdminUser);
    vi.mocked(authService.isSuperAdminRole).mockReturnValue(false);
    vi.mocked(authService.isSubAdminRole).mockReturnValue(true);
    vi.mocked(authService.canAccessRoute).mockReturnValue(true);

    let resolveFetch: (
      value: settingsService.PublicMaintenanceResponse,
    ) => void;
    const pendingPromise =
      new Promise<settingsService.PublicMaintenanceResponse>((resolve) => {
        resolveFetch = resolve;
      });
    vi.mocked(settingsService.fetchPublicMaintenance).mockReturnValue(
      pendingPromise,
    );

    let childEffectRan = false;
    const ChildWithEffect = () => {
      React.useEffect(() => {
        childEffectRan = true;
      }, []);
      return (
        <div data-testid="dashboard-content">Protected Dashboard Content</div>
      );
    };

    render(
      <AppLayout>
        <ChildWithEffect />
      </AppLayout>,
    );

    // During loading, protected content and its effects MUST be withheld
    expect(screen.getByText("Checking system status...")).toBeDefined();
    expect(screen.queryByTestId("dashboard-content")).toBeNull();
    expect(childEffectRan).toBe(false);

    // Once status resolves to active maintenance
    resolveFetch!({
      isMaintenanceMode: true,
      maintenanceMessage: "Scheduled maintenance active.",
      estimatedEndTime: null,
    });

    await waitFor(() => {
      expect(
        screen.getByRole("region", { name: "Maintenance Lockdown" }),
      ).toBeDefined();
    });

    // Protected content was NEVER mounted
    expect(screen.queryByTestId("dashboard-content")).toBeNull();
    expect(childEffectRan).toBe(false);
  });

  it("restricts SUB_ADMIN and shows retry messaging when maintenance status fetch fails (Finding 1 - fail closed)", async () => {
    vi.mocked(authService.getStoredUser).mockReturnValue(mockSubAdminUser);
    vi.mocked(authService.isSuperAdminRole).mockReturnValue(false);
    vi.mocked(authService.isSubAdminRole).mockReturnValue(true);
    vi.mocked(authService.canAccessRoute).mockReturnValue(true);

    vi.mocked(settingsService.fetchPublicMaintenance).mockRejectedValue(
      new Error("Failed to fetch maintenance status: HTTP 500"),
    );

    render(
      <AppLayout>
        <div data-testid="dashboard-content">Protected Dashboard Content</div>
      </AppLayout>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("region", { name: "Maintenance Status Check Failed" }),
      ).toBeDefined();
      expect(screen.getByText("Unable to Verify System Status")).toBeDefined();
    });

    expect(
      screen.getByText(/Platform access is temporarily restricted/i),
    ).toBeDefined();
    expect(
      screen.getByRole("button", { name: /Check Status Again/i }),
    ).toBeDefined();
    expect(screen.getByRole("button", { name: /Sign Out/i })).toBeDefined();

    // Protected content MUST NOT be accessible
    expect(screen.queryByTestId("dashboard-content")).toBeNull();
    expect(screen.queryByTestId("portal-sidebar")).toBeNull();
  });

  it("allows SUB_ADMIN to retry status check after a fetch failure and grants access if maintenance is inactive", async () => {
    vi.mocked(authService.getStoredUser).mockReturnValue(mockSubAdminUser);
    vi.mocked(authService.isSuperAdminRole).mockReturnValue(false);
    vi.mocked(authService.isSubAdminRole).mockReturnValue(true);
    vi.mocked(authService.canAccessRoute).mockReturnValue(true);

    vi.mocked(settingsService.fetchPublicMaintenance).mockRejectedValueOnce(
      new Error("Network Error"),
    );

    render(
      <AppLayout>
        <div data-testid="dashboard-content">Protected Dashboard Content</div>
      </AppLayout>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("region", { name: "Maintenance Status Check Failed" }),
      ).toBeDefined();
    });

    // Now mock recovery
    vi.mocked(settingsService.fetchPublicMaintenance).mockResolvedValueOnce({
      isMaintenanceMode: false,
      maintenanceMessage: "System operational.",
      estimatedEndTime: null,
    });

    const retryBtn = screen.getByRole("button", {
      name: /Check Status Again/i,
    });
    fireEvent.click(retryBtn);

    await waitFor(() => {
      expect(screen.getByTestId("dashboard-content")).toBeDefined();
    });

    expect(
      screen.queryByRole("region", { name: "Maintenance Status Check Failed" }),
    ).toBeNull();
  });

  it("allows SUB_ADMIN to sign out from the status check failure screen", async () => {
    vi.mocked(authService.getStoredUser).mockReturnValue(mockSubAdminUser);
    vi.mocked(authService.isSuperAdminRole).mockReturnValue(false);
    vi.mocked(authService.isSubAdminRole).mockReturnValue(true);
    vi.mocked(authService.canAccessRoute).mockReturnValue(true);

    vi.mocked(settingsService.fetchPublicMaintenance).mockRejectedValue(
      new Error("Network Error"),
    );

    render(
      <AppLayout>
        <div data-testid="dashboard-content">Protected Dashboard Content</div>
      </AppLayout>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("region", { name: "Maintenance Status Check Failed" }),
      ).toBeDefined();
    });

    const signOutBtn = screen.getByRole("button", { name: /Sign Out/i });
    fireEvent.click(signOutBtn);

    expect(authService.logout).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith("/login");
  });

  it("prevents an older in-flight request from overwriting a newer maintenance activation event (Finding 1 fix)", async () => {
    vi.mocked(authService.getStoredUser).mockReturnValue(mockSubAdminUser);
    vi.mocked(authService.isSuperAdminRole).mockReturnValue(false);
    vi.mocked(authService.isSubAdminRole).mockReturnValue(true);
    vi.mocked(authService.canAccessRoute).mockReturnValue(true);

    let resolveInitialFetch!: (
      value: settingsService.PublicMaintenanceResponse,
    ) => void;
    const initialFetchPromise =
      new Promise<settingsService.PublicMaintenanceResponse>((resolve) => {
        resolveInitialFetch = resolve;
      });

    vi.mocked(settingsService.fetchPublicMaintenance).mockReturnValue(
      initialFetchPromise,
    );

    render(
      <AppLayout>
        <div data-testid="dashboard-content">Protected Dashboard Content</div>
      </AppLayout>,
    );

    // Initial state: checking system status
    expect(screen.getByText("Checking system status...")).toBeDefined();
    expect(screen.queryByTestId("dashboard-content")).toBeNull();

    // While initial request is still in-flight, Super Admin activates maintenance mode
    window.dispatchEvent(
      new CustomEvent(settingsService.MAINTENANCE_STATUS_EVENT, {
        detail: {
          isMaintenanceMode: true,
          maintenanceMessage: "Emergency maintenance activated.",
          estimatedEndTime: null,
        },
      }),
    );

    // Maintenance lockdown screen is now active
    await waitFor(() => {
      expect(
        screen.getByRole("region", { name: "Maintenance Lockdown" }),
      ).toBeDefined();
    });
    expect(screen.getByText("Emergency maintenance activated.")).toBeDefined();
    expect(screen.queryByTestId("dashboard-content")).toBeNull();

    // Now the delayed initial fetch finally resolves with isMaintenanceMode: false
    resolveInitialFetch({
      isMaintenanceMode: false,
      maintenanceMessage: "System operational.",
      estimatedEndTime: null,
    });

    // Wait for microtasks/promises
    await new Promise((resolve) => setTimeout(resolve, 50));

    // The stale initial response MUST NOT overwrite the active maintenance lockdown
    expect(
      screen.getByRole("region", { name: "Maintenance Lockdown" }),
    ).toBeDefined();
    expect(screen.queryByTestId("dashboard-content")).toBeNull();
    expect(screen.getByText("Emergency maintenance activated.")).toBeDefined();
  });

  it("prevents an older in-flight initial request from overwriting a newer cross-tab refresh (Finding 1 fix)", async () => {
    vi.mocked(authService.getStoredUser).mockReturnValue(mockSubAdminUser);
    vi.mocked(authService.isSuperAdminRole).mockReturnValue(false);
    vi.mocked(authService.isSubAdminRole).mockReturnValue(true);
    vi.mocked(authService.canAccessRoute).mockReturnValue(true);

    let resolveInitialFetch!: (
      value: settingsService.PublicMaintenanceResponse,
    ) => void;
    const initialFetchPromise =
      new Promise<settingsService.PublicMaintenanceResponse>((resolve) => {
        resolveInitialFetch = resolve;
      });

    let resolveRefreshFetch!: (
      value: settingsService.PublicMaintenanceResponse,
    ) => void;
    const refreshFetchPromise =
      new Promise<settingsService.PublicMaintenanceResponse>((resolve) => {
        resolveRefreshFetch = resolve;
      });

    vi.mocked(settingsService.fetchPublicMaintenance)
      .mockReturnValueOnce(initialFetchPromise)
      .mockReturnValueOnce(refreshFetchPromise);

    render(
      <AppLayout>
        <div data-testid="dashboard-content">Protected Dashboard Content</div>
      </AppLayout>,
    );

    expect(screen.getByText("Checking system status...")).toBeDefined();

    // Trigger cross-tab refresh via storage event
    window.dispatchEvent(new Event("storage"));

    // Newer refresh resolves first to ACTIVE maintenance
    resolveRefreshFetch({
      isMaintenanceMode: true,
      maintenanceMessage: "Cross-tab scheduled maintenance.",
      estimatedEndTime: null,
    });

    await waitFor(() => {
      expect(
        screen.getByRole("region", { name: "Maintenance Lockdown" }),
      ).toBeDefined();
    });
    expect(screen.getByText("Cross-tab scheduled maintenance.")).toBeDefined();
    expect(screen.queryByTestId("dashboard-content")).toBeNull();

    // Delayed initial request resolves to INACTIVE
    resolveInitialFetch({
      isMaintenanceMode: false,
      maintenanceMessage: "All systems normal.",
      estimatedEndTime: null,
    });

    await new Promise((resolve) => setTimeout(resolve, 50));

    // The delayed response MUST NOT restore Sub-Admin portal access
    expect(
      screen.getByRole("region", { name: "Maintenance Lockdown" }),
    ).toBeDefined();
    expect(screen.queryByTestId("dashboard-content")).toBeNull();
  });

  it("prevents an older failed in-flight request from overwriting a newer maintenance activation", async () => {
    vi.mocked(authService.getStoredUser).mockReturnValue(mockSubAdminUser);
    vi.mocked(authService.isSuperAdminRole).mockReturnValue(false);
    vi.mocked(authService.isSubAdminRole).mockReturnValue(true);
    vi.mocked(authService.canAccessRoute).mockReturnValue(true);

    let rejectInitialFetch!: (reason?: unknown) => void;
    const initialFetchPromise =
      new Promise<settingsService.PublicMaintenanceResponse>((_, reject) => {
        rejectInitialFetch = reject;
      });

    vi.mocked(settingsService.fetchPublicMaintenance).mockReturnValue(
      initialFetchPromise,
    );

    render(
      <AppLayout>
        <div data-testid="dashboard-content">Protected Dashboard Content</div>
      </AppLayout>,
    );

    // Authoritative event arrives while initial request is still in-flight
    window.dispatchEvent(
      new CustomEvent(settingsService.MAINTENANCE_STATUS_EVENT, {
        detail: {
          isMaintenanceMode: true,
          maintenanceMessage: "Maintenance active via push event.",
          estimatedEndTime: null,
        },
      }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole("region", { name: "Maintenance Lockdown" }),
      ).toBeDefined();
    });

    // Older initial fetch rejects with network error
    rejectInitialFetch(new Error("Network Error"));

    await new Promise((resolve) => setTimeout(resolve, 50));

    // Must remain in Maintenance Lockdown, NOT overwrite with error screen
    expect(
      screen.getByRole("region", { name: "Maintenance Lockdown" }),
    ).toBeDefined();
    expect(
      screen.queryByRole("region", {
        name: "Maintenance Status Check Failed",
      }),
    ).toBeNull();
  });

  it("prevents an older retry request from overwriting a newer maintenance activation event", async () => {
    vi.mocked(authService.getStoredUser).mockReturnValue(mockSubAdminUser);
    vi.mocked(authService.isSuperAdminRole).mockReturnValue(false);
    vi.mocked(authService.isSubAdminRole).mockReturnValue(true);
    vi.mocked(authService.canAccessRoute).mockReturnValue(true);

    // Initial mount fails, displaying status check failed screen
    vi.mocked(settingsService.fetchPublicMaintenance).mockRejectedValueOnce(
      new Error("Status check failed"),
    );

    render(
      <AppLayout>
        <div data-testid="dashboard-content">Protected Dashboard Content</div>
      </AppLayout>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("region", {
          name: "Maintenance Status Check Failed",
        }),
      ).toBeDefined();
    });

    let resolveRetryFetch!: (
      value: settingsService.PublicMaintenanceResponse,
    ) => void;
    const retryPromise = new Promise<settingsService.PublicMaintenanceResponse>(
      (resolve) => {
        resolveRetryFetch = resolve;
      },
    );
    vi.mocked(settingsService.fetchPublicMaintenance).mockReturnValueOnce(
      retryPromise,
    );

    const retryBtn = screen.getByRole("button", {
      name: /Check Status Again/i,
    });
    fireEvent.click(retryBtn);

    // While retry is pending, an authoritative activation event arrives
    window.dispatchEvent(
      new CustomEvent(settingsService.MAINTENANCE_STATUS_EVENT, {
        detail: {
          isMaintenanceMode: true,
          maintenanceMessage: "Maintenance enabled while retrying.",
          estimatedEndTime: null,
        },
      }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole("region", { name: "Maintenance Lockdown" }),
      ).toBeDefined();
    });

    // Older retry resolves with isMaintenanceMode: false
    resolveRetryFetch({
      isMaintenanceMode: false,
      maintenanceMessage: "Operational",
      estimatedEndTime: null,
    });

    await new Promise((resolve) => setTimeout(resolve, 50));

    // Must remain locked down
    expect(
      screen.getByRole("region", { name: "Maintenance Lockdown" }),
    ).toBeDefined();
    expect(screen.queryByTestId("dashboard-content")).toBeNull();
  });
});

describe("AppLayout - Profile Hydration Race Condition & Session Identity Protection (Finding 1)", () => {
  const mockUser: authService.AuthUser = {
    id: "user-123",
    name: "Alex Normal",
    email: "alex@smartbin.io",
    role: "ADMIN",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(authService.getStoredToken).mockReturnValue("valid-jwt-token-1");
    vi.mocked(authService.getStoredUser).mockReturnValue(mockUser);
    vi.mocked(authService.hasPortalAccess).mockReturnValue(true);
    vi.mocked(authService.isSuperAdminRole).mockReturnValue(false);
    vi.mocked(authService.canAccessRoute).mockReturnValue(true);
    vi.mocked(authService.isMaintenanceRestricted).mockReturnValue(false);
    vi.mocked(authService.getProfileMutationVersion).mockReturnValue(1);
    vi.mocked(settingsService.fetchPublicMaintenance).mockResolvedValue({
      isMaintenanceMode: false,
      maintenanceMessage: "Operational",
      estimatedEndTime: null,
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("passes an AbortSignal and persist: false to fetchProfileService on mount", async () => {
    vi.mocked(authService.fetchProfileService).mockResolvedValue(null);

    render(
      <AppLayout>
        <div data-testid="dashboard-content">Content</div>
      </AppLayout>,
    );

    await waitFor(() => {
      expect(authService.fetchProfileService).toHaveBeenCalledWith(
        expect.objectContaining({
          signal: expect.any(AbortSignal),
          persist: false,
        }),
      );
    });
  });

  it("aborts in-flight profile hydration request on unmount", async () => {
    let capturedSignal: AbortSignal | undefined;
    vi.mocked(authService.fetchProfileService).mockImplementation((options) => {
      capturedSignal = options?.signal;
      return new Promise(() => {}); // Never resolves
    });

    const { unmount } = render(
      <AppLayout>
        <div data-testid="dashboard-content">Content</div>
      </AppLayout>,
    );

    await waitFor(() => {
      expect(authService.fetchProfileService).toHaveBeenCalled();
    });

    expect(capturedSignal).toBeDefined();
    expect(capturedSignal?.aborted).toBe(false);

    unmount();

    expect(capturedSignal?.aborted).toBe(true);
  });

  it("persists fetched profile when session identity and version remain unchanged", async () => {
    const fullProfile: authService.AuthUser = {
      ...mockUser,
      name: "Alex Full Hydrated",
      phone: "0123456789",
      district: "District 1",
      avatar_url: "https://example.com/avatar.jpg",
    };

    vi.mocked(authService.fetchProfileService).mockResolvedValue(fullProfile);

    render(
      <AppLayout>
        <div data-testid="dashboard-content">Content</div>
      </AppLayout>,
    );

    await waitFor(() => {
      expect(authService.updateStoredUser).toHaveBeenCalledWith(fullProfile);
    });
  });

  it("does NOT persist if the user logged out before the hydration response resolved", async () => {
    let resolveProfile!: (res: authService.AuthUser | null) => void;
    const pendingPromise = new Promise<authService.AuthUser | null>(
      (resolve) => {
        resolveProfile = resolve;
      },
    );
    vi.mocked(authService.fetchProfileService).mockReturnValue(pendingPromise);

    render(
      <AppLayout>
        <div data-testid="dashboard-content">Content</div>
      </AppLayout>,
    );

    await waitFor(() => {
      expect(authService.fetchProfileService).toHaveBeenCalled();
    });

    // User logs out before delayed response resolves
    vi.mocked(authService.getStoredToken).mockReturnValue(null);
    vi.mocked(authService.getStoredUser).mockReturnValue(null);

    // Profile arrives
    resolveProfile({
      ...mockUser,
      name: "Late Profile Arrival",
    });

    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(authService.updateStoredUser).not.toHaveBeenCalled();
  });

  it("does NOT persist if session token or user identity changed to another account", async () => {
    let resolveProfile!: (res: authService.AuthUser | null) => void;
    const pendingPromise = new Promise<authService.AuthUser | null>(
      (resolve) => {
        resolveProfile = resolve;
      },
    );
    vi.mocked(authService.fetchProfileService).mockReturnValue(pendingPromise);

    render(
      <AppLayout>
        <div data-testid="dashboard-content">Content</div>
      </AppLayout>,
    );

    await waitFor(() => {
      expect(authService.fetchProfileService).toHaveBeenCalled();
    });

    // Account switched to another user
    vi.mocked(authService.getStoredToken).mockReturnValue(
      "new-account-jwt-token-2",
    );
    vi.mocked(authService.getStoredUser).mockReturnValue({
      id: "user-999",
      name: "Different User",
      email: "different@smartbin.io",
      role: "SUB_ADMIN",
    });

    resolveProfile({
      ...mockUser,
      name: "User 123 Late Profile",
    });

    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(authService.updateStoredUser).not.toHaveBeenCalled();
  });

  it("does NOT overwrite storage if profile was updated while hydration request was in-flight", async () => {
    let resolveProfile!: (res: authService.AuthUser | null) => void;
    const pendingPromise = new Promise<authService.AuthUser | null>(
      (resolve) => {
        resolveProfile = resolve;
      },
    );
    vi.mocked(authService.fetchProfileService).mockReturnValue(pendingPromise);
    // Initial mutation version is 1
    vi.mocked(authService.getProfileMutationVersion).mockReturnValue(1);

    render(
      <AppLayout>
        <div data-testid="dashboard-content">Content</div>
      </AppLayout>,
    );

    await waitFor(() => {
      expect(authService.fetchProfileService).toHaveBeenCalled();
    });

    // In the meantime, user updated their profile (e.g. name or avatar in Profile page)
    // Mutation version has incremented to 2
    vi.mocked(authService.getProfileMutationVersion).mockReturnValue(2);

    // Old hydration response arrives with outdated profile data
    resolveProfile({
      ...mockUser,
      name: "Old Outdated Name",
    });

    await new Promise((resolve) => setTimeout(resolve, 50));

    // Must not call updateStoredUser with the outdated response
    expect(authService.updateStoredUser).not.toHaveBeenCalled();
  });
});
