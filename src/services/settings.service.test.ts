// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  fetchAllSettings,
  fetchCategorySettings,
  updateCategorySettings,
  fetchPublicMaintenance,
  DEFAULT_SETTINGS,
  SettingsConflictError,
} from "./settings.service";
import * as api from "./api";

vi.mock("./api", () => ({
  authenticatedFetch: vi.fn(),
  getApiUrl: vi.fn((path: string) => `http://localhost:3000${path}`),
}));

describe("Settings Service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("fetchAllSettings", () => {
    it("fetches settings and merges with defaults", async () => {
      const mockBackendResponse = {
        success: true,
        statusCode: 200,
        message: "Settings retrieved",
        data: {
          authentication: {
            passwordMinLength: 10,
          },
          notifications: {
            senderDisplayName: "Custom Dispatcher",
          },
        },
        timestamp: "2026-09-15T00:00:00.000Z",
      };

      vi.mocked(api.authenticatedFetch).mockResolvedValueOnce({
        ok: true,
        json: async () => mockBackendResponse,
      } as Response);

      const result = await fetchAllSettings();

      expect(api.authenticatedFetch).toHaveBeenCalledWith("/settings");
      expect(result.authentication.passwordMinLength).toBe(10);
      expect(result.authentication.maxLoginAttempts).toBe(
        DEFAULT_SETTINGS.authentication.maxLoginAttempts,
      );
      expect(result.notifications.senderDisplayName).toBe("Custom Dispatcher");
    });

    it("throws an error when response is not ok", async () => {
      vi.mocked(api.authenticatedFetch).mockResolvedValueOnce({
        ok: false,
        json: async () => ({ message: "Unauthorized access" }),
      } as Response);

      await expect(fetchAllSettings()).rejects.toThrow("Unauthorized access");
    });
  });

  describe("fetchCategorySettings", () => {
    it("fetches single category data and metadata", async () => {
      const mockCategoryData = {
        success: true,
        statusCode: 200,
        message: "Category settings",
        data: {
          category: "api",
          values: { enablePublicApi: false, apiVersionHeaderRequired: true },
          updatedAt: "2026-09-15T10:00:00.000Z",
          updatedBy: { id: "u-1", name: "Admin", email: "admin@test.com" },
        },
        timestamp: "2026-09-15T10:00:00.000Z",
      };

      vi.mocked(api.authenticatedFetch).mockResolvedValueOnce({
        ok: true,
        json: async () => mockCategoryData,
      } as Response);

      const result = await fetchCategorySettings("api");

      expect(api.authenticatedFetch).toHaveBeenCalledWith("/settings/api");
      expect(result.category).toBe("api");
      expect(result.values).toEqual({
        enablePublicApi: false,
        apiVersionHeaderRequired: true,
      });
      expect(result.updatedBy?.name).toBe("Admin");
    });
  });

  describe("updateCategorySettings", () => {
    it("sends PATCH request with payload and emits event", async () => {
      const patch = { isMaintenanceMode: true };
      const mockResponse = {
        success: true,
        statusCode: 200,
        message: "Settings updated",
        data: {
          category: "maintenance",
          values: {
            ...DEFAULT_SETTINGS.maintenance,
            isMaintenanceMode: true,
          },
          updatedAt: "2026-09-15T12:00:00.000Z",
          updatedBy: { id: "u-1", name: "Admin", email: "admin@test.com" },
        },
        timestamp: "2026-09-15T12:00:00.000Z",
      };

      vi.mocked(api.authenticatedFetch).mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      } as Response);

      const dispatchSpy = vi.spyOn(window, "dispatchEvent");

      const result = await updateCategorySettings(
        "maintenance",
        patch,
        "2026-09-15T12:00:00.000Z",
      );

      expect(api.authenticatedFetch).toHaveBeenCalledWith(
        "/settings/maintenance",
        {
          method: "PATCH",
          headers: { "If-Match": '"2026-09-15T12:00:00.000Z"' },
          body: JSON.stringify(patch),
        },
      );
      expect(result.values.isMaintenanceMode).toBe(true);
      expect(dispatchSpy).toHaveBeenCalled();
    });

    it("rejects calls lacking expectedUpdatedAt for mutable settings categories", async () => {
      await expect(
        updateCategorySettings(
          "authentication",
          { passwordMinLength: 12 },
          "" as unknown as string,
        ),
      ).rejects.toThrow(
        "Missing required concurrency revision token (expectedUpdatedAt) for updating authentication settings.",
      );

      await expect(
        updateCategorySettings(
          "maintenance",
          { isMaintenanceMode: true },
          undefined as unknown as string,
        ),
      ).rejects.toThrow(
        "Missing required concurrency revision token (expectedUpdatedAt) for updating maintenance settings.",
      );
    });

    it("throws error with backend validation message on 400", async () => {
      vi.mocked(api.authenticatedFetch).mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: async () => ({
          statusCode: 400,
          message: ["passwordMinLength must not be less than 6"],
        }),
      } as unknown as Response);

      await expect(
        updateCategorySettings(
          "authentication",
          { passwordMinLength: 2 },
          "2026-09-15T12:00:00.000Z",
        ),
      ).rejects.toThrow("passwordMinLength must not be less than 6");
    });

    it("sends If-Match header when expectedUpdatedAt is provided", async () => {
      const patch = { passwordMinLength: 12 };
      const timestamp = "2026-09-15T12:00:00.000Z";

      vi.mocked(api.authenticatedFetch).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: {
            category: "authentication",
            values: {
              ...DEFAULT_SETTINGS.authentication,
              passwordMinLength: 12,
            },
            updatedAt: "2026-09-15T12:05:00.000Z",
          },
        }),
      } as unknown as Response);

      await updateCategorySettings("authentication", patch, timestamp);

      expect(api.authenticatedFetch).toHaveBeenCalledWith(
        "/settings/authentication",
        {
          method: "PATCH",
          headers: { "If-Match": `"${timestamp}"` },
          body: JSON.stringify(patch),
        },
      );
    });

    it("throws SettingsConflictError on 409 with currentState for client rebase", async () => {
      const patch = { passwordMinLength: 14 };
      const conflictPayload = {
        statusCode: 409,
        message: "Settings were modified by another administrator.",
        currentState: {
          category: "authentication",
          values: { ...DEFAULT_SETTINGS.authentication, passwordMinLength: 10 },
          updatedAt: "2026-09-15T12:02:00.000Z",
          updatedBy: { id: "u-2", name: "Admin 2", email: "a2@test.com" },
        },
      };

      vi.mocked(api.authenticatedFetch).mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: async () => conflictPayload,
      } as unknown as Response);

      try {
        await updateCategorySettings(
          "authentication",
          patch,
          "2026-09-15T12:00:00.000Z",
        );
        expect.fail("Expected SettingsConflictError to be thrown");
      } catch (error: unknown) {
        expect(error).toBeInstanceOf(SettingsConflictError);
        const conflictErr = error as SettingsConflictError;
        expect(conflictErr.name).toBe("SettingsConflictError");
        expect(conflictErr.statusCode).toBe(409);
        expect(conflictErr.currentState?.values?.passwordMinLength).toBe(10);
        expect(conflictErr.currentState?.updatedBy?.name).toBe("Admin 2");
      }
    });
  });

  describe("fetchPublicMaintenance", () => {
    it("fetches public maintenance without credentials", async () => {
      global.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: {
            isMaintenanceMode: true,
            maintenanceMessage: "Down for maintenance",
            estimatedEndTime: "2026-09-15T18:00:00.000Z",
          },
        }),
      });

      const res = await fetchPublicMaintenance();
      expect(res.isMaintenanceMode).toBe(true);
      expect(res.maintenanceMessage).toBe("Down for maintenance");
    });

    it("throws an error on non-OK response to fail closed", async () => {
      global.fetch = vi.fn().mockResolvedValueOnce({
        ok: false,
        status: 503,
      });

      await expect(fetchPublicMaintenance()).rejects.toThrow(
        /Failed to fetch maintenance status: HTTP 503/,
      );
    });

    it("throws an error when payload cannot be parsed as JSON", async () => {
      global.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => {
          throw new Error("Syntax error");
        },
      });

      await expect(fetchPublicMaintenance()).rejects.toThrow(
        /Invalid maintenance response: unable to parse JSON/,
      );
    });
  });
});
