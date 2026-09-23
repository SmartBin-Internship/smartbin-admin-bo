// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import {
  getDismissedAlertsStorageKey,
  cleanupLegacyDismissedAlerts,
  loadScopedDismissedAlertIds,
  saveScopedDismissedAlert,
  clearScopedDismissedAlerts,
  restoreScopedDismissedAlert,
  LEGACY_DISMISSED_ALERTS_KEY,
} from "./alertDismissal.utils";

describe("alertDismissal.utils", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.useRealTimers();
  });

  afterEach(() => {
    window.localStorage.clear();
    vi.useRealTimers();
  });

  describe("getDismissedAlertsStorageKey", () => {
    it("scopes by userId and normalized district", () => {
      expect(getDismissedAlertsStorageKey("user-123", "Khan Chamkarmon")).toBe(
        "smartbin_dismissed_alerts:user-123:khan_chamkarmon",
      );
    });

    it("falls back to all when district is missing or empty", () => {
      expect(getDismissedAlertsStorageKey("user-123", null)).toBe(
        "smartbin_dismissed_alerts:user-123:all",
      );
      expect(getDismissedAlertsStorageKey("user-123", "   ")).toBe(
        "smartbin_dismissed_alerts:user-123:all",
      );
    });

    it("handles missing user by using anonymous", () => {
      expect(getDismissedAlertsStorageKey(null, "Khan Prampir Meakkakra")).toBe(
        "smartbin_dismissed_alerts:anonymous:khan_prampir_meakkakra",
      );
    });
  });

  describe("cleanupLegacyDismissedAlerts", () => {
    it("removes legacy global dismissal key from localStorage", () => {
      window.localStorage.setItem(
        LEGACY_DISMISSED_ALERTS_KEY,
        JSON.stringify(["alt-1", "alt-2"]),
      );
      cleanupLegacyDismissedAlerts();
      expect(
        window.localStorage.getItem(LEGACY_DISMISSED_ALERTS_KEY),
      ).toBeNull();
    });
  });

  describe("loadScopedDismissedAlertIds", () => {
    it("returns empty set when userId is not provided", () => {
      const key = getDismissedAlertsStorageKey("anon", "all");
      window.localStorage.setItem(
        key,
        JSON.stringify({ "alert-1": Date.now() }),
      );

      expect(loadScopedDismissedAlertIds(null, "all")).toEqual(new Set());
      expect(loadScopedDismissedAlertIds("", "all")).toEqual(new Set());
    });

    it("loads unexpired alerts scoped to the specific user and district", () => {
      const now = 1000000;
      vi.useFakeTimers();
      vi.setSystemTime(now);

      const userAKey = getDismissedAlertsStorageKey("user-A", "Khan Doun Penh");
      const userBKey = getDismissedAlertsStorageKey(
        "user-B",
        "Khan Chamkarmon",
      );

      window.localStorage.setItem(userAKey, JSON.stringify({ "alert-A": now }));
      window.localStorage.setItem(userBKey, JSON.stringify({ "alert-B": now }));

      const loadedA = loadScopedDismissedAlertIds("user-A", "Khan Doun Penh");
      expect(loadedA.has("alert-A")).toBe(true);
      expect(loadedA.has("alert-B")).toBe(false);

      const loadedB = loadScopedDismissedAlertIds("user-B", "Khan Chamkarmon");
      expect(loadedB.has("alert-B")).toBe(true);
      expect(loadedB.has("alert-A")).toBe(false);
    });

    it("prunes expired alerts beyond TTL", () => {
      const now = 10000000;
      vi.useFakeTimers();
      vi.setSystemTime(now);

      const key = getDismissedAlertsStorageKey("user-1", "all");
      const ttl = 3600 * 1000; // 1 hour

      window.localStorage.setItem(
        key,
        JSON.stringify({
          "fresh-alert": now - 1000,
          "expired-alert": now - ttl - 100,
        }),
      );

      const result = loadScopedDismissedAlertIds("user-1", "all", ttl);
      expect(result.has("fresh-alert")).toBe(true);
      expect(result.has("expired-alert")).toBe(false);

      // Verify localStorage was updated without the expired alert
      const stored = JSON.parse(window.localStorage.getItem(key)!);
      expect(stored["fresh-alert"]).toBeDefined();
      expect(stored["expired-alert"]).toBeUndefined();
    });

    it("migrates legacy array format seamlessly", () => {
      const now = 5000000;
      vi.useFakeTimers();
      vi.setSystemTime(now);

      const key = getDismissedAlertsStorageKey("user-1", "all");
      window.localStorage.setItem(
        key,
        JSON.stringify(["legacy-1", "legacy-2"]),
      );

      const result = loadScopedDismissedAlertIds("user-1", "all");
      expect(result.has("legacy-1")).toBe(true);
      expect(result.has("legacy-2")).toBe(true);

      const stored = JSON.parse(window.localStorage.getItem(key)!);
      expect(stored["legacy-1"]).toBe(now);
      expect(stored["legacy-2"]).toBe(now);
    });

    it("removes legacy global key during loading", () => {
      window.localStorage.setItem(LEGACY_DISMISSED_ALERTS_KEY, "['old-id']");
      loadScopedDismissedAlertIds("user-1", "all");
      expect(
        window.localStorage.getItem(LEGACY_DISMISSED_ALERTS_KEY),
      ).toBeNull();
    });
  });

  describe("saveScopedDismissedAlert", () => {
    it("saves alert with current timestamp scoped to user and district", () => {
      const now = 8000000;
      vi.useFakeTimers();
      vi.setSystemTime(now);

      const result = saveScopedDismissedAlert(
        "alert-99",
        "user-admin",
        "Khan Doun Penh",
      );
      expect(result.has("alert-99")).toBe(true);

      const key = getDismissedAlertsStorageKey("user-admin", "Khan Doun Penh");
      const stored = JSON.parse(window.localStorage.getItem(key)!);
      expect(stored["alert-99"]).toBe(now);
    });

    it("returns single-item set and does not persist if user is not authenticated", () => {
      const result = saveScopedDismissedAlert("alert-temp", null, null);
      expect(result.has("alert-temp")).toBe(true);
      expect(window.localStorage.length).toBe(0);
    });

    it("appends to existing non-expired alerts and drops expired ones", () => {
      const now = 20000000;
      vi.useFakeTimers();
      vi.setSystemTime(now);

      const key = getDismissedAlertsStorageKey("user-1", "all");
      const ttl = 10000;

      window.localStorage.setItem(
        key,
        JSON.stringify({
          "existing-valid": now - 1000,
          "existing-expired": now - 20000,
        }),
      );

      const result = saveScopedDismissedAlert(
        "new-alert",
        "user-1",
        "all",
        ttl,
      );
      expect(result.has("existing-valid")).toBe(true);
      expect(result.has("new-alert")).toBe(true);
      expect(result.has("existing-expired")).toBe(false);

      const stored = JSON.parse(window.localStorage.getItem(key)!);
      expect(stored["existing-expired"]).toBeUndefined();
      expect(stored["new-alert"]).toBe(now);
    });
  });

  describe("clearScopedDismissedAlerts", () => {
    it("clears storage for that specific account and district only", () => {
      const keyA = getDismissedAlertsStorageKey("user-A", "district-1");
      const keyB = getDismissedAlertsStorageKey("user-B", "district-2");

      window.localStorage.setItem(keyA, JSON.stringify({ a: 1 }));
      window.localStorage.setItem(keyB, JSON.stringify({ b: 2 }));

      clearScopedDismissedAlerts("user-A", "district-1");

      expect(window.localStorage.getItem(keyA)).toBeNull();
      expect(window.localStorage.getItem(keyB)).not.toBeNull();
    });
  });

  describe("restoreScopedDismissedAlert", () => {
    it("removes a single alert from storage", () => {
      const key = getDismissedAlertsStorageKey("user-1", "all");
      window.localStorage.setItem(
        key,
        JSON.stringify({
          "alert-1": Date.now(),
          "alert-2": Date.now(),
        }),
      );

      const remaining = restoreScopedDismissedAlert("alert-1", "user-1", "all");
      expect(remaining.has("alert-1")).toBe(false);
      expect(remaining.has("alert-2")).toBe(true);

      const stored = JSON.parse(window.localStorage.getItem(key)!);
      expect(stored["alert-1"]).toBeUndefined();
      expect(stored["alert-2"]).toBeDefined();
    });
  });
});
