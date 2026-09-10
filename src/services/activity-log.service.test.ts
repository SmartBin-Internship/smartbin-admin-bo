// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import * as apiModule from "./api";
import {
  buildQueryParams,
  fetchActivityLogs,
  fetchActivityLogStats,
  fetchActivityLogById,
  exportActivityLogsFile,
  ActivityLogRecord,
} from "./activity-log.service";

describe("activity-log.service", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("buildQueryParams", () => {
    it("should build empty string if object has no valid fields", () => {
      expect(buildQueryParams({})).toBe("");
      expect(
        buildQueryParams({ search: "", district: undefined, page: null }),
      ).toBe("");
    });

    it("should correctly serialize query parameters", () => {
      const query = buildQueryParams({
        page: 2,
        limit: 50,
        search: "bin-001",
        resource: "bins",
        status: "SUCCESS",
      });
      expect(query).toBe(
        "?page=2&limit=50&search=bin-001&resource=bins&status=SUCCESS",
      );
    });
  });

  describe("fetchActivityLogs", () => {
    it("should call GET /activity-logs with query params and return paginated data", async () => {
      const mockResult = {
        data: [
          {
            id: "123e4567-e89b-12d3-a456-426614174000",
            action: "CREATE",
            resource: "bins",
            status: "SUCCESS",
            userName: "Super Admin",
            createdAt: "2026-09-09T08:00:00.000Z",
          },
        ],
        meta: {
          total: 1,
          page: 1,
          limit: 20,
          totalPages: 1,
        },
      };

      const fetchSpy = vi
        .spyOn(apiModule, "authenticatedFetch")
        .mockResolvedValue({
          ok: true,
          json: async () => mockResult,
        } as Response);

      const result = await fetchActivityLogs({ page: 1, resource: "bins" });
      expect(fetchSpy).toHaveBeenCalledWith(
        "/activity-logs?page=1&resource=bins",
      );
      expect(result.data).toHaveLength(1);
      expect(result.meta.total).toBe(1);
    });

    it("should unwrap nested data from NestJS ResponseInterceptor ({ success, data: { data: [...], meta: ... } })", async () => {
      const wrappedResponse = {
        success: true,
        statusCode: 200,
        message: "Success",
        data: {
          data: [
            {
              id: "nested-uuid-1",
              action: "UPDATE",
              resource: "gateways",
              status: "SUCCESS",
              createdAt: "2026-09-09T09:00:00.000Z",
            },
          ],
          meta: {
            total: 5,
            page: 1,
            limit: 20,
            totalPages: 1,
          },
        },
      };

      vi.spyOn(apiModule, "authenticatedFetch").mockResolvedValue({
        ok: true,
        json: async () => wrappedResponse,
      } as Response);

      const result = await fetchActivityLogs({ page: 1 });
      expect(Array.isArray(result.data)).toBe(true);
      expect(result.data).toHaveLength(1);
      expect(result.data[0].id).toBe("nested-uuid-1");
      expect(result.meta.total).toBe(5);
    });

    it("should throw an error with message if backend returns non-ok status", async () => {
      vi.spyOn(apiModule, "authenticatedFetch").mockResolvedValue({
        ok: false,
        json: async () => ({ message: "Access denied" }),
      } as Response);

      await expect(fetchActivityLogs()).rejects.toThrow("Access denied");
    });
  });

  describe("fetchActivityLogStats", () => {
    it("should fetch statistics and normalize fields", async () => {
      const mockStats = {
        totalLogs: 150,
        successfulLogs: 140,
        failedLogs: 10,
        logsToday: 25,
        byResource: { bins: 100, gateways: 45, system: 5 },
        byAction: {
          CREATE: 80,
          UPDATE: 55,
          DELETE: 5,
          UNASSIGN: 2,
          ASSIGN: 3,
          STATUS_CHANGE: 4,
        },
        systemUpdates: 5,
        userStatusChanges: 4,
      };

      vi.spyOn(apiModule, "authenticatedFetch").mockResolvedValue({
        ok: true,
        json: async () => mockStats,
      } as Response);

      const stats = await fetchActivityLogStats();
      expect(stats.totalLogs).toBe(150);
      expect(stats.successfulLogs).toBe(140);
      expect(stats.failedLogs).toBe(10);
      expect(stats.logsToday).toBe(25);
      expect(stats.byResource.bins).toBe(100);
      // High-impact actions: 5 (DELETE) + 2 (UNASSIGN) + 3 (ASSIGN) + 5 (systemUpdates) + 4 (userStatusChanges) = 19
      expect(stats.highImpactActionsCount).toBe(19);
    });
  });

  describe("fetchActivityLogById", () => {
    it("should fetch log detail by UUID", async () => {
      const mockEntry: ActivityLogRecord = {
        id: "log-uuid-1",
        action: "STATUS_CHANGE",
        resource: "alerts",
        status: "SUCCESS",
        userName: "Sub Admin",
        details: "Acknowledged alert ALT-101",
        createdAt: "2026-09-09T08:30:00.000Z",
      };

      vi.spyOn(apiModule, "authenticatedFetch").mockResolvedValue({
        ok: true,
        json: async () => mockEntry,
      } as Response);

      const log = await fetchActivityLogById("log-uuid-1");
      expect(log.id).toBe("log-uuid-1");
      expect(log.action).toBe("STATUS_CHANGE");
    });
  });

  describe("exportActivityLogsFile", () => {
    it("should trigger export and create download link", async () => {
      const mockBlob = new Blob(["test-csv-content"], { type: "text/csv" });
      const mockHeaders = new Headers();
      mockHeaders.set(
        "Content-Disposition",
        'attachment; filename="activity-logs-export-2026.csv"',
      );
      mockHeaders.set("X-Total-Count", "45");

      vi.spyOn(apiModule, "authenticatedFetch").mockResolvedValue({
        ok: true,
        headers: mockHeaders,
        blob: async () => mockBlob,
      } as unknown as Response);

      // Mock DOM methods
      const createObjectURLMock = vi
        .fn()
        .mockReturnValue("blob:http://localhost/123");
      const revokeObjectURLMock = vi.fn();
      window.URL.createObjectURL = createObjectURLMock;
      window.URL.revokeObjectURL = revokeObjectURLMock;

      const clickMock = vi.fn();
      const _appendChildSpy = vi
        .spyOn(document.body, "appendChild")
        .mockImplementation((node) => node);
      const _removeChildSpy = vi
        .spyOn(document.body, "removeChild")
        .mockImplementation((node) => node);
      vi.spyOn(document, "createElement").mockReturnValue({
        set href(val: string) {},
        set download(val: string) {},
        click: clickMock,
      } as unknown as HTMLElement);

      const result = await exportActivityLogsFile({
        format: "csv",
        search: "test",
      });
      expect(result.filename).toBe("activity-logs-export-2026.csv");
      expect(result.totalCount).toBe(45);
      expect(clickMock).toHaveBeenCalled();
    });
  });
});
