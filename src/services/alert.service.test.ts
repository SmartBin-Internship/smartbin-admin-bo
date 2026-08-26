import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import * as apiModule from "./api";
import {
  calculateAlertStats,
  normalizeAlertItem,
  normalizeSeverity,
  mapSeverityToBackend,
  applyClientFilter,
  fetchAllAlertsApi,
  fetchAlertsApi,
  fetchAlertStatsApi,
  fetchAlertByIdApi,
  setFixtureMode,
  resetInMemoryAlerts,
  AlertItem,
} from "./alert.service";

describe("alert.service", () => {
  beforeEach(() => {
    setFixtureMode(null);
    resetInMemoryAlerts();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    setFixtureMode(null);
    vi.restoreAllMocks();
  });

  describe("calculateAlertStats", () => {
    it("should return all 0s when alerts list is empty []", () => {
      const stats = calculateAlertStats([]);
      expect(stats.activeCritical).toBe(0);
      expect(stats.activeWarnings).toBe(0);
      expect(stats.infoMessages).toBe(0);
      expect(stats.acknowledgedCount).toBe(0);
      expect(stats.resolvedCount).toBe(0);
      expect(stats.totalActive).toBe(0);
      expect(stats.avgResolutionHours).toBe(0);
    });

    it("should calculate active counts and dynamic avgResolutionHours accurately", () => {
      const now = Date.now();
      const mockAlerts: AlertItem[] = [
        {
          id: "alert-1",
          severity: "CRITICAL",
          sourceType: "SMARTBIN",
          source: "Bin 1",
          subSource: "DEV-1",
          title: "Critical Overflow",
          description: "Bin is full",
          timestamp: "1 hour ago",
          createdAt: new Date(now - 3600 * 1000).toISOString(),
          status: "NEW",
        },
        {
          id: "alert-2",
          severity: "WARNING",
          sourceType: "SMARTBIN",
          source: "Bin 2",
          subSource: "DEV-2",
          title: "Low Battery",
          description: "Battery at 15%",
          timestamp: "2 hours ago",
          createdAt: new Date(now - 7200 * 1000).toISOString(),
          status: "ACK",
        },
        {
          id: "alert-3",
          severity: "INFO",
          sourceType: "GATEWAY",
          source: "Gateway 1",
          subSource: "GW-1",
          title: "Gateway Online",
          description: "Gateway connected",
          timestamp: "3 hours ago",
          createdAt: new Date(now - 10800 * 1000).toISOString(),
          status: "NEW",
        },
        // Resolved INFO alert - should NOT be included in active infoMessages count
        {
          id: "alert-4",
          severity: "INFO",
          sourceType: "GATEWAY",
          source: "Gateway 1",
          subSource: "GW-1",
          title: "Firmware Updated",
          description: "Update finished",
          timestamp: "5 hours ago",
          createdAt: new Date(now - 18000 * 1000).toISOString(),
          status: "RESOLVED",
          resolvedAt: new Date(now - 14400 * 1000).toISOString(), // duration = 1.0 hr (3600s)
        },
        // Resolved CRITICAL alert
        {
          id: "alert-5",
          severity: "CRITICAL",
          sourceType: "SMARTBIN",
          source: "Bin 3",
          subSource: "DEV-3",
          title: "Sensor Tamper",
          description: "Resolved issue",
          timestamp: "10 hours ago",
          createdAt: new Date(now - 36000 * 1000).toISOString(),
          status: "RESOLVED",
          resolvedAt: new Date(now - 28800 * 1000).toISOString(), // duration = 2.0 hr (7200s)
        },
      ];

      const stats = calculateAlertStats(mockAlerts);

      expect(stats.activeCritical).toBe(1);
      expect(stats.activeWarnings).toBe(1);
      // infoMessages should only count active/unresolved INFO alerts (alert-3), excluding alert-4
      expect(stats.infoMessages).toBe(1);
      expect(stats.acknowledgedCount).toBe(1);
      expect(stats.resolvedCount).toBe(2);
      expect(stats.totalActive).toBe(3);
      // Avg resolution: (1.0h + 2.0h) / 2 = 1.5h
      expect(stats.avgResolutionHours).toBe(1.5);
    });

    it("should return avgResolutionHours of 0 when there are no resolved alerts", () => {
      const mockAlerts: AlertItem[] = [
        {
          id: "alert-1",
          severity: "CRITICAL",
          sourceType: "SMARTBIN",
          source: "Bin 1",
          subSource: "DEV-1",
          title: "Critical Anomaly",
          description: "Active",
          timestamp: "Just now",
          createdAt: new Date().toISOString(),
          status: "NEW",
        },
      ];

      const stats = calculateAlertStats(mockAlerts);
      expect(stats.avgResolutionHours).toBe(0);
      expect(stats.resolvedCount).toBe(0);
      expect(stats.totalActive).toBe(1);
    });
  });

  describe("API requests and empty/error handling", () => {
    it("fetchAllAlertsApi should return [] on successful 200 empty array response", async () => {
      setFixtureMode(false);
      vi.spyOn(apiModule, "authenticatedFetch").mockResolvedValueOnce(
        new Response(JSON.stringify([]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

      const result = await fetchAllAlertsApi();
      expect(result).toEqual([]);
    });

    it("fetchAllAlertsApi should return [] on successful 200 { data: [] } response", async () => {
      setFixtureMode(false);
      vi.spyOn(apiModule, "authenticatedFetch").mockResolvedValueOnce(
        new Response(JSON.stringify({ data: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

      const result = await fetchAllAlertsApi();
      expect(result).toEqual([]);
    });

    it("fetchAllAlertsApi should throw when the API response is non-2xx", async () => {
      setFixtureMode(false);
      vi.spyOn(apiModule, "authenticatedFetch").mockResolvedValueOnce(
        new Response("Internal Server Error", {
          status: 500,
        }),
      );

      await expect(fetchAllAlertsApi()).rejects.toThrow();
    });

    it("fetchAllAlertsApi should throw when authenticatedFetch suffers a network failure", async () => {
      setFixtureMode(false);
      vi.spyOn(apiModule, "authenticatedFetch").mockRejectedValueOnce(
        new Error("Network Error"),
      );

      await expect(fetchAllAlertsApi()).rejects.toThrow("Network Error");
    });

    it("fetchAlertsApi should return [] on successful 200 empty response", async () => {
      setFixtureMode(false);
      vi.spyOn(apiModule, "authenticatedFetch").mockResolvedValueOnce(
        new Response(JSON.stringify({ data: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

      const result = await fetchAlertsApi({ severity: "CRITICAL" });
      expect(result).toEqual([]);
    });

    it("fetchAlertsApi should throw on non-2xx response", async () => {
      setFixtureMode(false);
      vi.spyOn(apiModule, "authenticatedFetch").mockResolvedValueOnce(
        new Response("Not Found", {
          status: 404,
        }),
      );

      await expect(fetchAlertsApi()).rejects.toThrow();
    });

    it("fetchAlertStatsApi should throw on non-2xx response", async () => {
      setFixtureMode(false);
      vi.spyOn(apiModule, "authenticatedFetch").mockResolvedValueOnce(
        new Response("Service Unavailable", {
          status: 503,
        }),
      );

      await expect(fetchAlertStatsApi()).rejects.toThrow();
    });

    it("fetchAlertByIdApi should throw on non-2xx response", async () => {
      setFixtureMode(false);
      vi.spyOn(apiModule, "authenticatedFetch").mockResolvedValueOnce(
        new Response("Alert not found", {
          status: 404,
        }),
      );

      await expect(fetchAlertByIdApi("missing-id")).rejects.toThrow();
    });
  });

  describe("Alert lifecycle mutations error handling and local storage integrity", () => {
    beforeEach(async () => {
      const {
        clearLocalAcknowledged,
        clearLocalMaintenance,
        clearAlertDrafts,
      } = await import("./alert.service");
      clearLocalAcknowledged();
      clearLocalMaintenance();
      clearAlertDrafts();
    });

    it("acknowledgeAlertApi should throw and NOT update local storage on 403 Forbidden", async () => {
      setFixtureMode(false);
      const { acknowledgeAlertApi, getLocalAcknowledgedMap } =
        await import("./alert.service");

      vi.spyOn(apiModule, "authenticatedFetch").mockResolvedValueOnce(
        new Response(
          JSON.stringify({ statusCode: 403, message: "Forbidden resource" }),
          {
            status: 403,
            headers: { "Content-Type": "application/json" },
          },
        ),
      );

      await expect(
        acknowledgeAlertApi("alert-403-test", "Operator A"),
      ).rejects.toThrow("Forbidden resource");

      const map = getLocalAcknowledgedMap();
      expect(map["alert-403-test"]).toBeUndefined();
    });

    it("acknowledgeAlertApi should throw and NOT update local storage on 422 validation array error", async () => {
      setFixtureMode(false);
      const { acknowledgeAlertApi, getLocalAcknowledgedMap } =
        await import("./alert.service");

      vi.spyOn(apiModule, "authenticatedFetch").mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            statusCode: 422,
            message: ["id must be a UUID", "reason is required"],
          }),
          {
            status: 422,
            headers: { "Content-Type": "application/json" },
          },
        ),
      );

      await expect(
        acknowledgeAlertApi("invalid-id", "Operator B"),
      ).rejects.toThrow("id must be a UUID, reason is required");

      const map = getLocalAcknowledgedMap();
      expect(map["invalid-id"]).toBeUndefined();
    });

    it("acknowledgeAlertApi should throw and NOT update local storage on 500 error", async () => {
      setFixtureMode(false);
      const { acknowledgeAlertApi, getLocalAcknowledgedMap } =
        await import("./alert.service");

      vi.spyOn(apiModule, "authenticatedFetch").mockResolvedValueOnce(
        new Response("Internal Server Error", { status: 500 }),
      );

      await expect(
        acknowledgeAlertApi("alert-500-test", "Operator C"),
      ).rejects.toThrow();

      const map = getLocalAcknowledgedMap();
      expect(map["alert-500-test"]).toBeUndefined();
    });

    it("acknowledgeAlertApi should throw and NOT update local storage on network rejection", async () => {
      setFixtureMode(false);
      const { acknowledgeAlertApi, getLocalAcknowledgedMap } =
        await import("./alert.service");

      vi.spyOn(apiModule, "authenticatedFetch").mockRejectedValueOnce(
        new Error("Connection reset by peer"),
      );

      await expect(
        acknowledgeAlertApi("alert-net-test", "Operator D"),
      ).rejects.toThrow("Connection reset by peer");

      const map = getLocalAcknowledgedMap();
      expect(map["alert-net-test"]).toBeUndefined();
    });

    it("acknowledgeAlertApi should update local storage on 200 OK success", async () => {
      setFixtureMode(false);
      const { acknowledgeAlertApi, getLocalAcknowledgedMap } =
        await import("./alert.service");

      vi.spyOn(apiModule, "authenticatedFetch").mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: { id: "alert-ok-1", status: "ACK", title: "Valid Alert" },
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        ),
      );

      const result = await acknowledgeAlertApi("alert-ok-1", "Supervisor");
      expect(result.id).toBe("alert-ok-1");

      const map = getLocalAcknowledgedMap();
      expect(map["alert-ok-1"]).toBeDefined();
      expect(map["alert-ok-1"].by).toBe("Supervisor");
    });

    it("acknowledgeAlertApi should throw and NOT update local storage on 404 endpoint not found", async () => {
      setFixtureMode(false);
      const { acknowledgeAlertApi, getLocalAcknowledgedMap } =
        await import("./alert.service");

      vi.spyOn(apiModule, "authenticatedFetch").mockResolvedValueOnce(
        new Response(
          "Cannot POST /alerts/b025171f-f3da-43ea-a0ff-9fff1eacc8c2/ack",
          {
            status: 404,
          },
        ),
      );

      await expect(
        acknowledgeAlertApi(
          "b025171f-f3da-43ea-a0ff-9fff1eacc8c2",
          "Admin User",
        ),
      ).rejects.toThrow();

      const map = getLocalAcknowledgedMap();
      expect(map["b025171f-f3da-43ea-a0ff-9fff1eacc8c2"]).toBeUndefined();
    });

    it("acknowledgeAlertsBatchApi should throw and NOT update local storage on 404 endpoint not found", async () => {
      setFixtureMode(false);
      const { acknowledgeAlertsBatchApi, getLocalAcknowledgedMap } =
        await import("./alert.service");

      vi.spyOn(apiModule, "authenticatedFetch").mockResolvedValueOnce(
        new Response("Cannot POST /alerts/batch-ack", {
          status: 404,
        }),
      );

      await expect(
        acknowledgeAlertsBatchApi(["batch-404-1", "batch-404-2"], "Admin User"),
      ).rejects.toThrow();

      const map = getLocalAcknowledgedMap();
      expect(map["batch-404-1"]).toBeUndefined();
      expect(map["batch-404-2"]).toBeUndefined();
    });

    it("acknowledgeAlertsBatchApi should throw and NOT update local storage on backend failure", async () => {
      setFixtureMode(false);
      const { acknowledgeAlertsBatchApi, getLocalAcknowledgedMap } =
        await import("./alert.service");

      vi.spyOn(apiModule, "authenticatedFetch").mockResolvedValueOnce(
        new Response(
          JSON.stringify({ message: "Database connection failed" }),
          {
            status: 500,
            headers: { "Content-Type": "application/json" },
          },
        ),
      );

      await expect(
        acknowledgeAlertsBatchApi(["batch-1", "batch-2"], "Admin User"),
      ).rejects.toThrow("Database connection failed");

      const map = getLocalAcknowledgedMap();
      expect(map["batch-1"]).toBeUndefined();
      expect(map["batch-2"]).toBeUndefined();
    });

    it("acknowledgeAlertsBatchApi should update local storage on 200 OK success", async () => {
      setFixtureMode(false);
      const { acknowledgeAlertsBatchApi, getLocalAcknowledgedMap } =
        await import("./alert.service");

      vi.spyOn(apiModule, "authenticatedFetch").mockResolvedValueOnce(
        new Response(JSON.stringify({ count: 2 }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

      const res = await acknowledgeAlertsBatchApi(
        ["batch-1", "batch-2"],
        "Admin User",
      );
      expect(res.count).toBe(2);

      const map = getLocalAcknowledgedMap();
      expect(map["batch-1"]).toBeDefined();
      expect(map["batch-2"]).toBeDefined();
    });

    it("acknowledgeAlertsBatchApi in fixture mode should NOT reverse resolved alerts back to ACK", async () => {
      setFixtureMode(true);
      const {
        acknowledgeAlertsBatchApi,
        resolveAlertApi,
        fetchAllAlertsApi,
        getLocalAcknowledgedMap,
        resetInMemoryAlerts,
      } = await import("./alert.service");

      resetInMemoryAlerts();
      const all = await fetchAllAlertsApi();
      const resolvedTarget = all[0];
      const newTarget = all[1];

      // Resolve the first alert
      await resolveAlertApi(resolvedTarget.id, "Fixed");

      // Now batch acknowledge both the resolved alert and the new alert
      const res = await acknowledgeAlertsBatchApi(
        [resolvedTarget.id, newTarget.id],
        "Admin User",
      );

      expect(res.count).toBe(1);

      const refreshed = await fetchAllAlertsApi();
      const resolvedItem = refreshed.find((a) => a.id === resolvedTarget.id);
      const newItem = refreshed.find((a) => a.id === newTarget.id);

      expect(resolvedItem?.status).toBe("RESOLVED");
      expect(newItem?.status).toBe("ACK");

      const ackMap = getLocalAcknowledgedMap();
      expect(ackMap[resolvedTarget.id]).toBeUndefined();
      expect(ackMap[newTarget.id]).toBeDefined();
    });

    it("acknowledgeAlertApi should NOT reverse a resolved alert back to ACK", async () => {
      setFixtureMode(true);
      const {
        acknowledgeAlertApi,
        resolveAlertApi,
        fetchAllAlertsApi,
        resetInMemoryAlerts,
      } = await import("./alert.service");

      resetInMemoryAlerts();
      const all = await fetchAllAlertsApi();
      const target = all[0];

      await resolveAlertApi(target.id, "Fixed");
      const resolvedAlert = (await fetchAllAlertsApi()).find(
        (a) => a.id === target.id,
      );
      expect(resolvedAlert?.status).toBe("RESOLVED");

      const ackResult = await acknowledgeAlertApi(
        target.id,
        "Admin User",
        resolvedAlert,
      );
      expect(ackResult.status).toBe("RESOLVED");
    });

    it("resolveAlertApi should throw on non-2xx response", async () => {
      setFixtureMode(false);
      const { resolveAlertApi } = await import("./alert.service");

      vi.spyOn(apiModule, "authenticatedFetch").mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            message: "Cannot resolve an unassigned critical alert",
          }),
          {
            status: 400,
            headers: { "Content-Type": "application/json" },
          },
        ),
      );

      await expect(
        resolveAlertApi("alert-resolve-fail", "Resolved note"),
      ).rejects.toThrow("Cannot resolve an unassigned critical alert");
    });

    it("resolveAlertApi should clear local ACK state on successful resolution", async () => {
      setFixtureMode(false);
      const { resolveAlertApi, setLocalAcknowledged, getLocalAcknowledgedMap } =
        await import("./alert.service");

      setLocalAcknowledged("alert-to-resolve", "Operator");
      expect(getLocalAcknowledgedMap()["alert-to-resolve"]).toBeDefined();

      vi.spyOn(apiModule, "authenticatedFetch").mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              id: "alert-to-resolve",
              status: "RESOLVED",
              isResolved: true,
            },
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        ),
      );

      const result = await resolveAlertApi("alert-to-resolve", "All fixed");
      expect(result.status).toBe("RESOLVED");

      const map = getLocalAcknowledgedMap();
      expect(map["alert-to-resolve"]).toBeUndefined();
    });

    it("assignTechnicianApi should throw on non-2xx response", async () => {
      setFixtureMode(false);
      const { assignTechnicianApi } = await import("./alert.service");

      vi.spyOn(apiModule, "authenticatedFetch").mockResolvedValueOnce(
        new Response(
          JSON.stringify({ message: "Technician is currently offline" }),
          {
            status: 400,
            headers: { "Content-Type": "application/json" },
          },
        ),
      );

      await expect(
        assignTechnicianApi("alert-123", "tech-offline"),
      ).rejects.toThrow("Technician is currently offline");
    });

    it("createAlertApi should throw and propagate backend error messages", async () => {
      setFixtureMode(false);
      const { createAlertApi } = await import("./alert.service");

      vi.spyOn(apiModule, "authenticatedFetch").mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            statusCode: 400,
            message: "binId must be a valid UUID",
          }),
          {
            status: 400,
            headers: { "Content-Type": "application/json" },
          },
        ),
      );

      await expect(
        createAlertApi({
          binId: "invalid-bin-id",
          severity: "CRITICAL",
          type: "DAMAGE_REPORTED",
        }),
      ).rejects.toThrow("binId must be a valid UUID");
    });

    it("deleteAlertApi should throw on non-2xx response", async () => {
      setFixtureMode(false);
      const { deleteAlertApi } = await import("./alert.service");

      vi.spyOn(apiModule, "authenticatedFetch").mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            message: "Alert cannot be deleted while in active dispatch",
          }),
          {
            status: 409,
            headers: { "Content-Type": "application/json" },
          },
        ),
      );

      await expect(deleteAlertApi("alert-delete-fail")).rejects.toThrow(
        "Alert cannot be deleted while in active dispatch",
      );
    });
  });

  describe("Offline drafts management", () => {
    beforeEach(async () => {
      const { clearAlertDrafts } = await import("./alert.service");
      clearAlertDrafts();
    });

    it("should save, retrieve, delete and clear offline alert drafts explicitly", async () => {
      const {
        saveAlertDraft,
        getAlertDrafts,
        deleteAlertDraft,
        clearAlertDrafts,
      } = await import("./alert.service");

      const draft1 = saveAlertDraft({
        severity: "CRITICAL",
        title: "Draft Alert 1",
        description: "Draft payload description",
      });

      expect(draft1.isDraft).toBe(true);
      expect(draft1.draftId).toBeDefined();

      const draft2 = saveAlertDraft({
        severity: "WARNING",
        title: "Draft Alert 2",
      });

      const allDrafts = getAlertDrafts();
      expect(allDrafts).toHaveLength(2);
      expect(allDrafts.some((d) => d.draftId === draft1.draftId)).toBe(true);
      expect(allDrafts.some((d) => d.draftId === draft2.draftId)).toBe(true);

      deleteAlertDraft(draft1.draftId);
      const remainingDrafts = getAlertDrafts();
      expect(remainingDrafts).toHaveLength(1);
      expect(remainingDrafts[0].draftId).toBe(draft2.draftId);

      clearAlertDrafts();
      expect(getAlertDrafts()).toHaveLength(0);
    });
  });

  describe("Fixture / Test mode gating", () => {
    it("should return mock alerts without calling network when fixture mode is explicitly enabled", async () => {
      setFixtureMode(true);
      const fetchSpy = vi.spyOn(apiModule, "authenticatedFetch");

      const result = await fetchAllAlertsApi();
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(result.length).toBeGreaterThan(0);
      expect(result[0].id).toBeDefined();
    });

    it("should return mock stats when fixture mode is explicitly enabled", async () => {
      setFixtureMode(true);
      const fetchSpy = vi.spyOn(apiModule, "authenticatedFetch");

      const stats = await fetchAlertStatsApi();
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(stats.totalActive).toBeGreaterThan(0);
    });
  });

  describe("normalizeAlertItem", () => {
    it("should correctly map resolvedAt from snake_case or camelCase properties", () => {
      const resolvedTimestamp = new Date().toISOString();
      const rawWithSnakeCase = {
        id: "alert-99",
        status: "RESOLVED",
        resolved_at: resolvedTimestamp,
      };

      const normalized = normalizeAlertItem(rawWithSnakeCase);
      expect(normalized.status).toBe("RESOLVED");
      expect(normalized.resolvedAt).toBe(resolvedTimestamp);
    });

    it("should map snake_case resolution_notes, acknowledged_by, and isResolved properly", () => {
      const resolvedTimestamp = new Date().toISOString();
      const raw = {
        id: "alert-100",
        isResolved: true,
        resolved_at: resolvedTimestamp,
        resolution_notes: "Sensor replaced and tested",
        acknowledged_by: "Technician Marcus",
        acknowledged_at: resolvedTimestamp,
      };

      const normalized = normalizeAlertItem(raw);
      expect(normalized.status).toBe("RESOLVED");
      expect(normalized.resolvedAt).toBe(resolvedTimestamp);
      expect(normalized.resolutionNotes).toBe("Sensor replaced and tested");
      expect(normalized.acknowledgedBy).toBe("Technician Marcus");
    });
  });

  describe("applyClientFilter", () => {
    it("should filter alerts by severity, status, and search query", () => {
      const mockAlerts: AlertItem[] = [
        {
          id: "alert-1",
          severity: "CRITICAL",
          sourceType: "SMARTBIN",
          source: "Tuol Kork Bin #10",
          subSource: "DEV-10",
          title: "Smoke Detector Triggered",
          description: "Immediate action required",
          timestamp: "10 mins ago",
          createdAt: new Date().toISOString(),
          status: "NEW",
        },
        {
          id: "alert-2",
          severity: "WARNING",
          sourceType: "SMARTBIN",
          source: "BKK1 Bin #20",
          subSource: "DEV-20",
          title: "Battery Below 20%",
          description: "Schedule battery swap",
          timestamp: "30 mins ago",
          createdAt: new Date().toISOString(),
          status: "ACK",
        },
      ];

      const filteredBySev = applyClientFilter(mockAlerts, {
        severity: "CRITICAL",
      });
      expect(filteredBySev).toHaveLength(1);
      expect(filteredBySev[0].id).toBe("alert-1");

      const filteredBySearch = applyClientFilter(mockAlerts, {
        search: "smoke",
      });
      expect(filteredBySearch).toHaveLength(1);
      expect(filteredBySearch[0].id).toBe("alert-1");
    });
  });

  describe("maintenance mode persistence and operational status restoration", () => {
    it("should toggle maintenance mode on a SmartBin alert and restore operational status on exit based on fill telemetry", async () => {
      const {
        toggleAlertMaintenanceApi,
        getLocalMaintenanceMap,
        clearLocalMaintenance,
      } = await import("./alert.service");
      clearLocalMaintenance();

      const smartBinAlert: AlertItem = {
        id: "alert-test-maint-1",
        binId: "bin-test-1",
        sourceType: "SMARTBIN",
        source: "Bin #001",
        subSource: "DEV-001",
        title: "Bin Full Warning",
        description: "Bin is full",
        timestamp: "Just now",
        createdAt: new Date().toISOString(),
        status: "NEW",
        severity: "CRITICAL",
      };

      // 1. Toggle ON -> sets maintenance
      const fetchSpy = vi
        .spyOn(apiModule, "authenticatedFetch")
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              data: { id: "bin-test-1", status: "maintenance" },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
        );

      const res = await toggleAlertMaintenanceApi(
        "alert-test-maint-1",
        true,
        smartBinAlert,
      );
      expect(res.isUnderMaintenance).toBe(true);
      expect(fetchSpy).toHaveBeenCalledWith(
        "/bins/bin-test-1/status",
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify({ status: "maintenance" }),
        }),
      );

      const map = getLocalMaintenanceMap();
      expect(map["alert-test-maint-1"]).toBe(true);

      // 2. Toggle OFF -> fetches bin details (95% full) and restores to "full"
      fetchSpy
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              data: {
                id: "bin-test-1",
                warningThreshold: 80,
                criticalThreshold: 90,
                status: {
                  id: "st-1",
                  binId: "bin-test-1",
                  fillLevelPct: 95,
                  status: "maintenance",
                },
              },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              data: { id: "bin-test-1", status: "full" },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
        );

      const turnedOff = await toggleAlertMaintenanceApi(
        "alert-test-maint-1",
        false,
        { ...smartBinAlert, isUnderMaintenance: true },
      );
      expect(turnedOff.isUnderMaintenance).toBe(false);
      expect(fetchSpy).toHaveBeenCalledWith(
        "/bins/bin-test-1/status",
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify({ status: "full" }),
        }),
      );
    });

    it("should restore operational status to warning when fill level is between thresholds", async () => {
      const { toggleAlertMaintenanceApi } = await import("./alert.service");

      const smartBinAlert: AlertItem = {
        id: "alert-test-maint-2",
        binId: "bin-test-2",
        sourceType: "SMARTBIN",
        source: "Bin #002",
        subSource: "DEV-002",
        title: "Capacity Warning",
        description: "Warning level",
        timestamp: "Just now",
        createdAt: new Date().toISOString(),
        status: "NEW",
        severity: "WARNING",
        isUnderMaintenance: true,
      };

      const fetchSpy = vi
        .spyOn(apiModule, "authenticatedFetch")
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              data: {
                id: "bin-test-2",
                warningThreshold: 80,
                criticalThreshold: 90,
                status: {
                  id: "st-2",
                  binId: "bin-test-2",
                  fillLevelPct: 85,
                  status: "maintenance",
                },
              },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              data: { id: "bin-test-2", status: "warning" },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
        );

      const result = await toggleAlertMaintenanceApi(
        "alert-test-maint-2",
        false,
        smartBinAlert,
      );
      expect(result.isUnderMaintenance).toBe(false);
      expect(fetchSpy).toHaveBeenCalledWith(
        "/bins/bin-test-2/status",
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify({ status: "warning" }),
        }),
      );
    });

    it("should restore operational status to offline when telemetry is missing or bin was offline", async () => {
      const { toggleAlertMaintenanceApi } = await import("./alert.service");

      const smartBinAlert: AlertItem = {
        id: "alert-test-maint-3",
        binId: "bin-test-3",
        sourceType: "SMARTBIN",
        source: "Bin #003",
        subSource: "DEV-003",
        title: "Offline alert",
        description: "Bin offline",
        timestamp: "Just now",
        createdAt: new Date().toISOString(),
        status: "NEW",
        severity: "CRITICAL",
        isUnderMaintenance: true,
      };

      const fetchSpy = vi
        .spyOn(apiModule, "authenticatedFetch")
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              data: {
                id: "bin-test-3",
                warningThreshold: 80,
                criticalThreshold: 90,
                status: {
                  id: "st-3",
                  binId: "bin-test-3",
                  fillLevelPct: null,
                  status: "offline",
                },
              },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              data: { id: "bin-test-3", status: "offline" },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
        );

      const result = await toggleAlertMaintenanceApi(
        "alert-test-maint-3",
        false,
        smartBinAlert,
      );
      expect(result.isUnderMaintenance).toBe(false);
      expect(fetchSpy).toHaveBeenCalledWith(
        "/bins/bin-test-3/status",
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify({ status: "offline" }),
        }),
      );
    });

    it("should NOT call /bins/status when toggling maintenance for non-SmartBin alerts or alerts without a valid binId", async () => {
      const { toggleAlertMaintenanceApi, getLocalMaintenanceMap } =
        await import("./alert.service");

      const fetchSpy = vi.spyOn(apiModule, "authenticatedFetch");
      fetchSpy.mockClear();

      const serverAlert: AlertItem = {
        id: "alert-server-99",
        sourceType: "SERVER",
        source: "DB Primary Cluster",
        subSource: "SRV-DB-01",
        title: "Database Memory Pressure",
        description: "Memory threshold reached",
        timestamp: "Just now",
        createdAt: new Date().toISOString(),
        status: "NEW",
        severity: "CRITICAL",
      };

      const res = await toggleAlertMaintenanceApi(
        "alert-server-99",
        true,
        serverAlert,
      );
      expect(res.isUnderMaintenance).toBe(true);
      expect(fetchSpy).not.toHaveBeenCalled();

      const map = getLocalMaintenanceMap();
      expect(map["alert-server-99"]).toBe(true);
    });

    it("should throw and not persist local maintenance state on API error", async () => {
      const {
        toggleAlertMaintenanceApi,
        getLocalMaintenanceMap,
        clearLocalMaintenance,
      } = await import("./alert.service");
      clearLocalMaintenance();

      const smartBinAlert: AlertItem = {
        id: "alert-maint-fail",
        binId: "bin-fail-123",
        sourceType: "SMARTBIN",
        source: "Bin #999",
        subSource: "DEV-999",
        title: "Bin Failure",
        description: "Error test",
        timestamp: "Just now",
        createdAt: new Date().toISOString(),
        status: "NEW",
        severity: "CRITICAL",
      };

      vi.spyOn(apiModule, "authenticatedFetch").mockResolvedValueOnce(
        new Response(JSON.stringify({ message: "Bin not found" }), {
          status: 404,
          headers: { "Content-Type": "application/json" },
        }),
      );

      await expect(
        toggleAlertMaintenanceApi("alert-maint-fail", true, smartBinAlert),
      ).rejects.toThrow("Bin not found");

      const map = getLocalMaintenanceMap();
      expect(map["alert-maint-fail"]).toBeUndefined();
    });
  });
});

