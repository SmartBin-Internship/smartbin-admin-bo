// @vitest-environment jsdom
import {
  render,
  screen,
  cleanup,
  waitFor,
  fireEvent,
} from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { SettingsPageContent } from "./SettingsPageContent";
import { MaintenanceBanner } from "./components/MaintenanceBanner";
import * as settingsService from "@/services/settings.service";
import * as authService from "@/services/auth.service";
import type {
  AllSettingsData,
  SettingCategoryResponse,
} from "@/types/settings.types";
import { SettingsConflictError } from "@/services/settings.service";

vi.mock("@/services/settings.service", async (importOriginal) => {
  const actual = await importOriginal<typeof settingsService>();
  return {
    ...actual,
    fetchAllSettings: vi.fn(),
    fetchCategorySettings: vi.fn(),
    updateCategorySettings: vi.fn(),
    fetchPublicMaintenance: vi.fn(),
  };
});

vi.mock("@/services/auth.service", async (importOriginal) => {
  const actual = await importOriginal<typeof authService>();
  return {
    ...actual,
    getStoredUser: vi.fn(),
    isSuperAdminRole: vi.fn(),
  };
});

vi.mock("@/services/activity-log.service", () => ({
  fetchActivityLogs: vi.fn().mockResolvedValue({
    data: [
      {
        id: "log-1",
        action: "UPDATE",
        resource: "system",
        details: "Updated Authentication & Security settings",
        userName: "Jane Admin",
        userEmail: "jane@smartbin.io",
        userRole: "SUPER_ADMIN",
        status: "SUCCESS",
        createdAt: "2026-09-15T07:00:00.000Z",
      },
    ],
    meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
  }),
}));

const mockAllSettings: AllSettingsData = {
  authentication: {
    passwordMinLength: 8,
    requireUppercase: true,
    requireLowercase: true,
    requireNumbers: true,
    requireSpecialCharacters: false,
    maxLoginAttempts: 5,
    lockoutDurationMinutes: 15,
    sessionTimeoutMinutes: 120,
  },
  notifications: {
    systemEmailNotifications: true,
    adminAlertDigest: true,
    alertDigestFrequency: "daily",
    criticalAlertNotification: true,
    senderDisplayName: "SmartBin Notifications",
  },
  api: {
    enablePublicApi: true,
    apiVersionHeaderRequired: false,
  },
  maintenance: {
    isMaintenanceMode: false,
    maintenanceMessage: "System under maintenance.",
    estimatedEndTime: null,
  },
};

const mockCategoryResponse: SettingCategoryResponse<
  typeof mockAllSettings.authentication
> = {
  category: "authentication",
  values: mockAllSettings.authentication,
  updatedAt: "2026-09-15T07:00:00.000Z",
  updatedBy: {
    id: "admin-1",
    name: "Jane Admin",
    email: "jane@smartbin.io",
  },
};

