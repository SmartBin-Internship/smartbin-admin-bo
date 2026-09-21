import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import * as apiModule from "./api";
import {
  calculateAlertStats,
  normalizeAlertItem,
  normalizeSeverity,
  mapSeverityToBackend,
  applyClientFilter,
  fetchAllAlertsApi,
  fetchUnresolvedAlertsApi,
  fetchAlertsApi,
  fetchAlertStatsApi,
  fetchAlertByIdApi,
  setFixtureMode,
  resetInMemoryAlerts,
  AlertItem,
  extractAlertProblem,
  formatAlertProblemText,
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

    it("should drop activeCritical and newCount to 0 when a critical alert is acknowledged", () => {
      const criticalNew: AlertItem[] = [
        {
          id: "alert-crit-1",
          severity: "CRITICAL",
          sourceType: "SMARTBIN",
          source: "Bin-Unit-2",
          subSource: "DEV-1",
          title: "Maintenance Requested",
          description: "Owner requested maintenance",
          timestamp: "Just now",
          createdAt: new Date().toISOString(),
          status: "NEW",
        },
      ];

      const beforeAckStats = calculateAlertStats(criticalNew);
      expect(beforeAckStats.activeCritical).toBe(1);
      expect(beforeAckStats.newCount).toBe(1);
      expect(beforeAckStats.acknowledgedCount).toBe(0);

      // Operator acknowledges the critical incident
      const criticalAck: AlertItem[] = [
        {
          ...criticalNew[0],
          status: "ACK",
          acknowledgedAt: new Date().toISOString(),
          acknowledgedBy: "admin@smartbin.com",
        },
      ];

      const afterAckStats = calculateAlertStats(criticalAck);
      // activeCritical drops to 0 ("showing back to no critical status")
      expect(afterAckStats.activeCritical).toBe(0);
      expect(afterAckStats.newCount).toBe(0);
      expect(afterAckStats.acknowledgedCount).toBe(1);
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

    it("fetchUnresolvedAlertsApi should return unresolved alerts on successful 200 response", async () => {
      setFixtureMode(false);
      vi.spyOn(apiModule, "authenticatedFetch").mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [
              {
                id: "alert-unres-1",
                type: "bin_full",
                message: "Bin full alert",
                severity: "critical",
                isResolved: false,
              },
            ],
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        ),
      );

      const result = await fetchUnresolvedAlertsApi();
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe("alert-unres-1");
      expect(result[0].status).not.toBe("RESOLVED");
    });

    it("fetchUnresolvedAlertsApi should fallback to fetchAllAlertsApi when /alerts/unresolved returns 404", async () => {
      setFixtureMode(false);
      // First call to /alerts/unresolved returns 404
      vi.spyOn(apiModule, "authenticatedFetch")
        .mockResolvedValueOnce(new Response("Not Found", { status: 404 }))
        // Fallback call to /alerts?limit=100 returns array
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              data: [
                {
                  id: "alert-fallback-1",
                  type: "bin_full",
                  message: "Bin full fallback",
                  isResolved: false,
                },
                {
                  id: "alert-fallback-2",
                  type: "info",
                  message: "Resolved alert",
                  isResolved: true,
                },
              ],
            }),
            {
              status: 200,
              headers: { "Content-Type": "application/json" },
            },
          ),
        );

      const result = await fetchUnresolvedAlertsApi();
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe("alert-fallback-1");
    });

    it("fetchUnresolvedAlertsApi should propagate production fetch failure when both endpoints fail and fixture mode is disabled", async () => {
      setFixtureMode(false);
      vi.spyOn(apiModule, "authenticatedFetch")
        .mockResolvedValueOnce(
          new Response("Service Unavailable", { status: 503 }),
        )
        .mockResolvedValueOnce(
          new Response("Internal Server Error", { status: 500 }),
        );

      await expect(fetchUnresolvedAlertsApi()).rejects.toThrow();
    });

    it("fetchUnresolvedAlertsApi should propagate network errors when both endpoints throw and fixture mode is disabled", async () => {
      setFixtureMode(false);
      vi.spyOn(apiModule, "authenticatedFetch")
        .mockRejectedValueOnce(new TypeError("Network outage"))
        .mockRejectedValueOnce(new TypeError("Network outage fallback"));

      await expect(fetchUnresolvedAlertsApi()).rejects.toThrow(
        "Network outage fallback",
      );
    });

    it("fetchUnresolvedAlertsApi should return mock alerts if fixture mode is explicitly enabled", async () => {
      setFixtureMode(true);
      const result = await fetchUnresolvedAlertsApi();
      expect(result.length).toBeGreaterThan(0);
      expect(result.every((a) => a.status !== "RESOLVED")).toBe(true);
      setFixtureMode(false);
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

    it("resolveAlertApi should succeed, clear local ACK, and preserve maintenance state when bin restoration fails", async () => {
      setFixtureMode(false);
      const {
        resolveAlertApi,
        setLocalAcknowledged,
        getLocalAcknowledgedMap,
        setLocalMaintenance,
        getLocalMaintenanceMap,
      } = await import("./alert.service");

      const maintenanceAlert: AlertItem = {
        id: "alert-single-maint-fail",
        binId: "bin-maint-single-1",
        isUnderMaintenance: true,
        severity: "CRITICAL",
        sourceType: "SMARTBIN",
        source: "SmartBin Device",
        subSource: "BIN-S1",
        title: "Motor Stalled",
        description: "Under maintenance",
        timestamp: "5 mins ago",
        createdAt: new Date().toISOString(),
        status: "ACK",
      };

      setLocalAcknowledged("alert-single-maint-fail", "Marcus");
      setLocalMaintenance("alert-single-maint-fail", true);

      vi.spyOn(apiModule, "authenticatedFetch").mockImplementation(
        async (url: string) => {
          if (url.includes("/alerts/alert-single-maint-fail/resolve")) {
            return new Response(
              JSON.stringify({
                data: {
                  id: "alert-single-maint-fail",
                  status: "RESOLVED",
                  binId: "bin-maint-single-1",
                },
              }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            );
          }
          if (url === "/bins/bin-maint-single-1") {
            return new Response(
              JSON.stringify({
                data: { id: "bin-maint-single-1", fillLevelPct: 20 },
              }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            );
          }
          if (url.includes("/bins/bin-maint-single-1/status")) {
            return new Response(
              JSON.stringify({ message: "Bin update failed" }),
              { status: 500, headers: { "Content-Type": "application/json" } },
            );
          }
          return new Response(JSON.stringify({}), { status: 200 });
        },
      );

      const res = await resolveAlertApi(
        "alert-single-maint-fail",
        "Resolved notes",
        maintenanceAlert,
      );

      expect(res.status).toBe("RESOLVED");
      expect(res.isUnderMaintenance).toBe(true);

      const ackMap = getLocalAcknowledgedMap();
      expect(ackMap["alert-single-maint-fail"]).toBeUndefined();

      const maintMap = getLocalMaintenanceMap();
      expect(maintMap["alert-single-maint-fail"]).toBe(true);
    });

    it("resolveAlertsBatchApi in fixture mode should resolve alerts and clear local ACK state", async () => {
      setFixtureMode(true);
      const {
        resolveAlertsBatchApi,
        fetchAllAlertsApi,
        setLocalAcknowledged,
        getLocalAcknowledgedMap,
        resetInMemoryAlerts,
      } = await import("./alert.service");

      resetInMemoryAlerts();
      const all = await fetchAllAlertsApi();
      const targets = [all[1].id, all[4].id]; // ack alerts

      setLocalAcknowledged(targets[0], "Marcus");
      setLocalAcknowledged(targets[1], "Elena");

      const res = await resolveAlertsBatchApi(targets, "Batch verified");
      expect(res.count).toBe(2);

      const refreshed = await fetchAllAlertsApi();
      const item1 = refreshed.find((a) => a.id === targets[0]);
      const item2 = refreshed.find((a) => a.id === targets[1]);
      expect(item1?.status).toBe("RESOLVED");
      expect(item2?.status).toBe("RESOLVED");

      const ackMap = getLocalAcknowledgedMap();
      expect(ackMap[targets[0]]).toBeUndefined();
      expect(ackMap[targets[1]]).toBeUndefined();
    });

    it("resolveAlertsBatchApi with 2xx response reporting partial success with explicit resolvedIds should only clear ACK for resolved IDs", async () => {
      setFixtureMode(false);
      const {
        resolveAlertsBatchApi,
        setLocalAcknowledged,
        getLocalAcknowledgedMap,
      } = await import("./alert.service");

      setLocalAcknowledged("alert-p1", "Marcus");
      setLocalAcknowledged("alert-p2", "Elena");

      vi.spyOn(apiModule, "authenticatedFetch").mockImplementation(
        async (url: string) => {
          if (url.includes("/alerts/batch-resolve")) {
            return new Response(
              JSON.stringify({
                data: { count: 1, resolvedIds: ["alert-p1"] },
              }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            );
          }
          return new Response(JSON.stringify({}), { status: 200 });
        },
      );

      const res = await resolveAlertsBatchApi(
        ["alert-p1", "alert-p2"],
        "Partial batch",
      );

      expect(res.count).toBe(1);
      expect(res.resolvedIds).toEqual(["alert-p1"]);

      const ackMap = getLocalAcknowledgedMap();
      expect(ackMap["alert-p1"]).toBeUndefined();
      expect(ackMap["alert-p2"]?.by).toBe("Elena");
    });

    it("resolveAlertsBatchApi with 2xx response omitting resolvedIds should reconcile alert statuses and preserve unverified local state", async () => {
      setFixtureMode(false);
      const {
        resolveAlertsBatchApi,
        setLocalAcknowledged,
        getLocalAcknowledgedMap,
      } = await import("./alert.service");

      setLocalAcknowledged("alert-unver-1", "Marcus");
      setLocalAcknowledged("alert-unver-2", "Elena");

      vi.spyOn(apiModule, "authenticatedFetch").mockImplementation(
        async (url: string) => {
          if (url.includes("/alerts/batch-resolve")) {
            // Server reports count of 1, but completely omits resolvedIds
            return new Response(
              JSON.stringify({
                data: { count: 1 },
              }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            );
          }
          if (url === "/alerts/alert-unver-1") {
            return new Response(
              JSON.stringify({
                data: {
                  id: "alert-unver-1",
                  status: "RESOLVED",
                  title: "Resolved alert",
                },
              }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            );
          }
          if (url === "/alerts/alert-unver-2") {
            return new Response(
              JSON.stringify({
                data: {
                  id: "alert-unver-2",
                  status: "ACK",
                  title: "Still unverified alert",
                },
              }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            );
          }
          return new Response(JSON.stringify({}), { status: 200 });
        },
      );

      const res = await resolveAlertsBatchApi(
        ["alert-unver-1", "alert-unver-2"],
        "Batch resolve with missing IDs",
      );

      // Reconciled: only alert-unver-1 verified as RESOLVED
      expect(res.count).toBe(1);
      expect(res.resolvedIds).toEqual(["alert-unver-1"]);

      const ackMap = getLocalAcknowledgedMap();
      expect(ackMap["alert-unver-1"]).toBeUndefined();
      // Failed / unverified alert-unver-2 retains its actionable local ACK state
      expect(ackMap["alert-unver-2"]?.by).toBe("Elena");
    });

    it("resolveAlertsBatchApi fallback should restore operational status for maintenance smart bins", async () => {
      setFixtureMode(false);
      const {
        resolveAlertsBatchApi,
        setLocalAcknowledged,
        getLocalAcknowledgedMap,
      } = await import("./alert.service");

      const maintenanceAlert: AlertItem = {
        id: "alert-maint-fb-1",
        binId: "bin-maint-101",
        isUnderMaintenance: true,
        severity: "CRITICAL",
        sourceType: "SMARTBIN",
        source: "SmartBin Device",
        subSource: "BIN-101",
        title: "Sensor Failure",
        description: "Requires maintenance",
        timestamp: "10 mins ago",
        createdAt: new Date().toISOString(),
        status: "ACK",
      };

      setLocalAcknowledged("alert-maint-fb-1", "Marcus");

      const fetchUrls: { url: string; method?: string; body?: string }[] = [];
      vi.spyOn(apiModule, "authenticatedFetch").mockImplementation(
        async (url: string, init?: RequestInit) => {
          fetchUrls.push({
            url,
            method: init?.method,
            body: init?.body ? String(init.body) : undefined,
          });

          // 1. Batch resolve endpoint fails (e.g. 400 Bad Request)
          if (url.includes("/alerts/batch-resolve")) {
            return new Response(
              JSON.stringify({
                message:
                  "Maintenance alerts must be resolved individually via PATCH /alerts/:id/resolve",
              }),
              { status: 400, headers: { "Content-Type": "application/json" } },
            );
          }
          // 2. Individual resolve succeeds
          if (url.includes("/alerts/alert-maint-fb-1/resolve")) {
            return new Response(
              JSON.stringify({
                data: {
                  id: "alert-maint-fb-1",
                  status: "RESOLVED",
                  binId: "bin-maint-101",
                },
              }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            );
          }
          // 3. Status PATCH restores bin operational status
          if (url.includes("/bins/bin-maint-101/status")) {
            return new Response(
              JSON.stringify({
                data: { id: "bin-maint-101", status: "AVAILABLE" },
              }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            );
          }
          // 4. Fetch bin during toggleAlertMaintenanceApi
          if (url.includes("/bins/bin-maint-101")) {
            return new Response(
              JSON.stringify({
                data: { id: "bin-maint-101", fillLevelPct: 10 },
              }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            );
          }
          return new Response(JSON.stringify({}), { status: 200 });
        },
      );

      const res = await resolveAlertsBatchApi(
        ["alert-maint-fb-1"],
        "Resolved maintenance incident",
        [maintenanceAlert],
      );

      expect(res.count).toBe(1);
      expect(res.resolvedIds).toEqual(["alert-maint-fb-1"]);

      // Verify bin status update was sent
      const binStatusPatch = fetchUrls.find((f) =>
        f.url.includes("/bins/bin-maint-101/status"),
      );
      expect(binStatusPatch).toBeDefined();
      expect(binStatusPatch?.method).toBe("PATCH");

      const ackMap = getLocalAcknowledgedMap();
      expect(ackMap["alert-maint-fb-1"]).toBeUndefined();
    });

    it("resolveAlertsBatchApi fallback reports alert as resolved and clears local ACK even when bin restoration fails", async () => {
      setFixtureMode(false);
      const {
        resolveAlertsBatchApi,
        setLocalAcknowledged,
        getLocalAcknowledgedMap,
        setLocalMaintenance,
        getLocalMaintenanceMap,
      } = await import("./alert.service");

      const maintenanceAlert: AlertItem = {
        id: "alert-maint-fb-fail",
        binId: "bin-maint-102",
        isUnderMaintenance: true,
        severity: "CRITICAL",
        sourceType: "SMARTBIN",
        source: "SmartBin Device",
        subSource: "BIN-102",
        title: "Motor Stalled",
        description: "Under maintenance",
        timestamp: "5 mins ago",
        createdAt: new Date().toISOString(),
        status: "ACK",
      };

      setLocalAcknowledged("alert-maint-fb-fail", "Marcus");
      setLocalMaintenance("alert-maint-fb-fail", true);

      vi.spyOn(apiModule, "authenticatedFetch").mockImplementation(
        async (url: string) => {
          // 1. Batch resolve fails
          if (url.includes("/alerts/batch-resolve")) {
            return new Response(
              JSON.stringify({ message: "Batch resolve rejected" }),
              { status: 400, headers: { "Content-Type": "application/json" } },
            );
          }
          // 2. Individual resolve succeeds
          if (url.includes("/alerts/alert-maint-fb-fail/resolve")) {
            return new Response(
              JSON.stringify({
                data: {
                  id: "alert-maint-fb-fail",
                  status: "RESOLVED",
                  binId: "bin-maint-102",
                },
              }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            );
          }
          // 3. Bin fetch
          if (url === "/bins/bin-maint-102") {
            return new Response(
              JSON.stringify({
                data: { id: "bin-maint-102", fillLevelPct: 20 },
              }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            );
          }
          // 4. Bin status restoration fails with 500
          if (url.includes("/bins/bin-maint-102/status")) {
            return new Response(
              JSON.stringify({ message: "Database connection failed" }),
              { status: 500, headers: { "Content-Type": "application/json" } },
            );
          }
          return new Response(JSON.stringify({}), { status: 200 });
        },
      );

      const res = await resolveAlertsBatchApi(
        ["alert-maint-fb-fail"],
        "Attempt resolution",
        [maintenanceAlert],
      );

      // Alert reported as resolved because individual /resolve succeeded
      expect(res.count).toBe(1);
      expect(res.resolvedIds).toEqual(["alert-maint-fb-fail"]);
      expect(res.failedRestorationIds).toEqual(["alert-maint-fb-fail"]);

      // Local ACK state cleared on verified server resolution
      const ackMap = getLocalAcknowledgedMap();
      expect(ackMap["alert-maint-fb-fail"]).toBeUndefined();

      // Maintenance state preserved
      const maintMap = getLocalMaintenanceMap();
      expect(maintMap["alert-maint-fb-fail"]).toBe(true);
    });

    it("resolveAlertsBatchApi with 2xx response reports alert as resolved and clears local ACK even when bin restoration fails", async () => {
      setFixtureMode(false);
      const {
        resolveAlertsBatchApi,
        setLocalAcknowledged,
        getLocalAcknowledgedMap,
        setLocalMaintenance,
        getLocalMaintenanceMap,
      } = await import("./alert.service");

      const maintenanceAlert: AlertItem = {
        id: "alert-maint-2xx-fail",
        binId: "bin-maint-202",
        isUnderMaintenance: true,
        severity: "CRITICAL",
        sourceType: "SMARTBIN",
        source: "SmartBin Device",
        subSource: "BIN-202",
        title: "Compressor Issue",
        description: "Under maintenance",
        timestamp: "5 mins ago",
        createdAt: new Date().toISOString(),
        status: "ACK",
      };

      setLocalAcknowledged("alert-maint-2xx-fail", "Marcus");
      setLocalMaintenance("alert-maint-2xx-fail", true);

      vi.spyOn(apiModule, "authenticatedFetch").mockImplementation(
        async (url: string) => {
          // 1. Batch resolve endpoint succeeds with 200
          if (url.includes("/alerts/batch-resolve")) {
            return new Response(
              JSON.stringify({
                data: {
                  count: 1,
                  resolvedIds: ["alert-maint-2xx-fail"],
                },
              }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            );
          }
          // 2. Bin fetch
          if (url === "/bins/bin-maint-202") {
            return new Response(
              JSON.stringify({
                data: { id: "bin-maint-202", fillLevelPct: 20 },
              }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            );
          }
          // 3. Bin restoration PATCH fails with 500
          if (url.includes("/bins/bin-maint-202/status")) {
            return new Response(
              JSON.stringify({ message: "Internal server error" }),
              { status: 500, headers: { "Content-Type": "application/json" } },
            );
          }
          return new Response(JSON.stringify({}), { status: 200 });
        },
      );

      const res = await resolveAlertsBatchApi(
        ["alert-maint-2xx-fail"],
        "Resolve 2xx batch",
        [maintenanceAlert],
      );

      // Alert confirmed resolved by batch endpoint
      expect(res.count).toBe(1);
      expect(res.resolvedIds).toEqual(["alert-maint-2xx-fail"]);
      expect(res.failedRestorationIds).toEqual(["alert-maint-2xx-fail"]);

      // Local ACK state cleared
      const ackMap = getLocalAcknowledgedMap();
      expect(ackMap["alert-maint-2xx-fail"]).toBeUndefined();

      // Maintenance state preserved
      const maintMap = getLocalMaintenanceMap();
      expect(maintMap["alert-maint-2xx-fail"]).toBe(true);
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

    it("should extract problem only from maintenance requested alert message and prioritize owner name", () => {
      const raw = {
        id: "alert-maint-test",
        type: "maintenance_requested",
        message:
          'Owner requested maintenance for bin "TK ng ha" (sensor): Cher klg haa puuu . thom ha pu',
        bin: {
          id: "bin-1",
          name: "TK ng ha",
          owner: {
            id: "user-owner-1",
            name: "Bong TK",
          },
        },
      };

      const normalized = normalizeAlertItem(raw);
      expect(normalized.title).toBe("Maintenance Requested");
      expect(normalized.description).toBe("Cher klg haa puuu . thom ha pu");
      expect(normalized.ownerName).toBe("Bong TK");
    });

    it("should format issue type as problem when no custom description exists", () => {
      const raw = {
        id: "alert-maint-nodesc",
        type: "maintenance_requested",
        message: 'Owner requested maintenance for bin "TK ng ha" (sensor)',
      };

      const normalized = normalizeAlertItem(raw);
      expect(normalized.description).toBe("Sensor issue");
    });
  });

  describe("extractAlertProblem", () => {
    it("should extract description after colon when boilerplate prefix exists", () => {
      const input =
        'Owner requested maintenance for bin "TK ng ha" (sensor): Cher klg haa puuu . thom ha pu';
      expect(extractAlertProblem(input)).toBe("Cher klg haa puuu . thom ha pu");
    });

    it("should handle single quotes and diverse issue types", () => {
      const input =
        "Owner requested maintenance for bin 'BIn - #01' (battery): nh cher jerng";
      expect(extractAlertProblem(input)).toBe("nh cher jerng");
    });

    it("should handle messages without issue type in parens", () => {
      const input =
        'Owner requested maintenance for bin "TK ng ha": Lid mechanism broken';
      expect(extractAlertProblem(input)).toBe("Lid mechanism broken");
    });

    it("should format capitalized issue type when no description was provided", () => {
      const input = 'Owner requested maintenance for bin "TK ng ha" (hardware)';
      expect(extractAlertProblem(input)).toBe("Hardware issue");
    });

    it("should leave standard non-maintenance alert descriptions unchanged", () => {
      const standard = "SmartBin fill level exceeded 95% threshold.";
      expect(extractAlertProblem(standard)).toBe(standard);
    });
  });

  describe("formatAlertProblemText", () => {
    it("should strip redundant Problem: prefix when present", () => {
      expect(
        formatAlertProblemText("Problem: Battery depleted below 10%"),
      ).toBe("Battery depleted below 10%");
      expect(formatAlertProblemText("problem: Sensor disconnected")).toBe(
        "Sensor disconnected",
      );
    });

    it("should extract problem from maintenance boilerplate and trim", () => {
      const input =
        'Owner requested maintenance for bin "Central-01" (sensor): Problem: Lid stuck';
      expect(formatAlertProblemText(input)).toBe("Lid stuck");
    });

    it("should return standard alert problem description unchanged", () => {
      expect(
        formatAlertProblemText("Fill level reached 96% at Central Market"),
      ).toBe("Fill level reached 96% at Central Market");
    });
  });

  describe("applyClientFilter and time range filtering", () => {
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

      // Verify ACTIVE status filter (returns NEW and ACK, excludes RESOLVED)
      const testAlertsWithStatus: AlertItem[] = [
        {
          id: "warn-new",
          severity: "WARNING",
          sourceType: "SMARTBIN",
          source: "Bin 1",
          subSource: "DEV-1",
          title: "Warning 1",
          description: "Desc",
          timestamp: "now",
          createdAt: new Date().toISOString(),
          status: "NEW",
        },
        {
          id: "warn-ack",
          severity: "WARNING",
          sourceType: "SMARTBIN",
          source: "Bin 2",
          subSource: "DEV-2",
          title: "Warning 2",
          description: "Desc",
          timestamp: "now",
          createdAt: new Date().toISOString(),
          status: "ACK",
        },
        {
          id: "warn-resolved",
          severity: "WARNING",
          sourceType: "SMARTBIN",
          source: "Bin 3",
          subSource: "DEV-3",
          title: "Warning 3",
          description: "Desc",
          timestamp: "now",
          createdAt: new Date().toISOString(),
          status: "RESOLVED",
        },
        {
          id: "crit-new",
          severity: "CRITICAL",
          sourceType: "SMARTBIN",
          source: "Bin 4",
          subSource: "DEV-4",
          title: "Crit 1",
          description: "Desc",
          timestamp: "now",
          createdAt: new Date().toISOString(),
          status: "NEW",
        },
      ];

      const activeWarnings = applyClientFilter(testAlertsWithStatus, {
        severity: "WARNING",
        status: "ACTIVE",
      });
      expect(activeWarnings).toHaveLength(2);
      expect(activeWarnings.map((a) => a.id)).toEqual(["warn-new", "warn-ack"]);
    });

    it("should exclude resolved critical alerts when hideResolvedCritical is enabled", () => {
      const mixedAlerts: AlertItem[] = [
        {
          id: "crit-active",
          severity: "CRITICAL",
          sourceType: "SMARTBIN",
          source: "Bin 1",
          subSource: "DEV-1",
          title: "Active Critical",
          description: "Desc",
          timestamp: "now",
          createdAt: new Date().toISOString(),
          status: "NEW",
        },
        {
          id: "crit-resolved",
          severity: "CRITICAL",
          sourceType: "SMARTBIN",
          source: "Bin 2",
          subSource: "DEV-2",
          title: "Resolved Critical",
          description: "Desc",
          timestamp: "now",
          createdAt: new Date().toISOString(),
          status: "RESOLVED",
        },
        {
          id: "warn-resolved",
          severity: "WARNING",
          sourceType: "SMARTBIN",
          source: "Bin 3",
          subSource: "DEV-3",
          title: "Resolved Warning",
          description: "Desc",
          timestamp: "now",
          createdAt: new Date().toISOString(),
          status: "RESOLVED",
        },
      ];

      const withFilter = applyClientFilter(mixedAlerts, {
        hideResolvedCritical: true,
      });
      expect(withFilter.map((a) => a.id)).toEqual([
        "crit-active",
        "warn-resolved",
      ]);

      const resolvedView = applyClientFilter(mixedAlerts, {
        status: "RESOLVED",
        hideResolvedCritical: true,
      });
      expect(resolvedView.map((a) => a.id)).toEqual([
        "crit-resolved",
        "warn-resolved",
      ]);
    });

    it("should accurately filter alerts by district for Sub-Administrators", () => {
      const mockAlerts: AlertItem[] = [
        {
          id: "alert-daun-penh",
          severity: "CRITICAL",
          sourceType: "SMARTBIN",
          source: "Bin 1",
          subSource: "DEV-1",
          locationName: "Central Market, Khan Daun Penh",
          title: "Full Bin in Daun Penh",
          description: "Bin is at 98%",
          timestamp: "now",
          createdAt: new Date().toISOString(),
          status: "NEW",
        },
        {
          id: "alert-sen-sok",
          severity: "WARNING",
          sourceType: "SMARTBIN",
          source: "Bin 2",
          subSource: "DEV-2",
          locationName: "Building A, Khan Sen Sok",
          title: "Warning in Sen Sok",
          description: "Sensor reading low",
          timestamp: "now",
          createdAt: new Date().toISOString(),
          status: "NEW",
        },
      ];

      const daunPenhOnly = applyClientFilter(mockAlerts, {
        district: "Daun Penh",
      });
      expect(daunPenhOnly.map((a) => a.id)).toEqual(["alert-daun-penh"]);

      const senSokOnly = applyClientFilter(mockAlerts, {
        district: "Sen Sok",
      });
      expect(senSokOnly.map((a) => a.id)).toEqual(["alert-sen-sok"]);
    });

    it("should accurately filter alerts by time range presets (24h, 7d, 30d, 90d, 1y)", () => {
      const now = Date.now();
      const mockAlerts: AlertItem[] = [
        {
          id: "alert-recent-2h",
          severity: "CRITICAL",
          sourceType: "SMARTBIN",
          source: "Bin 1",
          subSource: "DEV-1",
          title: "Recent Alert (2h ago)",
          description: "Triggered 2 hours ago",
          timestamp: "2 hours ago",
          createdAt: new Date(now - 2 * 60 * 60 * 1000).toISOString(),
          status: "NEW",
        },
        {
          id: "alert-mid-3d",
          severity: "WARNING",
          sourceType: "SMARTBIN",
          source: "Bin 2",
          subSource: "DEV-2",
          title: "Mid-week Alert (3d ago)",
          description: "Triggered 3 days ago",
          timestamp: "3 days ago",
          createdAt: new Date(now - 3 * 24 * 60 * 60 * 1000).toISOString(),
          status: "NEW",
        },
        {
          id: "alert-month-15d",
          severity: "INFO",
          sourceType: "GATEWAY",
          source: "GW 1",
          subSource: "GW-1",
          title: "Month Alert (15d ago)",
          description: "Triggered 15 days ago",
          timestamp: "15 days ago",
          createdAt: new Date(now - 15 * 24 * 60 * 60 * 1000).toISOString(),
          status: "ACK",
        },
        {
          id: "alert-quarter-60d",
          severity: "WARNING",
          sourceType: "SERVER",
          source: "Server 1",
          subSource: "SRV-1",
          title: "Quarter Alert (60d ago)",
          description: "Triggered 60 days ago",
          timestamp: "60 days ago",
          createdAt: new Date(now - 60 * 24 * 60 * 60 * 1000).toISOString(),
          status: "RESOLVED",
        },
        {
          id: "alert-year-200d",
          severity: "CRITICAL",
          sourceType: "DATABASE",
          source: "DB 1",
          subSource: "DB-1",
          title: "Old Alert (200d ago)",
          description: "Triggered 200 days ago",
          timestamp: "200 days ago",
          createdAt: new Date(now - 200 * 24 * 60 * 60 * 1000).toISOString(),
          status: "RESOLVED",
        },
        {
          id: "alert-ancient-500d",
          severity: "INFO",
          sourceType: "NETWORK",
          source: "Net 1",
          subSource: "NET-1",
          title: "Ancient Alert (500d ago)",
          description: "Triggered 500 days ago",
          timestamp: "500 days ago",
          createdAt: new Date(now - 500 * 24 * 60 * 60 * 1000).toISOString(),
          status: "RESOLVED",
        },
      ];

      // 24H: only alert-recent-2h
      const res24h = applyClientFilter(mockAlerts, { timeRange: "24h" });
      expect(res24h.map((a) => a.id)).toEqual(["alert-recent-2h"]);

      // 7D: alert-recent-2h + alert-mid-3d
      const res7d = applyClientFilter(mockAlerts, { timeRange: "7d" });
      expect(res7d.map((a) => a.id)).toEqual([
        "alert-recent-2h",
        "alert-mid-3d",
      ]);

      // 30D: 2h, 3d, 15d
      const res30d = applyClientFilter(mockAlerts, { timeRange: "30d" });
      expect(res30d.map((a) => a.id)).toEqual([
        "alert-recent-2h",
        "alert-mid-3d",
        "alert-month-15d",
      ]);

      // 90D: 2h, 3d, 15d, 60d
      const res90d = applyClientFilter(mockAlerts, { timeRange: "90d" });
      expect(res90d.map((a) => a.id)).toEqual([
        "alert-recent-2h",
        "alert-mid-3d",
        "alert-month-15d",
        "alert-quarter-60d",
      ]);

      // 1Y: 2h, 3d, 15d, 60d, 200d (excludes 500d)
      const res1y = applyClientFilter(mockAlerts, { timeRange: "1y" });
      expect(res1y.map((a) => a.id)).toEqual([
        "alert-recent-2h",
        "alert-mid-3d",
        "alert-month-15d",
        "alert-quarter-60d",
        "alert-year-200d",
      ]);

      // all: all 6 alerts
      const resAll = applyClientFilter(mockAlerts, { timeRange: "all" });
      expect(resAll).toHaveLength(6);
    });

    it("should accurately filter alerts by custom date range", () => {
      const mockAlerts: AlertItem[] = [
        {
          id: "alert-aug-10",
          severity: "CRITICAL",
          sourceType: "SMARTBIN",
          source: "Bin 1",
          subSource: "DEV-1",
          title: "Aug 10 Alert",
          description: "Aug 10 event",
          timestamp: "Aug 10",
          createdAt: "2026-08-10T14:30:00.000Z",
          status: "NEW",
        },
        {
          id: "alert-aug-20",
          severity: "WARNING",
          sourceType: "SMARTBIN",
          source: "Bin 2",
          subSource: "DEV-2",
          title: "Aug 20 Alert",
          description: "Aug 20 event",
          timestamp: "Aug 20",
          createdAt: "2026-08-20T08:00:00.000Z",
          status: "ACK",
        },
        {
          id: "alert-sep-05",
          severity: "INFO",
          sourceType: "GATEWAY",
          source: "GW 1",
          subSource: "GW-1",
          title: "Sep 05 Alert",
          description: "Sep 05 event",
          timestamp: "Sep 05",
          createdAt: "2026-09-05T12:00:00.000Z",
          status: "RESOLVED",
        },
      ];

      // Custom range: 2026-08-01 to 2026-08-25 -> should include Aug 10 and Aug 20
      const resCustom = applyClientFilter(mockAlerts, {
        timeRange: "custom",
        startDate: "2026-08-01",
        endDate: "2026-08-25",
      });
      expect(resCustom.map((a) => a.id)).toEqual([
        "alert-aug-10",
        "alert-aug-20",
      ]);

      // Custom range: 2026-09-01 onwards
      const resCustomStartOnly = applyClientFilter(mockAlerts, {
        timeRange: "custom",
        startDate: "2026-09-01",
      });
      expect(resCustomStartOnly.map((a) => a.id)).toEqual(["alert-sep-05"]);

      // Custom range: up to 2026-08-15
      const resCustomEndOnly = applyClientFilter(mockAlerts, {
        timeRange: "custom",
        endDate: "2026-08-15",
      });
      expect(resCustomEndOnly.map((a) => a.id)).toEqual(["alert-aug-10"]);
    });

    it("should handle alerts with missing or invalid timestamps gracefully", () => {
      const mockAlerts: AlertItem[] = [
        {
          id: "alert-no-date",
          severity: "CRITICAL",
          sourceType: "SMARTBIN",
          source: "Bin 1",
          subSource: "DEV-1",
          title: "No Date Alert",
          description: "No date event",
          timestamp: "unknown",
          createdAt: "",
          status: "NEW",
        },
      ];

      const res = applyClientFilter(mockAlerts, { timeRange: "24h" });
      expect(res).toHaveLength(1);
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
