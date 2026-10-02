import { describe, it, expect } from "vitest";
import { BinStatusEnum, SmartBinRecord } from "@/services/bin.service";
import { BinUpdatedPayload } from "@/services/websocket.service";
import { MapBin } from "@/services/dashboard.service";
import {
  recomputeOperationalStatus,
  deriveOperationalStatus,
  deriveMapBinStatus,
  formatRelativeTime,
  getStatusBadgeStyle,
  getFillLevelColor,
  getBatteryIconStyle,
  mergeSocketEventsIntoSnapshot,
  queueSocketEvent,
  mergeMapSocketEventsIntoSnapshot,
} from "./binUtils";

describe("binUtils Unit Tests", () => {
  describe("recomputeOperationalStatus", () => {
    it("returns OFFLINE if status is missing or offline", () => {
      const bin1 = {
        id: "1",
        name: "BIN-001",
      } as unknown as SmartBinRecord;
      expect(recomputeOperationalStatus(bin1)).toBe(BinStatusEnum.OFFLINE);

      const bin2 = {
        id: "2",
        name: "BIN-002",
        status: { status: BinStatusEnum.OFFLINE, fillLevelPct: 50 },
      } as unknown as SmartBinRecord;
      expect(recomputeOperationalStatus(bin2)).toBe(BinStatusEnum.OFFLINE);

      const bin3 = {
        id: "3",
        name: "BIN-003",
        status: { status: BinStatusEnum.AVAILABLE, fillLevelPct: null },
      } as unknown as SmartBinRecord;
      expect(recomputeOperationalStatus(bin3)).toBe(BinStatusEnum.OFFLINE);
    });

    it("returns FULL if fill level exceeds critical threshold", () => {
      const bin = {
        id: "1",
        name: "BIN-001",
        criticalThreshold: 90,
        warningThreshold: 80,
        status: { status: BinStatusEnum.AVAILABLE, fillLevelPct: 95 },
      } as unknown as SmartBinRecord;
      expect(recomputeOperationalStatus(bin)).toBe(BinStatusEnum.FULL);
    });

    it("returns WARNING if fill level exceeds warning threshold", () => {
      const bin = {
        id: "1",
        name: "BIN-001",
        criticalThreshold: 90,
        warningThreshold: 80,
        status: { status: BinStatusEnum.AVAILABLE, fillLevelPct: 85 },
      } as unknown as SmartBinRecord;
      expect(recomputeOperationalStatus(bin)).toBe(BinStatusEnum.WARNING);
    });

    it("returns AVAILABLE if fill level is below warning threshold", () => {
      const bin = {
        id: "1",
        name: "BIN-001",
        criticalThreshold: 90,
        warningThreshold: 80,
        status: { status: BinStatusEnum.AVAILABLE, fillLevelPct: 40 },
      } as unknown as SmartBinRecord;
      expect(recomputeOperationalStatus(bin)).toBe(BinStatusEnum.AVAILABLE);
    });

    it("uses default thresholds when not provided", () => {
      const fullBin = {
        id: "1",
        name: "BIN-001",
        status: { status: BinStatusEnum.AVAILABLE, fillLevelPct: 92 },
      } as unknown as SmartBinRecord;
      expect(recomputeOperationalStatus(fullBin)).toBe(BinStatusEnum.FULL);

      const warningBin = {
        id: "2",
        name: "BIN-002",
        status: { status: BinStatusEnum.AVAILABLE, fillLevelPct: 82 },
      } as unknown as SmartBinRecord;
      expect(recomputeOperationalStatus(warningBin)).toBe(
        BinStatusEnum.WARNING,
      );
    });
  });

  describe("deriveOperationalStatus", () => {
    it("respects MAINTENANCE status regardless of fill level", () => {
      const maintBin = {
        id: "1",
        name: "BIN-001",
        status: { status: BinStatusEnum.MAINTENANCE, fillLevelPct: 95 },
      } as unknown as SmartBinRecord;
      expect(deriveOperationalStatus(maintBin)).toBe(BinStatusEnum.MAINTENANCE);
    });

    it("respects OFFLINE status or missing status", () => {
      const offlineBin = {
        id: "2",
        name: "BIN-002",
        status: { status: BinStatusEnum.OFFLINE, fillLevelPct: 95 },
      } as unknown as SmartBinRecord;
      expect(deriveOperationalStatus(offlineBin)).toBe(BinStatusEnum.OFFLINE);

      const noStatusBin = {
        id: "3",
        name: "BIN-003",
      } as unknown as SmartBinRecord;
      expect(deriveOperationalStatus(noStatusBin)).toBe(BinStatusEnum.OFFLINE);
    });

    it("returns the raw status when fill level is missing", () => {
      const bin = {
        id: "7",
        name: "BIN-007",
        status: { status: BinStatusEnum.WARNING, fillLevelPct: null },
      } as unknown as SmartBinRecord;
      expect(deriveOperationalStatus(bin)).toBe(BinStatusEnum.WARNING);
    });

    it("promotes AVAILABLE to FULL when fill exceeds critical threshold", () => {
      const bin = {
        id: "4",
        name: "BIN-004",
        criticalThreshold: 90,
        warningThreshold: 80,
        status: { status: BinStatusEnum.AVAILABLE, fillLevelPct: 93 },
      } as unknown as SmartBinRecord;
      expect(deriveOperationalStatus(bin)).toBe(BinStatusEnum.FULL);
    });

    it("promotes AVAILABLE to WARNING when fill exceeds warning threshold", () => {
      const bin = {
        id: "5",
        name: "BIN-005",
        criticalThreshold: 90,
        warningThreshold: 80,
        status: { status: BinStatusEnum.AVAILABLE, fillLevelPct: 83 },
      } as unknown as SmartBinRecord;
      expect(deriveOperationalStatus(bin)).toBe(BinStatusEnum.WARNING);
    });

    it("uses default thresholds when not provided", () => {
      const fullBin = {
        id: "8",
        name: "BIN-008",
        status: { status: BinStatusEnum.AVAILABLE, fillLevelPct: 92 },
      } as unknown as SmartBinRecord;
      expect(deriveOperationalStatus(fullBin)).toBe(BinStatusEnum.FULL);

      const warningBin = {
        id: "9",
        name: "BIN-009",
        status: { status: BinStatusEnum.AVAILABLE, fillLevelPct: 82 },
      } as unknown as SmartBinRecord;
      expect(deriveOperationalStatus(warningBin)).toBe(BinStatusEnum.WARNING);
    });

    it("returns AVAILABLE when fill level is normal and telemetry is fresh", () => {
      const freshTime = new Date(Date.now() - 5 * 60 * 1000).toISOString();
      const bin = {
        id: "6",
        name: "BIN-006",
        criticalThreshold: 90,
        warningThreshold: 80,
        status: {
          status: BinStatusEnum.AVAILABLE,
          fillLevelPct: 35,
          recordedAt: freshTime,
        },
      } as unknown as SmartBinRecord;
      expect(deriveOperationalStatus(bin)).toBe(BinStatusEnum.AVAILABLE);
    });

    it("evaluates telemetry staleness: transitions AVAILABLE to WARNING when inactive >= 15 mins", () => {
      const fifteenMinsAgo = new Date(
        Date.now() - 16 * 60 * 1000,
      ).toISOString();
      const bin = {
        id: "stale-warn",
        name: "BIN-STALE-WARN",
        status: {
          status: BinStatusEnum.AVAILABLE,
          fillLevelPct: 20,
          recordedAt: fifteenMinsAgo,
        },
      } as unknown as SmartBinRecord;
      expect(deriveOperationalStatus(bin)).toBe(BinStatusEnum.WARNING);
    });

    it("evaluates telemetry staleness: transitions to OFFLINE when inactive >= 30 mins", () => {
      const thirtyOneMinsAgo = new Date(
        Date.now() - 31 * 60 * 1000,
      ).toISOString();
      const bin = {
        id: "stale-offline",
        name: "BIN-STALE-OFFLINE",
        status: {
          status: BinStatusEnum.AVAILABLE,
          fillLevelPct: 20,
          recordedAt: thirtyOneMinsAgo,
        },
      } as unknown as SmartBinRecord;
      expect(deriveOperationalStatus(bin)).toBe(BinStatusEnum.OFFLINE);
    });
  });

  describe("formatRelativeTime", () => {
    it("handles null or empty date strings", () => {
      expect(formatRelativeTime(null)).toBe("No heartbeat");
      expect(formatRelativeTime(undefined)).toBe("No heartbeat");
      expect(formatRelativeTime("")).toBe("No heartbeat");
      expect(formatRelativeTime("invalid-date")).toBe("Unknown");
    });

    it("returns relative strings for different time ranges", () => {
      const now = Date.now();
      expect(formatRelativeTime(new Date(now - 10 * 1000).toISOString())).toBe(
        "Just now",
      );
      expect(formatRelativeTime(new Date(now - 60 * 1000).toISOString())).toBe(
        "1 min ago",
      );
      expect(
        formatRelativeTime(new Date(now - 5 * 60 * 1000).toISOString()),
      ).toBe("5 mins ago");
      expect(
        formatRelativeTime(new Date(now - 60 * 60 * 1000).toISOString()),
      ).toBe("1 hr ago");
      expect(
        formatRelativeTime(new Date(now - 3 * 60 * 60 * 1000).toISOString()),
      ).toBe("3 hrs ago");
      expect(
        formatRelativeTime(new Date(now - 25 * 60 * 60 * 1000).toISOString()),
      ).toBe("1 day ago");
      expect(
        formatRelativeTime(new Date(now - 72 * 60 * 60 * 1000).toISOString()),
      ).toBe("3 days ago");
    });
  });

  describe("getStatusBadgeStyle", () => {
    it("returns correct style for AVAILABLE and 'Online' / 'online'", () => {
      const style1 = getStatusBadgeStyle(BinStatusEnum.AVAILABLE);
      expect(style1.label).toBe("Online");
      expect(style1.dotColor).toContain("emerald");

      const style2 = getStatusBadgeStyle("Online");
      expect(style2.label).toBe("Online");

      const style3 = getStatusBadgeStyle("online");
      expect(style3.label).toBe("Online");
    });

    it("returns correct style for WARNING", () => {
      const style = getStatusBadgeStyle(BinStatusEnum.WARNING);
      expect(style.label).toBe("Warning");
      expect(style.dotColor).toContain("amber");
    });

    it("returns correct style for FULL", () => {
      const style = getStatusBadgeStyle(BinStatusEnum.FULL);
      expect(style.label).toBe("Critical (Full)");
      expect(style.dotColor).toContain("rose");
    });

    it("returns correct style for MAINTENANCE and 'Maintenance'", () => {
      const style1 = getStatusBadgeStyle(BinStatusEnum.MAINTENANCE);
      expect(style1.label).toBe("Maintenance");
      expect(style1.dotColor).toContain("purple");

      const style2 = getStatusBadgeStyle("Maintenance");
      expect(style2.label).toBe("Maintenance");
    });

    it("returns correct style for OFFLINE, 'Offline' and fallback default", () => {
      const style1 = getStatusBadgeStyle(BinStatusEnum.OFFLINE);
      expect(style1.label).toBe("Offline");
      expect(style1.dotColor).toContain("zinc");

      const style2 = getStatusBadgeStyle("Offline");
      expect(style2.label).toBe("Offline");

      const style3 = getStatusBadgeStyle("unknown-status");
      expect(style3.label).toBe("Offline");
    });
  });

  describe("getFillLevelColor", () => {
    it("returns rose style for 90% and above", () => {
      expect(getFillLevelColor(95).barClass).toContain("rose");
      expect(getFillLevelColor(90).barClass).toContain("rose");
    });

    it("returns amber style for 70% to 89%", () => {
      expect(getFillLevelColor(75).barClass).toContain("amber");
      expect(getFillLevelColor(70).barClass).toContain("amber");
    });

    it("returns emerald style for below 70%", () => {
      expect(getFillLevelColor(50).barClass).toContain("emerald");
      expect(getFillLevelColor(0).barClass).toContain("emerald");
    });
  });

  describe("getBatteryIconStyle", () => {
    it("returns correct styles based on battery level", () => {
      expect(getBatteryIconStyle(null).colorClass).toContain("zinc");
      expect(getBatteryIconStyle(undefined).colorClass).toContain("zinc");
      expect(getBatteryIconStyle(15).colorClass).toContain("rose");
      expect(getBatteryIconStyle(20).colorClass).toContain("rose");
      expect(getBatteryIconStyle(40).colorClass).toContain("amber");
      expect(getBatteryIconStyle(50).colorClass).toContain("amber");
      expect(getBatteryIconStyle(80).colorClass).toContain("emerald");
    });
  });

  describe("deriveMapBinStatus", () => {
    it("returns 'offline' for empty status, missing status, or explicit 'offline'", () => {
      expect(deriveMapBinStatus({ status: null })).toBe("offline");
      expect(deriveMapBinStatus({ status: "" })).toBe("offline");
      expect(deriveMapBinStatus({ status: "offline" })).toBe("offline");
      expect(deriveMapBinStatus({ status: "no_signal" })).toBe("offline");
    });

    it("returns 'unprovisioned' for unprovisioned, pending, or not_provisioned", () => {
      expect(deriveMapBinStatus({ status: "unprovisioned" })).toBe(
        "unprovisioned",
      );
      expect(deriveMapBinStatus({ status: "pending" })).toBe("unprovisioned");
      expect(deriveMapBinStatus({ status: "not_provisioned" })).toBe(
        "unprovisioned",
      );
    });

    it("evaluates telemetry staleness: transitions AVAILABLE to 'warning' when inactive >= 15 mins", () => {
      const now = Date.now();
      const sixteenMinsAgo = new Date(now - 16 * 60 * 1000).toISOString();
      const result = deriveMapBinStatus(
        {
          status: "available",
          recordedAt: sixteenMinsAgo,
          fillLevelPct: 30,
        },
        now,
      );
      expect(result).toBe("warning");
    });

    it("evaluates telemetry staleness: transitions to 'offline' when inactive >= 30 mins", () => {
      const now = Date.now();
      const thirtyFiveMinsAgo = new Date(now - 35 * 60 * 1000).toISOString();
      const result = deriveMapBinStatus(
        {
          status: "available",
          recordedAt: thirtyFiveMinsAgo,
          fillLevelPct: 30,
        },
        now,
      );
      expect(result).toBe("offline");
    });

    it("returns 'full' when fillLevelPct >= 90", () => {
      const now = Date.now();
      const freshTime = new Date(now - 2 * 60 * 1000).toISOString();
      expect(
        deriveMapBinStatus(
          {
            status: "available",
            recordedAt: freshTime,
            fillLevelPct: 92,
          },
          now,
        ),
      ).toBe("full");
    });

    it("returns 'warning' when fillLevelPct >= 80", () => {
      const now = Date.now();
      const freshTime = new Date(now - 2 * 60 * 1000).toISOString();
      expect(
        deriveMapBinStatus(
          {
            status: "available",
            recordedAt: freshTime,
            fillLevelPct: 83,
          },
          now,
        ),
      ).toBe("warning");
    });

    it("returns 'available' when fresh and fill level is below warning threshold", () => {
      const now = Date.now();
      const freshTime = new Date(now - 2 * 60 * 1000).toISOString();
      expect(
        deriveMapBinStatus(
          {
            status: "available",
            recordedAt: freshTime,
            fillLevelPct: 45,
          },
          now,
        ),
      ).toBe("available");
    });

    // ── Maintenance regression tests (Finding 1) ──────────────────────────────
    it("returns 'maintenance' for backend status 'maintenance'", () => {
      expect(deriveMapBinStatus({ status: "maintenance" })).toBe("maintenance");
    });

    it("returns 'maintenance' for backend status 'disabled'", () => {
      expect(deriveMapBinStatus({ status: "disabled" })).toBe("maintenance");
    });

    it("returns 'maintenance' for backend status 'inactive'", () => {
      expect(deriveMapBinStatus({ status: "inactive" })).toBe("maintenance");
    });

    it("returns 'maintenance' for backend status 'under_repair'", () => {
      expect(deriveMapBinStatus({ status: "under_repair" })).toBe(
        "maintenance",
      );
    });

    it("never returns 'available' for a maintenance/disabled/inactive/under_repair bin regardless of fill level", () => {
      const now = Date.now();
      const freshTime = new Date(now - 1 * 60 * 1000).toISOString();
      for (const s of ["maintenance", "disabled", "inactive", "under_repair"]) {
        const result = deriveMapBinStatus(
          { status: s, recordedAt: freshTime, fillLevelPct: 10 },
          now,
        );
        expect(result).not.toBe("available");
        expect(result).toBe("maintenance");
      }
    });

    it("handles mixed-case maintenance statuses correctly", () => {
      expect(deriveMapBinStatus({ status: "Maintenance" })).toBe("maintenance");
      expect(deriveMapBinStatus({ status: "DISABLED" })).toBe("maintenance");
      expect(deriveMapBinStatus({ status: "Inactive" })).toBe("maintenance");
      expect(deriveMapBinStatus({ status: "Under_Repair" })).toBe(
        "maintenance",
      );
    });
  });

  // ---------------------------------------------------------------------------
  // mergeSocketEventsIntoSnapshot — regression tests for Finding 1
  // (telemetry overwrite race during a dashboard reload / filter change)
  // ---------------------------------------------------------------------------
  describe("mergeSocketEventsIntoSnapshot", () => {
    /** Minimal SmartBinRecord factory */
    const makeBin = (
      id: string,
      fillLevelPct: number,
      recordedAt: string,
    ): SmartBinRecord =>
      ({
        id,
        name: `BIN-${id}`,
        deviceEui: `EUI-${id}`,
        status: {
          id: `status-${id}`,
          binId: id,
          status: BinStatusEnum.AVAILABLE,
          fillLevelPct,
          recordedAt,
          batteryPct: 80,
          rssi: null,
          snr: null,
          lastCollectedAt: null,
        },
      }) as unknown as SmartBinRecord;

    it("returns the snapshot unchanged when the queue is empty", () => {
      const bins = [
        makeBin("1", 30, new Date(Date.now() - 60_000).toISOString()),
      ];
      const queue = new Map<string, BinUpdatedPayload>();
      const result = mergeSocketEventsIntoSnapshot(bins, queue);
      expect(result).toBe(bins); // same reference — no copy made
    });

    it(
      "applies a WS event that arrived during a filter-change reload " +
        "(newer telemetry must win over stale HTTP snapshot)",
      () => {
        const httpRecordedAt = new Date(Date.now() - 30_000).toISOString(); // 30 s old
        const wsRecordedAt = new Date(Date.now() - 5_000).toISOString(); // 5 s old — fresher

        const bins = [makeBin("bin-1", 20, httpRecordedAt)];

        // Simulate a bin:updated event buffered while the re-fetch was in-flight
        const queue = new Map<string, BinUpdatedPayload>([
          [
            "bin-1",
            {
              binId: "bin-1",
              fillLevelPct: 75,
              batteryPct: 60,
              status: BinStatusEnum.WARNING,
              recordedAt: wsRecordedAt,
            } as BinUpdatedPayload,
          ],
        ]);

        const result = mergeSocketEventsIntoSnapshot(bins, queue);

        // The newer socket telemetry must be applied
        expect(result[0].status?.fillLevelPct).toBe(75);
        expect(result[0].status?.batteryPct).toBe(60);
        expect(result[0].status?.status).toBe(BinStatusEnum.WARNING);
        expect(result[0].status?.recordedAt).toBe(wsRecordedAt);

        // Queue must be cleared so the next snapshot starts clean
        expect(queue.size).toBe(0);
      },
    );

    it(
      "does NOT apply a WS event whose recordedAt pre-dates the HTTP snapshot " +
        "(stale event must be discarded, not overwrite fresher HTTP data)",
      () => {
        const httpRecordedAt = new Date(Date.now() - 5_000).toISOString(); // 5 s old — fresher
        const wsRecordedAt = new Date(Date.now() - 60_000).toISOString(); // 60 s old — stale

        const bins = [makeBin("bin-2", 45, httpRecordedAt)];

        const queue = new Map<string, BinUpdatedPayload>([
          [
            "bin-2",
            {
              binId: "bin-2",
              fillLevelPct: 95, // would incorrectly mark as full
              batteryPct: 10,
              status: BinStatusEnum.FULL,
              recordedAt: wsRecordedAt,
            } as BinUpdatedPayload,
          ],
        ]);

        const result = mergeSocketEventsIntoSnapshot(bins, queue);

        // The stale socket event must NOT overwrite the fresher HTTP snapshot
        expect(result[0].status?.fillLevelPct).toBe(45);
        expect(result[0].status?.status).toBe(BinStatusEnum.AVAILABLE);

        // Queue is still cleared
        expect(queue.size).toBe(0);
      },
    );

    it(
      "retains the newest event and applies it when two out-of-order events arrive during one reload " +
        "(Finding 1 regression test: delayed older event must not overwrite newer buffered event)",
      () => {
        const tBase = new Date(Date.now() - 30_000).toISOString(); // 30 s ago (HTTP snapshot)
        const tNewer = new Date(Date.now() - 5_000).toISOString(); // 5 s ago (fresher event)
        const tOlder = new Date(Date.now() - 15_000).toISOString(); // 15 s ago (delayed out-of-order event)

        const bins = [makeBin("bin-race", 20, tBase)];
        const queue = new Map<string, BinUpdatedPayload>();

        // Event 1 (newer telemetry) arrives first during reload
        const newerEvent: BinUpdatedPayload = {
          binId: "bin-race",
          fillLevelPct: 88,
          batteryPct: 92,
          status: BinStatusEnum.FULL,
          recordedAt: tNewer,
        };
        queueSocketEvent(queue, newerEvent);

        // Event 2 (delayed older telemetry) arrives second during the same reload
        const olderDelayedEvent: BinUpdatedPayload = {
          binId: "bin-race",
          fillLevelPct: 35,
          batteryPct: 90,
          status: BinStatusEnum.AVAILABLE,
          recordedAt: tOlder,
        };
        queueSocketEvent(queue, olderDelayedEvent);

        // Queue must have retained the newer event, not been overwritten by the older delayed event
        expect(queue.get("bin-race")?.fillLevelPct).toBe(88);
        expect(queue.get("bin-race")?.recordedAt).toBe(tNewer);

        // Now snapshot resolves and merges the queue
        const result = mergeSocketEventsIntoSnapshot(bins, queue);

        // Newer telemetry (88% FULL) must be applied, preventing regression to (35% AVAILABLE)
        expect(result[0].status?.fillLevelPct).toBe(88);
        expect(result[0].status?.status).toBe(BinStatusEnum.FULL);
        expect(result[0].status?.recordedAt).toBe(tNewer);
        expect(queue.size).toBe(0);
      },
    );
  });

  describe("queueSocketEvent Unit Tests", () => {
    it("buffers an event into an empty queue", () => {
      const queue = new Map<string, BinUpdatedPayload>();
      const event: BinUpdatedPayload = {
        binId: "bin-100",
        fillLevelPct: 50,
        batteryPct: 80,
        status: BinStatusEnum.AVAILABLE,
        recordedAt: new Date().toISOString(),
      };
      queueSocketEvent(queue, event);
      expect(queue.get("bin-100")).toEqual(event);
    });

    it("replaces an older event with a newer event for the same bin", () => {
      const queue = new Map<string, BinUpdatedPayload>();
      const olderTime = new Date(Date.now() - 10_000).toISOString();
      const newerTime = new Date().toISOString();

      const olderEvent: BinUpdatedPayload = {
        binId: "bin-101",
        fillLevelPct: 20,
        status: BinStatusEnum.AVAILABLE,
        recordedAt: olderTime,
      };
      const newerEvent: BinUpdatedPayload = {
        binId: "bin-101",
        fillLevelPct: 90,
        status: BinStatusEnum.FULL,
        recordedAt: newerTime,
      };

      queueSocketEvent(queue, olderEvent);
      queueSocketEvent(queue, newerEvent);

      expect(queue.get("bin-101")?.fillLevelPct).toBe(90);
      expect(queue.get("bin-101")?.status).toBe(BinStatusEnum.FULL);
      expect(queue.get("bin-101")?.recordedAt).toBe(newerTime);
    });

    it("does NOT replace a newer event with an older delayed event (out-of-order)", () => {
      const queue = new Map<string, BinUpdatedPayload>();
      const newerTime = new Date().toISOString();
      const olderTime = new Date(Date.now() - 20_000).toISOString();

      const newerEvent: BinUpdatedPayload = {
        binId: "bin-102",
        fillLevelPct: 95,
        status: BinStatusEnum.FULL,
        recordedAt: newerTime,
      };
      const olderEvent: BinUpdatedPayload = {
        binId: "bin-102",
        fillLevelPct: 15,
        status: BinStatusEnum.AVAILABLE,
        recordedAt: olderTime,
      };

      queueSocketEvent(queue, newerEvent);
      queueSocketEvent(queue, olderEvent); // delayed arrival

      expect(queue.get("bin-102")?.fillLevelPct).toBe(95);
      expect(queue.get("bin-102")?.status).toBe(BinStatusEnum.FULL);
      expect(queue.get("bin-102")?.recordedAt).toBe(newerTime);
    });

    it("rejects replacing a valid event with an event containing an invalid date string", () => {
      const queue = new Map<string, BinUpdatedPayload>();
      const validEvent: BinUpdatedPayload = {
        binId: "bin-103",
        fillLevelPct: 60,
        status: BinStatusEnum.WARNING,
        recordedAt: new Date().toISOString(),
      };
      const invalidEvent: BinUpdatedPayload = {
        binId: "bin-103",
        fillLevelPct: 10,
        status: BinStatusEnum.AVAILABLE,
        recordedAt: "not-a-valid-date",
      };

      queueSocketEvent(queue, validEvent);
      queueSocketEvent(queue, invalidEvent);

      expect(queue.get("bin-103")?.fillLevelPct).toBe(60);
    });

    it("ignores payloads without binId", () => {
      const queue = new Map<string, BinUpdatedPayload>();
      queueSocketEvent(queue, {} as unknown as BinUpdatedPayload);
      expect(queue.size).toBe(0);
    });
  });

  describe("mergeMapSocketEventsIntoSnapshot Unit Tests", () => {
    const makeMapBin = (
      id: string,
      fillLevelPct: number,
      recordedAt: string,
    ): MapBin => ({
      id,
      deviceEui: `EUI-${id}`,
      name: `Bin ${id}`,
      locationName: `Location ${id}`,
      latitude: 11.55,
      longitude: 104.92,
      fillLevelPct,
      batteryPct: 85,
      status: "available",
      recordedAt,
    });

    it("returns snapshot unchanged when queue is empty", () => {
      const bins = [makeMapBin("map-1", 30, new Date().toISOString())];
      const queue = new Map<string, BinUpdatedPayload>();
      const result = mergeMapSocketEventsIntoSnapshot(bins, queue);
      expect(result).toBe(bins);
    });

    it("merges newer telemetry into MapBin snapshot and clears queue", () => {
      const httpTime = new Date(Date.now() - 30_000).toISOString();
      const wsTime = new Date(Date.now() - 2_000).toISOString();
      const bins = [makeMapBin("map-2", 40, httpTime)];
      const queue = new Map<string, BinUpdatedPayload>([
        [
          "map-2",
          {
            binId: "map-2",
            fillLevelPct: 92,
            batteryPct: 50,
            status: "full",
            recordedAt: wsTime,
          },
        ],
      ]);

      const result = mergeMapSocketEventsIntoSnapshot(bins, queue);
      expect(result[0].fillLevelPct).toBe(92);
      expect(result[0].batteryPct).toBe(50);
      expect(result[0].status).toBe("full");
      expect(result[0].recordedAt).toBe(wsTime);
      expect(queue.size).toBe(0);
    });

    it("does NOT apply stale event that pre-dates MapBin snapshot", () => {
      const httpTime = new Date(Date.now() - 5_000).toISOString();
      const wsTime = new Date(Date.now() - 40_000).toISOString();
      const bins = [makeMapBin("map-3", 50, httpTime)];
      const queue = new Map<string, BinUpdatedPayload>([
        [
          "map-3",
          {
            binId: "map-3",
            fillLevelPct: 10,
            batteryPct: 20,
            status: "offline",
            recordedAt: wsTime,
          },
        ],
      ]);

      const result = mergeMapSocketEventsIntoSnapshot(bins, queue);
      expect(result[0].fillLevelPct).toBe(50);
      expect(result[0].status).toBe("available");
      expect(queue.size).toBe(0);
    });

    it("applies freshest event when out-of-order events are queued and merged into MapBin", () => {
      const httpTime = new Date(Date.now() - 60_000).toISOString();
      const tNewer = new Date(Date.now() - 5_000).toISOString();
      const tOlder = new Date(Date.now() - 20_000).toISOString();

      const bins = [makeMapBin("map-race", 25, httpTime)];
      const queue = new Map<string, BinUpdatedPayload>();

      queueSocketEvent(queue, {
        binId: "map-race",
        fillLevelPct: 95,
        batteryPct: 70,
        status: "full",
        recordedAt: tNewer,
      });

      queueSocketEvent(queue, {
        binId: "map-race",
        fillLevelPct: 30,
        batteryPct: 90,
        status: "available",
        recordedAt: tOlder,
      });

      const result = mergeMapSocketEventsIntoSnapshot(bins, queue);
      expect(result[0].fillLevelPct).toBe(95);
      expect(result[0].status).toBe("full");
      expect(result[0].recordedAt).toBe(tNewer);
      expect(queue.size).toBe(0);
    });
  });
});