describe("Settings Module - Frontend Contract & UX Verification", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(settingsService.fetchAllSettings).mockResolvedValue(
      mockAllSettings,
    );
    vi.mocked(settingsService.fetchCategorySettings).mockResolvedValue(
      mockCategoryResponse,
    );
    vi.mocked(settingsService.fetchPublicMaintenance).mockResolvedValue({
      isMaintenanceMode: false,
      maintenanceMessage: "",
      estimatedEndTime: null,
    });
    vi.mocked(authService.getStoredUser).mockReturnValue({
      id: "admin-1",
      name: "Jane Admin",
      email: "jane@smartbin.io",
      role: "SUPER_ADMIN",
    });
    vi.mocked(authService.isSuperAdminRole).mockReturnValue(true);
  });

  afterEach(() => {
    cleanup();
  });

  it("renders page title, tabs, and loads settings for Authentication category by default", async () => {
    render(<SettingsPageContent />);

    expect(screen.getByText("Loading platform settings...")).toBeDefined();

    await waitFor(() => {
      expect(screen.getByText("System Settings")).toBeDefined();
    });

    expect(screen.getByText("Authentication & Security")).toBeDefined();
    expect(screen.getByText("Notifications")).toBeDefined();
    expect(screen.getByText("API Configuration")).toBeDefined();
    expect(screen.getByText("Maintenance Mode")).toBeDefined();

    // Check Authentication controls
    expect(screen.getByText("Password Policy")).toBeDefined();
    expect(screen.getByText("Minimum Password Length")).toBeDefined();
    expect(
      screen.getByText("Login Protection & Account Lockout"),
    ).toBeDefined();
    expect(screen.getByText("Session Management")).toBeDefined();

    // Super Admin badge
    expect(screen.getByText("Super Admin Access")).toBeDefined();
  });

  it("switches to Notifications category and demonstrates progressive disclosure of alertDigestFrequency", async () => {
    render(<SettingsPageContent />);

    await waitFor(() => {
      expect(screen.getByText("System Settings")).toBeDefined();
    });

    // Click Notifications tab
    fireEvent.click(screen.getByRole("tab", { name: /Notifications/i }));

    await waitFor(() => {
      expect(screen.getByText("Email Dispatch Controls")).toBeDefined();
      expect(screen.getByText("Administrator Alert Digest")).toBeDefined();
      expect(screen.getByText("Sender Information")).toBeDefined();
    });

    // Since adminAlertDigest is true, digest frequency selector should be visible
    expect(screen.getByText("Digest Delivery Frequency")).toBeDefined();
    expect(screen.getByRole("button", { name: /Daily/i })).toBeDefined();
    expect(screen.getByRole("button", { name: /Weekly/i })).toBeDefined();

    // Now toggle adminAlertDigest OFF
    const digestSwitch = screen.getByRole("switch", {
      name: /Enable Alert Digest/i,
    });
    fireEvent.click(digestSwitch);

    // Digest Delivery Frequency should now be hidden
    expect(screen.queryByText("Digest Delivery Frequency")).toBeNull();
  });

  it("marks category as dirty when a field changes and enables Save Changes and Discard Changes", async () => {
    render(<SettingsPageContent />);

    await waitFor(() => {
      expect(screen.getByText("System Settings")).toBeDefined();
    });

    const saveButton = screen.getByRole("button", { name: /Save Changes/i });
    const discardButton = screen.getByRole("button", {
      name: /Discard Changes/i,
    });

    // Initially disabled because not dirty
    expect(saveButton.hasAttribute("disabled")).toBe(true);
    expect(discardButton.hasAttribute("disabled")).toBe(true);

    // Change requireUppercase switch
    const uppercaseSwitch = screen.getByRole("switch", {
      name: /Require Uppercase Letter/i,
    });
    fireEvent.click(uppercaseSwitch);

    // Should now be dirty and buttons enabled
    expect(saveButton.hasAttribute("disabled")).toBe(false);
    expect(discardButton.hasAttribute("disabled")).toBe(false);

    // Click Discard Changes
    fireEvent.click(discardButton);

    // Should revert and buttons disabled again
    expect(saveButton.hasAttribute("disabled")).toBe(true);
    expect(discardButton.hasAttribute("disabled")).toBe(true);
  });

  it("sends ONLY changed fields to PATCH /settings/:category when saving", async () => {
    vi.mocked(settingsService.updateCategorySettings).mockResolvedValueOnce({
      category: "authentication",
      values: {
        ...mockAllSettings.authentication,
        requireUppercase: false,
      },
      updatedAt: "2026-09-15T08:00:00.000Z",
      updatedBy: {
        id: "admin-1",
        name: "Jane Admin",
        email: "jane@smartbin.io",
      },
    });

    render(<SettingsPageContent />);

    await waitFor(() => {
      expect(screen.getByText("System Settings")).toBeDefined();
    });

    // Toggle requireUppercase switch
    const uppercaseSwitch = screen.getByRole("switch", {
      name: /Require Uppercase Letter/i,
    });
    fireEvent.click(uppercaseSwitch);

    const saveButton = screen.getByRole("button", { name: /Save Changes/i });
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(settingsService.updateCategorySettings).toHaveBeenCalledWith(
        "authentication",
        { requireUppercase: false },
        expect.any(String),
      );
    });

    // After save, buttons disabled again (isDirty cleared)
    expect(saveButton.hasAttribute("disabled")).toBe(true);
  });

  it("enforces validation constraints (e.g. min password length 6-32) and blocks saving with error", async () => {
    render(<SettingsPageContent />);

    await waitFor(() => {
      expect(screen.getByText("System Settings")).toBeDefined();
    });

    const passwordInput = screen.getByRole("spinbutton", {
      name: "Minimum Password Length",
    });

    // Set invalid value: 4 (less than 6)
    fireEvent.change(passwordInput, { target: { value: "4" } });
    fireEvent.blur(passwordInput);

    await waitFor(() => {
      expect(
        screen.getByText(
          /Password minimum length must be an integer between 6 and 32/i,
        ),
      ).toBeDefined();
    });

    const saveButton = screen.getByRole("button", { name: /Save Changes/i });
    expect(saveButton.hasAttribute("disabled")).toBe(true);
    expect(settingsService.updateCategorySettings).not.toHaveBeenCalled();
  });

  it("renders read-only mode for SUB_ADMIN, disables inputs and displays warning banner", async () => {
    vi.mocked(authService.getStoredUser).mockReturnValue({
      id: "sub-1",
      name: "John SubAdmin",
      email: "john@smartbin.io",
      role: "SUB_ADMIN",
    });
    vi.mocked(authService.isSuperAdminRole).mockReturnValue(false);

    render(<SettingsPageContent />);

    await waitFor(() => {
      expect(screen.getByText("System Settings")).toBeDefined();
    });

    // Check Sub-Admin banner
    expect(
      screen.getByText(
        /Read-Only: Super Administrator privileges required to modify settings/i,
      ),
    ).toBeDefined();

    // Inputs should be disabled
    const uppercaseSwitch = screen.getByRole("switch", {
      name: /Require Uppercase Letter/i,
    });
    expect(uppercaseSwitch.hasAttribute("disabled")).toBe(true);

    // Save Changes button should not be present in read-only footer
    expect(screen.queryByRole("button", { name: /Save Changes/i })).toBeNull();
    expect(
      screen.getByText(/Read-only mode: changes cannot be saved/i),
    ).toBeDefined();
  });

  it("shows high-risk confirmation modal before enabling Maintenance Mode", async () => {
    render(<SettingsPageContent />);

    await waitFor(() => {
      expect(screen.getByText("System Settings")).toBeDefined();
    });

    // Go to Maintenance tab
    fireEvent.click(screen.getByRole("tab", { name: /Maintenance Mode/i }));

    await waitFor(() => {
      expect(screen.getByText("Maintenance Mode Activation")).toBeDefined();
    });

    const maintenanceSwitch = screen.getByRole("switch", {
      name: /System Maintenance Mode/i,
    });

    // Click switch
    fireEvent.click(maintenanceSwitch);

    // Modal should appear
    expect(screen.getByText("Enable Maintenance Mode?")).toBeDefined();
    expect(screen.getByText(/Activating Maintenance Mode is a/i)).toBeDefined();

    // Switch should NOT be active yet
    expect(screen.getByText("INACTIVE (OPERATIONAL)")).toBeDefined();

    // Confirm in modal
    const confirmButton = screen.getByRole("button", {
      name: "Enable Maintenance Mode",
    });
    fireEvent.click(confirmButton);

    // Now it should be active in local state
    expect(screen.getByText("ACTIVE (RESTRICTED)")).toBeDefined();
  });

  it("prompts unsaved changes modal when switching tabs with dirty state", async () => {
    render(<SettingsPageContent />);

    await waitFor(() => {
      expect(screen.getByText("System Settings")).toBeDefined();
    });

    // Edit a field in Authentication
    const uppercaseSwitch = screen.getByRole("switch", {
      name: /Require Uppercase Letter/i,
    });
    fireEvent.click(uppercaseSwitch);

    // Try to switch to API tab
    fireEvent.click(screen.getByRole("tab", { name: /API Configuration/i }));

    // Unsaved Changes modal should appear
    expect(screen.getByText("Unsaved Changes")).toBeDefined();
    expect(screen.getByText(/Moving to/i)).toBeDefined();

    // Choose Stay on Section
    fireEvent.click(screen.getByRole("button", { name: "Stay on Section" }));
    expect(screen.getByText("Password Policy")).toBeDefined();

    // Try again and choose Discard & Switch
    fireEvent.click(screen.getByRole("tab", { name: /API Configuration/i }));
    fireEvent.click(screen.getByRole("button", { name: "Discard & Switch" }));

    // Should now be on API Configuration tab
    await waitFor(() => {
      expect(screen.getByText("Public Citizen API Access")).toBeDefined();
    });
  });

  it("rebases non-overlapping remote changes during active edit without reverting them on save (Finding 1)", async () => {
    render(<SettingsPageContent />);

    await waitFor(() => {
      expect(screen.getByText("System Settings")).toBeDefined();
    });

    // Admin A changes passwordMinLength from 8 to 12
    const passwordInput = screen.getByRole("spinbutton", {
      name: "Minimum Password Length",
    });
    fireEvent.change(passwordInput, { target: { value: "12" } });
    fireEvent.blur(passwordInput);

    // Admin B remotely saves requireUppercase = false
    const remoteAllSettings: AllSettingsData = {
      ...mockAllSettings,
      authentication: {
        ...mockAllSettings.authentication,
        requireUppercase: false,
      },
    };
    vi.mocked(settingsService.fetchAllSettings).mockResolvedValue(
      remoteAllSettings,
    );
    vi.mocked(settingsService.fetchCategorySettings).mockResolvedValue({
      category: "authentication",
      values: remoteAllSettings.authentication,
      updatedAt: "2026-09-15T08:30:00.000Z",
      updatedBy: { id: "admin-2", name: "Bob Admin", email: "bob@smartbin.io" },
    });

    // Fire remote settings updated event
    window.dispatchEvent(
      new CustomEvent(settingsService.SETTINGS_UPDATED_EVENT, {
        detail: {
          category: "authentication",
          data: remoteAllSettings.authentication,
        },
      }),
    );

    // Verify toast or rebase
    await waitFor(() => {
      expect(
        screen.getByText(/Remote updates merged with your unsaved changes/i),
      ).toBeDefined();
    });

    // Verify requireUppercase switch in UI now reflects the remote change (false)
    const uppercaseSwitch = screen.getByRole("switch", {
      name: /Require Uppercase Letter/i,
    });
    expect(uppercaseSwitch.getAttribute("aria-checked")).toBe("false");

    // Verify Admin A's local passwordMinLength is still 12
    expect((passwordInput as HTMLInputElement).value).toBe("12");

    // Admin A saves their changes
    vi.mocked(settingsService.updateCategorySettings).mockResolvedValueOnce({
      category: "authentication",
      values: {
        ...remoteAllSettings.authentication,
        passwordMinLength: 12,
      },
      updatedAt: "2026-09-15T08:35:00.000Z",
      updatedBy: {
        id: "admin-1",
        name: "Jane Admin",
        email: "jane@smartbin.io",
      },
    });

    const saveButton = screen.getByRole("button", { name: /Save Changes/i });
    fireEvent.click(saveButton);

    // CRUCIAL: The PATCH payload must ONLY contain { passwordMinLength: 12 }
    // It must NOT contain requireUppercase: true!
    await waitFor(() => {
      expect(settingsService.updateCategorySettings).toHaveBeenCalledWith(
        "authentication",
        { passwordMinLength: 12 },
        expect.any(String),
      );
    });
  });

  it("sends rebased server timestamp as expectedUpdatedAt when preflight rebase occurs (Finding 1)", async () => {
    render(<SettingsPageContent />);

    await waitFor(() => {
      expect(screen.getByText("System Settings")).toBeDefined();
    });

    // Admin A changes passwordMinLength from 8 to 12
    const passwordInput = screen.getByRole("spinbutton", {
      name: "Minimum Password Length",
    });
    fireEvent.change(passwordInput, { target: { value: "12" } });
    fireEvent.blur(passwordInput);

    // Remote server has a non-conflicting change (requireNumbers: false) saved at 08:45:00
    const rebasedServerResponse: SettingCategoryResponse<
      typeof mockAllSettings.authentication
    > = {
      category: "authentication",
      values: {
        ...mockAllSettings.authentication,
        requireNumbers: false,
      },
      updatedAt: "2026-09-15T08:45:00.000Z",
      updatedBy: { id: "admin-2", name: "Bob Admin", email: "bob@smartbin.io" },
    };

    // Preflight fetch returns the new server timestamp and values
    vi.mocked(settingsService.fetchCategorySettings).mockResolvedValue(
      rebasedServerResponse,
    );

    vi.mocked(settingsService.updateCategorySettings).mockResolvedValue({
      category: "authentication",
      values: {
        ...rebasedServerResponse.values,
        passwordMinLength: 12,
      },
      updatedAt: "2026-09-15T08:46:00.000Z",
      updatedBy: {
        id: "admin-1",
        name: "Jane Admin",
        email: "jane@smartbin.io",
      },
    });

    const saveButton = screen.getByRole("button", { name: /Save Changes/i });
    fireEvent.click(saveButton);

    // Finding 1 verification: The PATCH MUST send the rebased server timestamp (08:45:00)
    // as expectedUpdatedAt, NOT the initial stale timestamp (07:00:00).
    await waitFor(() => {
      expect(settingsService.updateCategorySettings).toHaveBeenCalledWith(
        "authentication",
        { passwordMinLength: 12 },
        "2026-09-15T08:45:00.000Z",
      );
    });
  });

  it("prompts ConflictResolutionModal on overlapping remote changes and allows accepting server values", async () => {
    render(<SettingsPageContent />);

    await waitFor(() => {
      expect(screen.getByText("System Settings")).toBeDefined();
    });

    // Admin A edits passwordMinLength to 14
    const passwordInput = screen.getByRole("spinbutton", {
      name: "Minimum Password Length",
    });
    fireEvent.change(passwordInput, { target: { value: "14" } });
    fireEvent.blur(passwordInput);

    // Admin B remotely changed passwordMinLength to 10
    const remoteAllSettings: AllSettingsData = {
      ...mockAllSettings,
      authentication: {
        ...mockAllSettings.authentication,
        passwordMinLength: 10,
      },
    };
    vi.mocked(settingsService.fetchAllSettings).mockResolvedValue(
      remoteAllSettings,
    );
    vi.mocked(settingsService.fetchCategorySettings).mockResolvedValue({
      category: "authentication",
      values: remoteAllSettings.authentication,
      updatedAt: "2026-09-15T09:00:00.000Z",
      updatedBy: { id: "admin-2", name: "Bob Admin", email: "bob@smartbin.io" },
    });

    window.dispatchEvent(
      new CustomEvent(settingsService.SETTINGS_UPDATED_EVENT, {
        detail: {
          category: "authentication",
          data: remoteAllSettings.authentication,
        },
      }),
    );

    // Conflict modal should appear
    await waitFor(() => {
      expect(screen.getByText("Settings Conflict Detected")).toBeDefined();
    });

    expect(
      screen.getAllByText("Minimum Password Length").length,
    ).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("14")).toBeDefined();
    expect(screen.getByText("10")).toBeDefined();

    // Click "Accept Server Values"
    const acceptButton = screen.getByRole("button", {
      name: /Accept Server Values/i,
    });
    fireEvent.click(acceptButton);

    // Modal closes and input now has server value 10
    await waitFor(() => {
      expect(screen.queryByText("Settings Conflict Detected")).toBeNull();
      expect((passwordInput as HTMLInputElement).value).toBe("10");
    });
  });

  it("allows keeping local changes during conflict resolution and saving to overwrite server", async () => {
    render(<SettingsPageContent />);

    await waitFor(() => {
      expect(screen.getByText("System Settings")).toBeDefined();
    });

    // Admin A edits passwordMinLength to 16
    const passwordInput = screen.getByRole("spinbutton", {
      name: "Minimum Password Length",
    });
    fireEvent.change(passwordInput, { target: { value: "16" } });
    fireEvent.blur(passwordInput);

    // Admin B remotely changed passwordMinLength to 10
    const remoteAllSettings: AllSettingsData = {
      ...mockAllSettings,
      authentication: {
        ...mockAllSettings.authentication,
        passwordMinLength: 10,
      },
    };
    vi.mocked(settingsService.fetchAllSettings).mockResolvedValue(
      remoteAllSettings,
    );
    vi.mocked(settingsService.fetchCategorySettings).mockResolvedValue({
      category: "authentication",
      values: remoteAllSettings.authentication,
      updatedAt: "2026-09-15T09:00:00.000Z",
      updatedBy: { id: "admin-2", name: "Bob Admin", email: "bob@smartbin.io" },
    });

    window.dispatchEvent(
      new CustomEvent(settingsService.SETTINGS_UPDATED_EVENT, {
        detail: {
          category: "authentication",
          data: remoteAllSettings.authentication,
        },
      }),
    );

    await waitFor(() => {
      expect(screen.getByText("Settings Conflict Detected")).toBeDefined();
    });

    // Click "Keep My Changes"
    const keepButton = screen.getByRole("button", {
      name: /Keep My Changes/i,
    });
    fireEvent.click(keepButton);

    await waitFor(() => {
      expect(screen.queryByText("Settings Conflict Detected")).toBeNull();
      expect((passwordInput as HTMLInputElement).value).toBe("16");
    });

    // Now Admin A clicks "Save Changes"
    vi.mocked(settingsService.updateCategorySettings).mockResolvedValueOnce({
      category: "authentication",
      values: {
        ...remoteAllSettings.authentication,
        passwordMinLength: 16,
      },
      updatedAt: "2026-09-15T09:05:00.000Z",
      updatedBy: {
        id: "admin-1",
        name: "Jane Admin",
        email: "jane@smartbin.io",
      },
    });

    const saveButton = screen.getByRole("button", { name: /Save Changes/i });
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(settingsService.updateCategorySettings).toHaveBeenCalledWith(
        "authentication",
        { passwordMinLength: 16 },
        expect.any(String),
      );
    });
  });

  it("handles HTTP 409 conflict on save by triggering rebase and showing ConflictResolutionModal (Finding 1 - optimistic concurrency)", async () => {
    render(<SettingsPageContent />);

    await waitFor(() => {
      expect(screen.getByText("System Settings")).toBeDefined();
    });

    // Admin A edits passwordMinLength to 14
    const passwordInput = screen.getByRole("spinbutton", {
      name: "Minimum Password Length",
    });
    fireEvent.change(passwordInput, { target: { value: "14" } });
    fireEvent.blur(passwordInput);

    // Server returns 409 because Admin B already changed passwordMinLength to 10
    vi.mocked(settingsService.updateCategorySettings).mockRejectedValueOnce(
      new SettingsConflictError(
        "Settings were modified by another administrator. Please refresh and try again.",
        {
          category: "authentication",
          values: {
            ...mockAllSettings.authentication,
            passwordMinLength: 10,
          },
          updatedAt: "2026-09-15T09:00:00.000Z",
          updatedBy: {
            id: "admin-2",
            name: "Bob Admin",
            email: "bob@smartbin.io",
          },
        },
      ),
    );

    const saveButton = screen.getByRole("button", { name: /Save Changes/i });
    fireEvent.click(saveButton);

    // Should trigger ConflictResolutionModal since both admins changed passwordMinLength
    await waitFor(() => {
      expect(screen.getByText("Settings Conflict Detected")).toBeDefined();
    });

    // Verify the conflict shows the competing values
    expect(
      screen.getAllByText("Minimum Password Length").length,
    ).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("14")).toBeDefined();
    expect(screen.getByText("10")).toBeDefined();
  });

  it("blocks save and re-prompts ConflictResolutionModal after dismissing conflict dialog without resolution (Finding 1 - close-then-save regression)", async () => {
    render(<SettingsPageContent />);

    await waitFor(() => {
      expect(screen.getByText("System Settings")).toBeDefined();
    });

    // Admin edits passwordMinLength to 16
    const passwordInput = screen.getByRole("spinbutton", {
      name: "Minimum Password Length",
    });
    fireEvent.change(passwordInput, { target: { value: "16" } });
    fireEvent.blur(passwordInput);

    // Remote server returns 409 because another admin saved passwordMinLength: 12 at 09:15:00
    vi.mocked(settingsService.updateCategorySettings).mockRejectedValueOnce(
      new SettingsConflictError(
        "Settings were modified by another administrator.",
        {
          category: "authentication",
          values: {
            ...mockAllSettings.authentication,
            passwordMinLength: 12,
          },
          updatedAt: "2026-09-15T09:15:00.000Z",
          updatedBy: {
            id: "admin-2",
            name: "Bob Admin",
            email: "bob@smartbin.io",
          },
        },
      ),
    );

    const saveButton = screen.getByRole("button", { name: /Save Changes/i });
    fireEvent.click(saveButton);

    // Conflict modal is displayed
    await waitFor(() => {
      expect(screen.getByText("Settings Conflict Detected")).toBeDefined();
    });

    // User dismisses the modal via "Review Later" button
    const reviewLaterButton = screen.getByRole("button", {
      name: /Review Later/i,
    });
    fireEvent.click(reviewLaterButton);

    // Modal is now hidden, and unresolved conflict banner appears in the UI
    await waitFor(() => {
      expect(screen.queryByText("Settings Conflict Detected")).toBeNull();
    });
    expect(
      screen.getByText(/Unresolved Conflict in Authentication & Security/i),
    ).toBeDefined();

    // User attempts to Save Changes again without resolving
    const callsBeforeSecondSave = vi.mocked(
      settingsService.updateCategorySettings,
    ).mock.calls.length;

    fireEvent.click(saveButton);

    // Verify: save was blocked, updateCategorySettings was NOT called, and Conflict modal re-appears
    expect(
      vi.mocked(settingsService.updateCategorySettings).mock.calls.length,
    ).toBe(callsBeforeSecondSave);

    await waitFor(() => {
      expect(screen.getByText("Settings Conflict Detected")).toBeDefined();
    });

    // Now resolve by accepting server values
    const acceptButton = screen.getByRole("button", {
      name: /Accept Server Values/i,
    });
    fireEvent.click(acceptButton);

    // Modal closes and conflict is resolved
    await waitFor(() => {
      expect(screen.queryByText("Settings Conflict Detected")).toBeNull();
    });
    expect(
      screen.queryByText(/Unresolved Conflict in Authentication & Security/i),
    ).toBeNull();

    // Input now has server's resolved value (12)
    expect((passwordInput as HTMLInputElement).value).toBe("12");
  });

  it("tracks and requires resolution for every conflicted category when remote sync has multiple category conflicts (Finding 1)", async () => {
    // Initial working copy has unsaved edits in both Authentication and Notifications
    const initialWorking: AllSettingsData = {
      ...mockAllSettings,
      authentication: {
        ...mockAllSettings.authentication,
        passwordMinLength: 14,
      },
      notifications: {
        ...mockAllSettings.notifications,
        senderDisplayName: "Local Sender",
      },
    };

    render(<SettingsPageContent initialWorking={initialWorking} />);

    await waitFor(() => {
      expect(screen.getByText("System Settings")).toBeDefined();
    });

    // Remote server update has conflicting changes in BOTH Authentication and Notifications
    const remoteAllSettings: AllSettingsData = {
      ...mockAllSettings,
      authentication: {
        ...mockAllSettings.authentication,
        passwordMinLength: 10,
      },
      notifications: {
        ...mockAllSettings.notifications,
        senderDisplayName: "Remote Sender",
      },
    };

    vi.mocked(settingsService.fetchAllSettings).mockResolvedValue(
      remoteAllSettings,
    );
    vi.mocked(settingsService.fetchCategorySettings).mockImplementation(
      async (category) => {
        if (category === "authentication") {
          return {
            category: "authentication",
            values: remoteAllSettings.authentication,
            updatedAt: "2026-09-15T09:00:00.000Z",
            updatedBy: {
              id: "admin-2",
              name: "Bob Admin",
              email: "bob@smartbin.io",
            },
          };
        }
        if (category === "notifications") {
          return {
            category: "notifications",
            values: remoteAllSettings.notifications,
            updatedAt: "2026-09-15T09:00:00.000Z",
            updatedBy: {
              id: "admin-2",
              name: "Bob Admin",
              email: "bob@smartbin.io",
            },
          };
        }
        return {
          category,
          values: remoteAllSettings[category],
          updatedAt: "2026-09-15T08:00:00.000Z",
          updatedBy: {
            id: "admin-1",
            name: "Jane Admin",
            email: "jane@smartbin.io",
          },
        };
      },
    );

    // Trigger remote sync event
    window.dispatchEvent(
      new CustomEvent(settingsService.SETTINGS_UPDATED_EVENT, {
        detail: {
          category: "authentication",
          data: remoteAllSettings.authentication,
        },
      }),
    );

    // 1. Conflict modal should first appear for activeCategory (Authentication)
    await waitFor(
      () => {
        expect(
          screen.getByRole("heading", { name: "Settings Conflict Detected" }),
        ).toBeDefined();
        expect(
          screen.getAllByText(/Authentication & Security/i).length,
        ).toBeGreaterThanOrEqual(2);
      },
      { timeout: 3000 },
    );

    expect(screen.getByText("14")).toBeDefined();
    expect(screen.getByText("10")).toBeDefined();

    // 2. Resolve Authentication by accepting server values
    const acceptAuthButton = screen.getByRole("button", {
      name: /Accept Server Values/i,
    });
    fireEvent.click(acceptAuthButton);

    // 3. Modal must NOT close completely; it must immediately advance to the second conflicted category (Notifications)!
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Settings Conflict Detected" }),
      ).toBeDefined();
      expect(
        screen.getAllByText(/Notifications/i).length,
      ).toBeGreaterThanOrEqual(2);
    });

    expect(screen.getByText("Local Sender")).toBeDefined();
    expect(screen.getByText("Remote Sender")).toBeDefined();

    // 4. User dismisses the modal for Notifications without resolving ("Review Later")
    const reviewLaterButton = screen.getByRole("button", {
      name: /Review Later/i,
    });
    fireEvent.click(reviewLaterButton);

    await waitFor(() => {
      expect(screen.queryByText("Settings Conflict Detected")).toBeNull();
    });

    // 5. Switch to Notifications tab
    const notifTab = screen.getByRole("tab", { name: /Notifications/i });
    fireEvent.click(notifTab);

    // 6. Unresolved conflict banner must be displayed on Notifications tab!
    await waitFor(() => {
      expect(
        screen.getByText(/Unresolved Conflict in Notifications/i),
      ).toBeDefined();
    });

    // 7. Attempting to save Notifications while conflict is unresolved MUST be blocked!
    const saveCallsBefore = vi.mocked(settingsService.updateCategorySettings)
      .mock.calls.length;

    const saveButton = screen.getByRole("button", { name: /Save Changes/i });
    fireEvent.click(saveButton);

    expect(
      vi.mocked(settingsService.updateCategorySettings).mock.calls.length,
    ).toBe(saveCallsBefore);

    // Modal re-appears for Notifications
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Settings Conflict Detected" }),
      ).toBeDefined();
      expect(
        screen.getAllByText(/Notifications/i).length,
      ).toBeGreaterThanOrEqual(2);
    });

    // 8. Now resolve Notifications by keeping local changes
    vi.mocked(settingsService.updateCategorySettings).mockResolvedValueOnce({
      category: "notifications",
      values: {
        ...remoteAllSettings.notifications,
        senderDisplayName: "Local Sender",
      },
      updatedAt: "2026-09-15T09:10:00.000Z",
      updatedBy: {
        id: "admin-1",
        name: "Jane Admin",
        email: "jane@smartbin.io",
      },
    });

    const keepLocalButton = screen.getByRole("button", {
      name: /Keep My Changes/i,
    });
    fireEvent.click(keepLocalButton);

    // Modal closes and conflict is resolved
    await waitFor(() => {
      expect(screen.queryByText("Settings Conflict Detected")).toBeNull();
      expect(
        screen.queryByText(/Unresolved Conflict in Notifications/i),
      ).toBeNull();
    });

    // 9. Now saving Notifications succeeds and passes preflight with server revision
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(settingsService.updateCategorySettings).toHaveBeenCalledWith(
        "notifications",
        { senderDisplayName: "Local Sender" },
        "2026-09-15T09:00:00.000Z",
      );
    });
  });

  it("prevents duplicate concurrent PATCH requests when Save Changes is double-clicked rapidly (synchronous lock guard)", async () => {
    render(<SettingsPageContent />);

    await waitFor(() => {
      expect(screen.getByText("System Settings")).toBeDefined();
    });

    const initialFetchCalls = vi.mocked(settingsService.fetchCategorySettings)
      .mock.calls.length;

    // Simulate in-flight preflight request on next fetchCategorySettings call
    let resolvePreflight: (val: unknown) => void = () => {};
    const preflightPromise = new Promise((resolve) => {
      resolvePreflight = resolve;
    });

    vi.mocked(settingsService.fetchCategorySettings).mockImplementation(
      () => preflightPromise as never,
    );

    vi.mocked(settingsService.updateCategorySettings).mockResolvedValueOnce({
      category: "authentication",
      values: {
        ...mockAllSettings.authentication,
        requireUppercase: false,
      },
      updatedAt: "2026-09-15T08:00:00.000Z",
      updatedBy: {
        id: "admin-1",
        name: "Jane Admin",
        email: "jane@smartbin.io",
      },
    });

    // Toggle requireUppercase switch to make form dirty
    const uppercaseSwitch = screen.getByRole("switch", {
      name: /Require Uppercase Letter/i,
    });
    fireEvent.click(uppercaseSwitch);

    const saveButton = screen.getByRole("button", { name: /Save Changes/i });

    // Double-click rapidly before preflight resolves
    fireEvent.click(saveButton);
    fireEvent.click(saveButton);

    // Only one preflight request should have been initiated
    expect(
      vi.mocked(settingsService.fetchCategorySettings).mock.calls.length,
    ).toBe(initialFetchCalls + 1);

    // Resolve the in-flight preflight request
    resolvePreflight(mockCategoryResponse);

    await waitFor(() => {
      expect(settingsService.updateCategorySettings).toHaveBeenCalledTimes(1);
    });

    // Verify only a single PATCH was dispatched
    expect(settingsService.updateCategorySettings).toHaveBeenCalledTimes(1);
  });

  it("aborts save and preserves local edits when preflight category revision lookup fails (Finding 1)", async () => {
    render(<SettingsPageContent />);

    await waitFor(() => {
      expect(screen.getByText("System Settings")).toBeDefined();
    });

    // Make local change: passwordMinLength 8 -> 14
    const passwordInput = screen.getByRole("spinbutton", {
      name: "Minimum Password Length",
    }) as HTMLInputElement;
    fireEvent.change(passwordInput, { target: { value: "14" } });
    fireEvent.blur(passwordInput);

    expect(passwordInput.value).toBe("14");

    // Preflight check fails with network/transient error
    vi.mocked(settingsService.fetchCategorySettings).mockRejectedValueOnce(
      new Error("Transient preflight network failure"),
    );

    const saveButton = screen.getByRole("button", { name: /Save Changes/i });
    fireEvent.click(saveButton);

    // Save must be aborted: updateCategorySettings MUST NOT be called without verified revision!
    await waitFor(() => {
      expect(
        screen.getByText(
          /Unable to verify the latest Authentication & Security settings from the server/i,
        ),
      ).toBeDefined();
    });

    expect(settingsService.updateCategorySettings).not.toHaveBeenCalled();

    // Local edits are kept intact
    expect(passwordInput.value).toBe("14");
    // Save button remains enabled so the admin can retry
    expect(saveButton.hasAttribute("disabled")).toBe(false);
  });

  it("aborts save and preserves local edits when preflight returns missing revision token (Finding 1)", async () => {
    render(<SettingsPageContent />);

    await waitFor(() => {
      expect(screen.getByText("System Settings")).toBeDefined();
    });

    const passwordInput = screen.getByRole("spinbutton", {
      name: "Minimum Password Length",
    }) as HTMLInputElement;
    fireEvent.change(passwordInput, { target: { value: "16" } });
    fireEvent.blur(passwordInput);

    // Preflight resolves but has no revision timestamp
    vi.mocked(settingsService.fetchCategorySettings).mockResolvedValueOnce({
      category: "authentication",
      values: mockAllSettings.authentication,
      updatedAt: "",
      updatedBy: null,
    });

    const saveButton = screen.getByRole("button", { name: /Save Changes/i });
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(
        screen.getByText(
          /Category revision token is unavailable for Authentication & Security/i,
        ),
      ).toBeDefined();
    });

    expect(settingsService.updateCategorySettings).not.toHaveBeenCalled();
    expect(passwordInput.value).toBe("16");
    expect(saveButton.hasAttribute("disabled")).toBe(false);
  });
});