describe("Alert Severity Contract Tests", () => {
  describe("normalizeSeverity", () => {
    it("classifies bin_full events as CRITICAL regardless of incoming medium/warning severity", () => {
      expect(normalizeSeverity(undefined, "bin_full")).toBe("CRITICAL");
      expect(normalizeSeverity("medium", "bin_full")).toBe("CRITICAL");
      expect(normalizeSeverity("warning", "bin_full")).toBe("CRITICAL");
      expect(normalizeSeverity("low", "bin_full")).toBe("CRITICAL");
      expect(normalizeSeverity("critical", "bin_full")).toBe("CRITICAL");
      expect(normalizeSeverity("high", "bin_full")).toBe("CRITICAL");
    });

    it("classifies uppercase BIN_FULL events as CRITICAL", () => {
      expect(normalizeSeverity(undefined, "BIN_FULL")).toBe("CRITICAL");
      expect(normalizeSeverity("medium", "BIN_FULL")).toBe("CRITICAL");
    });

    it("classifies bin_offline events as CRITICAL regardless of incoming severity", () => {
      expect(normalizeSeverity(undefined, "bin_offline")).toBe("CRITICAL");
      expect(normalizeSeverity("medium", "bin_offline")).toBe("CRITICAL");
      expect(normalizeSeverity("warning", "bin_offline")).toBe("CRITICAL");
      expect(normalizeSeverity(undefined, "BIN_OFFLINE")).toBe("CRITICAL");
    });

    it("classifies full and offline aliases as CRITICAL", () => {
      expect(normalizeSeverity(undefined, "full")).toBe("CRITICAL");
      expect(normalizeSeverity(undefined, "FULL")).toBe("CRITICAL");
      expect(normalizeSeverity(undefined, "offline")).toBe("CRITICAL");
      expect(normalizeSeverity(undefined, "OFFLINE")).toBe("CRITICAL");
    });

    it("classifies hardware failure events as CRITICAL", () => {
      expect(normalizeSeverity(undefined, "damage_reported")).toBe("CRITICAL");
      expect(normalizeSeverity(undefined, "DAMAGE_REPORTED")).toBe("CRITICAL");
      expect(normalizeSeverity(undefined, "sensor_fault")).toBe("CRITICAL");
      expect(normalizeSeverity(undefined, "SENSOR_FAULT")).toBe("CRITICAL");
    });

    it("retains WARNING for non-critical warnings", () => {
      expect(normalizeSeverity(undefined, "bin_warning")).toBe("WARNING");
      expect(normalizeSeverity(undefined, "battery_low")).toBe("WARNING");
      expect(normalizeSeverity(undefined, "lid_jammed")).toBe("WARNING");
    });

    it("normalizes severity levels correctly when no type is provided", () => {
      expect(normalizeSeverity("critical")).toBe("CRITICAL");
      expect(normalizeSeverity("high")).toBe("CRITICAL");
      expect(normalizeSeverity("warning")).toBe("WARNING");
      expect(normalizeSeverity("medium")).toBe("WARNING");
      expect(normalizeSeverity("low")).toBe("INFO");
      expect(normalizeSeverity("info")).toBe("INFO");
      expect(normalizeSeverity(undefined)).toBe("WARNING");
    });
  });

  describe("normalizeAlertItem", () => {
    it("ensures raw bin full alert item gets CRITICAL severity and correct title", () => {
      const item = normalizeAlertItem({
        id: "alert-test-1",
        type: "bin_full",
        severity: "medium",
        message: "Bin fill level 98%",
      });
      expect(item.severity).toBe("CRITICAL");
      expect(item.title).toBe("Critical Fill Level Threshold Exceeded");
    });

    it("ensures raw bin offline alert item gets CRITICAL severity and correct title", () => {
      const item = normalizeAlertItem({
        id: "alert-test-2",
        type: "bin_offline",
        severity: "warning",
        message: "Heartbeat missed",
      });
      expect(item.severity).toBe("CRITICAL");
      expect(item.title).toBe("Device Telemetry Offline");
    });

    it("ensures uppercase type BIN_FULL gets CRITICAL severity", () => {
      const item = normalizeAlertItem({
        id: "alert-test-3",
        type: "BIN_FULL",
        message: "Bin capacity exceeded",
      });
      expect(item.severity).toBe("CRITICAL");
    });

    it("preserves warning classification for bin_warning and battery_low", () => {
      const warningItem = normalizeAlertItem({
        id: "alert-test-4",
        type: "bin_warning",
        message: "Bin reached 80%",
      });
      expect(warningItem.severity).toBe("WARNING");

      const batteryItem = normalizeAlertItem({
        id: "alert-test-5",
        type: "battery_low",
        message: "Battery at 12%",
      });
      expect(batteryItem.severity).toBe("WARNING");
    });
  });

  describe("mapSeverityToBackend", () => {
    it("maps CRITICAL to critical for backend ingestion", () => {
      expect(mapSeverityToBackend("CRITICAL")).toBe("critical");
    });

    it("maps WARNING to medium for backend ingestion", () => {
      expect(mapSeverityToBackend("WARNING")).toBe("medium");
    });

    it("maps INFO to low for backend ingestion", () => {
      expect(mapSeverityToBackend("INFO")).toBe("low");
    });
  });

  describe("Stats aggregation for full-bin and offline incidents", () => {
    it("counts bin_full and bin_offline alerts as activeCritical in calculateAlertStats", () => {
      const alerts = [
        normalizeAlertItem({
          id: "a-full",
          type: "bin_full",
          status: "NEW",
        }),
        normalizeAlertItem({
          id: "a-offline",
          type: "bin_offline",
          status: "NEW",
        }),
        normalizeAlertItem({
          id: "a-warn",
          type: "bin_warning",
          status: "NEW",
        }),
      ];

      const stats = calculateAlertStats(alerts);
      expect(stats.activeCritical).toBe(2);
      expect(stats.activeWarnings).toBe(1);
      expect(stats.totalActive).toBe(3);
    });

    it("fetches and correctly aggregates alert stats by severity breakdown", async () => {
      setFixtureMode(false);
      vi.spyOn(apiModule, "authenticatedFetch").mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              bySeverity: {
                critical: 3,
                high: 1,
                warning: 2,
                medium: 4,
                low: 1,
              },
              resolvedAlerts: 5,
              unresolvedAlerts: 11,
              avgResolutionHours: 2.5,
            },
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        ),
      );

      const stats = await fetchAlertStatsApi();
      // critical (3) + high (1) = 4
      expect(stats.activeCritical).toBe(4);
      // warning (2) + medium (4) = 6
      expect(stats.activeWarnings).toBe(6);
      // low = 1
      expect(stats.infoMessages).toBe(1);
      expect(stats.resolvedCount).toBe(5);
      expect(stats.avgResolutionHours).toBe(2.5);
    });
  });
});