describe("MaintenanceBanner Component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(settingsService.fetchAllSettings).mockResolvedValue(
      mockAllSettings,
    );
    vi.mocked(settingsService.fetchCategorySettings).mockResolvedValue(
      mockCategoryResponse,
    );
    vi.mocked(authService.getStoredUser).mockReturnValue({
      id: "admin-1",
      name: "Jane Admin",
      email: "jane@smartbin.io",
      role: "SUPER_ADMIN",
    });
    vi.mocked(authService.isSuperAdminRole).mockReturnValue(true);
  });

  afterEach(() => {
    cleanup();
  });

  it("renders persistent banner when isMaintenanceMode is true and allows Super Admin to deactivate", async () => {
    vi.mocked(settingsService.fetchPublicMaintenance).mockResolvedValue({
      isMaintenanceMode: true,
      maintenanceMessage: "Down for scheduled maintenance.",
      estimatedEndTime: null,
    });

    render(<MaintenanceBanner />);

    await waitFor(() => {
      expect(
        screen.getByText("⚠️ Maintenance Mode is currently ACTIVE."),
      ).toBeDefined();
    });

    const deactivateButton = screen.getByRole("button", {
      name: /Deactivate/i,
    });
    expect(deactivateButton).toBeDefined();

    fireEvent.click(deactivateButton);

    await waitFor(() => {
      expect(settingsService.updateCategorySettings).toHaveBeenCalledWith(
        "maintenance",
        { isMaintenanceMode: false },
        expect.any(String),
      );
    });
  });

  it("handles conflict (HTTP 409) when deactivating maintenance mode if state was updated remotely (Finding 2)", async () => {
    vi.mocked(settingsService.fetchPublicMaintenance).mockResolvedValue({
      isMaintenanceMode: true,
      maintenanceMessage: "Down for maintenance.",
      estimatedEndTime: null,
    });

    vi.mocked(settingsService.fetchCategorySettings).mockResolvedValue({
      category: "maintenance",
      values: {
        isMaintenanceMode: true,
        maintenanceMessage: "Down for maintenance.",
        estimatedEndTime: null,
      },
      updatedAt: "2026-09-15T08:00:00.000Z",
      updatedBy: {
        id: "admin-1",
        name: "Jane Admin",
        email: "jane@smartbin.io",
      },
    });

    render(<MaintenanceBanner />);

    await waitFor(() => {
      expect(
        screen.getByText("⚠️ Maintenance Mode is currently ACTIVE."),
      ).toBeDefined();
    });

    // Another admin updated maintenance to a newer activation at 09:00:00,
    // so the PATCH with 08:00:00 fails with 409 Conflict
    vi.mocked(settingsService.updateCategorySettings).mockRejectedValueOnce(
      new SettingsConflictError(
        "Settings were modified by another administrator.",
        {
          category: "maintenance",
          values: { isMaintenanceMode: true },
          updatedAt: "2026-09-15T09:00:00.000Z",
        },
      ),
    );

    const deactivateButton = screen.getByRole("button", {
      name: /Deactivate/i,
    });
    fireEvent.click(deactivateButton);

    // Verify updateCategorySettings was called with the revision token
    await waitFor(() => {
      expect(settingsService.updateCategorySettings).toHaveBeenCalledWith(
        "maintenance",
        { isMaintenanceMode: false },
        "2026-09-15T08:00:00.000Z",
      );
    });

    // Verify conflict notice is rendered and banner remains active
    await waitFor(() => {
      expect(
        screen.getByText(
          /Maintenance settings were modified by another administrator/i,
        ),
      ).toBeDefined();
    });
  });

  it("does not render when maintenance mode is inactive", async () => {
    vi.mocked(settingsService.fetchPublicMaintenance).mockResolvedValue({
      isMaintenanceMode: false,
      maintenanceMessage: "",
      estimatedEndTime: null,
    });

    const { container } = render(<MaintenanceBanner />);

    await waitFor(() => {
      expect(container.firstChild).toBeNull();
    });
  });

  it("aborts deactivation and displays error notice when category revision cannot be read (Finding 1)", async () => {
    vi.mocked(settingsService.fetchPublicMaintenance).mockResolvedValue({
      isMaintenanceMode: true,
      maintenanceMessage: "Down for maintenance.",
      estimatedEndTime: null,
    });

    // Background revision fetch on mount fails, so no token is cached
    vi.mocked(settingsService.fetchCategorySettings).mockRejectedValue(
      new Error("Network Error"),
    );

    render(<MaintenanceBanner />);

    await waitFor(() => {
      expect(
        screen.getByText("⚠️ Maintenance Mode is currently ACTIVE."),
      ).toBeDefined();
    });

    const deactivateButton = screen.getByRole("button", {
      name: /Deactivate/i,
    });
    fireEvent.click(deactivateButton);

    // Should display the error notice without proceeding to PATCH
    await waitFor(() => {
      expect(
        screen.getByText(
          "Unable to verify the current maintenance settings. Please try again.",
        ),
      ).toBeDefined();
    });

    // PATCH was aborted to protect against overwriting newer activations
    expect(settingsService.updateCategorySettings).not.toHaveBeenCalled();
    // Banner remains active
    expect(
      screen.getByText("⚠️ Maintenance Mode is currently ACTIVE."),
    ).toBeDefined();
  });

  it("fetches fresh revision token on demand when not cached and proceeds with deactivation (Finding 1)", async () => {
    vi.mocked(settingsService.fetchPublicMaintenance).mockResolvedValue({
      isMaintenanceMode: true,
      maintenanceMessage: "Down for maintenance.",
      estimatedEndTime: null,
    });

    // Initial background fetch fails
    vi.mocked(settingsService.fetchCategorySettings).mockRejectedValueOnce(
      new Error("Initial fetch failure"),
    );

    render(<MaintenanceBanner />);

    await waitFor(() => {
      expect(
        screen.getByText("⚠️ Maintenance Mode is currently ACTIVE."),
      ).toBeDefined();
    });

    // Deactivation fetch succeeds with fresh token
    vi.mocked(settingsService.fetchCategorySettings).mockResolvedValueOnce({
      category: "maintenance",
      values: {
        isMaintenanceMode: true,
        maintenanceMessage: "Down for maintenance.",
        estimatedEndTime: null,
      },
      updatedAt: "2026-09-17T10:00:00.000Z",
      updatedBy: {
        id: "admin-1",
        name: "Jane Admin",
        email: "jane@smartbin.io",
      },
    });

    vi.mocked(settingsService.updateCategorySettings).mockResolvedValueOnce({
      category: "maintenance",
      values: {
        isMaintenanceMode: false,
        maintenanceMessage: "Down for maintenance.",
        estimatedEndTime: null,
      },
      updatedAt: "2026-09-17T10:05:00.000Z",
    });

    const deactivateButton = screen.getByRole("button", {
      name: /Deactivate/i,
    });
    fireEvent.click(deactivateButton);

    await waitFor(() => {
      expect(settingsService.updateCategorySettings).toHaveBeenCalledWith(
        "maintenance",
        { isMaintenanceMode: false },
        "2026-09-17T10:00:00.000Z",
      );
    });
  });

  it("aborts deactivation and hides banner when on-demand check reveals remote deactivation (Finding 1)", async () => {
    vi.mocked(settingsService.fetchPublicMaintenance).mockResolvedValue({
      isMaintenanceMode: true,
      maintenanceMessage: "Down for maintenance.",
      estimatedEndTime: null,
    });

    // Initial background fetch fails
    vi.mocked(settingsService.fetchCategorySettings).mockRejectedValueOnce(
      new Error("Initial fetch failure"),
    );

    const { container } = render(<MaintenanceBanner />);

    await waitFor(() => {
      expect(
        screen.getByText("⚠️ Maintenance Mode is currently ACTIVE."),
      ).toBeDefined();
    });

    // Deactivation fetch shows another admin already turned off maintenance
    vi.mocked(settingsService.fetchCategorySettings).mockResolvedValueOnce({
      category: "maintenance",
      values: {
        isMaintenanceMode: false,
        maintenanceMessage: "Back online.",
        estimatedEndTime: null,
      },
      updatedAt: "2026-09-17T10:00:00.000Z",
      updatedBy: {
        id: "admin-2",
        name: "Other Admin",
        email: "other@smartbin.io",
      },
    });

    const deactivateButton = screen.getByRole("button", {
      name: /Deactivate/i,
    });
    fireEvent.click(deactivateButton);

    await waitFor(() => {
      expect(container.firstChild).toBeNull();
    });

    // No redundant PATCH was dispatched
    expect(settingsService.updateCategorySettings).not.toHaveBeenCalled();
  });

  it("renders Refresh button and Settings Logs buttons, opening the modal when clicked", async () => {
    render(<SettingsPageContent />);

    await waitFor(() => {
      expect(screen.getByText("System Settings")).toBeDefined();
    });

    // Check Refresh button
    const refreshButton = screen.getByRole("button", { name: /Refresh/i });
    expect(refreshButton).toBeDefined();

    // Check Settings Logs button in header
    const logsButton = screen.getByRole("button", { name: /Settings Logs/i });
    expect(logsButton).toBeDefined();

    // Click Settings Logs button and verify modal opens
    fireEvent.click(logsButton);

    await waitFor(() => {
      expect(screen.getByText("Settings Change Logs")).toBeDefined();
      expect(screen.getByText("Latest Category Revisions")).toBeDefined();
    });

    // Close modal via close button
    const closeButton = screen.getByRole("button", { name: "Close dialog" });
    fireEvent.click(closeButton);

    await waitFor(() => {
      expect(screen.queryByText("Settings Change Logs")).toBeNull();
    });

    // Click Refresh button and verify fetchAllSettings is called again
    const initialCalls = vi.mocked(settingsService.fetchAllSettings).mock.calls
      .length;
    fireEvent.click(refreshButton);

    await waitFor(() => {
      expect(
        vi.mocked(settingsService.fetchAllSettings).mock.calls.length,
      ).toBeGreaterThan(initialCalls);
    });
  });

  it("displays settings audit event trail for SUB_ADMIN even when server returns empty array", async () => {
    const activityLogService = await import("@/services/activity-log.service");
    vi.mocked(activityLogService.fetchActivityLogs).mockResolvedValueOnce({
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 1 },
    });

    vi.mocked(authService.getStoredUser).mockReturnValue({
      id: "sub-1",
      name: "Sam SubAdmin",
      email: "sam@smartbin.io",
      role: "SUB_ADMIN",
    });
    vi.mocked(authService.isSuperAdminRole).mockReturnValue(false);

    render(<SettingsPageContent />);

    await waitFor(() => {
      expect(screen.getByText("System Settings")).toBeDefined();
    });

    const logsButton = screen.getByRole("button", { name: /Settings Logs/i });
    fireEvent.click(logsButton);

    await waitFor(() => {
      expect(screen.getByText("Settings Change Logs")).toBeDefined();
      expect(screen.getByText("Latest Category Revisions")).toBeDefined();
      expect(
        screen.getByText(/Updated Authentication & Security settings/i),
      ).toBeDefined();
    });
  });

  it("allows clicking a category revision card to view that category's logs directly", async () => {
    const activityLogService = await import("@/services/activity-log.service");
    vi.mocked(activityLogService.fetchActivityLogs).mockResolvedValue({
      data: [
        {
          id: "log-1",
          action: "UPDATE",
          resource: "system",
          details: "Custom Authentication Update",
          userName: "Jane Admin",
          userEmail: "jane@smartbin.io",
          userRole: "SUPER_ADMIN",
          status: "SUCCESS",
          createdAt: "2026-09-15T09:00:00.000Z",
        },
        {
          id: "log-2",
          action: "UPDATE",
          resource: "system",
          details: "Custom Notification Alerts Update",
          userName: "Jane Admin",
          userEmail: "jane@smartbin.io",
          userRole: "SUPER_ADMIN",
          status: "SUCCESS",
          createdAt: "2026-09-15T10:00:00.000Z",
        },
      ],
      meta: { total: 2, page: 1, limit: 20, totalPages: 1 },
    });

    render(<SettingsPageContent />);

    await waitFor(() => {
      expect(screen.getByText("System Settings")).toBeDefined();
    });

    const logsButton = screen.getByRole("button", { name: /Settings Logs/i });
    fireEvent.click(logsButton);

    // Wait until modal opens and logs are rendered
    await waitFor(() => {
      expect(screen.getByText("Settings Change Logs")).toBeDefined();
      expect(screen.getByText("All Settings Logs")).toBeDefined();
    });

    // Click Notifications card to view only Notifications logs
    const notifButton = screen.getByRole("button", { name: /Notifications/i });
    fireEvent.click(notifButton);

    await waitFor(() => {
      expect(screen.getByText("Notifications Logs")).toBeDefined();
      expect(
        screen.getByText("Custom Notification Alerts Update"),
      ).toBeDefined();
      expect(screen.queryByText("Custom Authentication Update")).toBeNull();
    });

    // Click "View All Logs" to return to all logs
    const viewAllButton = screen.getByRole("button", {
      name: /View All Logs/i,
    });
    fireEvent.click(viewAllButton);

    await waitFor(() => {
      expect(screen.getByText("All Settings Logs")).toBeDefined();
      expect(screen.getByText("Custom Authentication Update")).toBeDefined();
      expect(
        screen.getByText("Custom Notification Alerts Update"),
      ).toBeDefined();
    });
  });

  it("clearly scopes audit modal to latest 50 records and provides link to full audit logs (Finding 3)", async () => {
    render(<SettingsPageContent />);

    await waitFor(() => {
      expect(screen.getByText("System Settings")).toBeDefined();
    });

    const logsButton = screen.getByRole("button", { name: /Settings Logs/i });
    fireEvent.click(logsButton);

    await waitFor(() => {
      expect(screen.getByText("Settings Change Logs")).toBeDefined();
      expect(
        screen.getByText(/showing latest 50 records, 5 records per page/i),
      ).toBeDefined();
      expect(screen.getByText("View Full Audit Logs")).toBeDefined();
    });
  });
});
