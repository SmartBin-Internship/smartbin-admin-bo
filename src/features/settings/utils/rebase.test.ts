import { describe, it, expect } from "vitest";
import {
  rebaseCategory,
  rebaseAllCategories,
  resolveCategoryConflicts,
} from "./rebase";
import { computeCategoryDiff } from "./validation";
import { DEFAULT_SETTINGS } from "@/services/settings.service";
import { SettingsCategoryMap } from "@/types/settings.types";

describe("Settings Rebase Logic (Three-Way Merge)", () => {
  const initialAuth = { ...DEFAULT_SETTINGS.authentication };

  it("rebases non-overlapping edits without reverting remote changes (Finding 1 scenario)", () => {
    // Initial baseline: passwordMinLength = 8, requireUppercase = true
    const baseline = {
      ...initialAuth,
      passwordMinLength: 8,
      requireUppercase: true,
    };

    // Admin A modifies passwordMinLength to 12 (working copy)
    const working = { ...baseline, passwordMinLength: 12 };

    // Admin B modifies requireUppercase to false on the server
    const server = { ...baseline, requireUppercase: false };

    const result = rebaseCategory("authentication", baseline, working, server);

    // No overlapping conflict
    expect(result.hasConflicts).toBe(false);
    expect(result.conflicts).toHaveLength(0);

    // Rebased working copy keeps Admin A's local edit AND receives Admin B's remote edit
    expect(result.rebasedWorking.passwordMinLength).toBe(12);
    expect(result.rebasedWorking.requireUppercase).toBe(false);

    // Rebased baseline reflects the latest server values
    expect(result.rebasedBaseline.passwordMinLength).toBe(8);
    expect(result.rebasedBaseline.requireUppercase).toBe(false);

    // Crucial check: computeCategoryDiff against the new baseline ONLY contains Admin A's local edit!
    const diff = computeCategoryDiff(
      result.rebasedBaseline,
      result.rebasedWorking,
    );
    expect(diff).toEqual({
      passwordMinLength: 12,
    });
    // Ensure requireUppercase is NOT in the diff, preventing silent reversion!
    expect(diff).not.toHaveProperty("requireUppercase");
  });

  it("detects overlapping conflict when both local and remote modify the same field to different values", () => {
    const baseline = { ...initialAuth, passwordMinLength: 8 };
    // Admin A set to 12
    const working = { ...baseline, passwordMinLength: 12 };
    // Admin B set to 10
    const server = { ...baseline, passwordMinLength: 10 };

    const result = rebaseCategory("authentication", baseline, working, server);

    expect(result.hasConflicts).toBe(true);
    expect(result.conflicts).toHaveLength(1);
    expect(result.conflicts[0]).toMatchObject({
      field: "passwordMinLength",
      fieldLabel: "Minimum Password Length",
      localValue: 12,
      serverValue: 10,
      baselineValue: 8,
    });

    // Local working copy is preserved pending conflict resolution
    expect(result.rebasedWorking.passwordMinLength).toBe(12);
  });

  it("does not report conflict when both local and remote changed to the exact same value", () => {
    const baseline = { ...initialAuth, requireUppercase: true };
    const working = { ...baseline, requireUppercase: false };
    const server = { ...baseline, requireUppercase: false };

    const result = rebaseCategory("authentication", baseline, working, server);

    expect(result.hasConflicts).toBe(false);
    expect(result.conflicts).toHaveLength(0);
    expect(result.rebasedWorking.requireUppercase).toBe(false);
    expect(result.rebasedBaseline.requireUppercase).toBe(false);

    // Diff is empty since both agree
    const diff = computeCategoryDiff(
      result.rebasedBaseline,
      result.rebasedWorking,
    );
    expect(Object.keys(diff)).toHaveLength(0);
  });

  it("resolves conflicts with accept_server by adopting server value and clearing diff", () => {
    const baseline = { ...initialAuth, passwordMinLength: 8 };
    const working = { ...baseline, passwordMinLength: 12 };
    const server = { ...baseline, passwordMinLength: 10 };

    const { conflicts } = rebaseCategory(
      "authentication",
      baseline,
      working,
      server,
    );

    const resolved = resolveCategoryConflicts(
      baseline,
      working,
      server,
      conflicts,
      "accept_server",
    );

    expect(resolved.rebasedWorking.passwordMinLength).toBe(10);
    expect(resolved.rebasedBaseline.passwordMinLength).toBe(10);

    const diff = computeCategoryDiff(
      resolved.rebasedBaseline,
      resolved.rebasedWorking,
    );
    expect(diff).not.toHaveProperty("passwordMinLength");
  });

  it("resolves conflicts with keep_local by preserving local value and setting baseline to server", () => {
    const baseline = { ...initialAuth, passwordMinLength: 8 };
    const working = { ...baseline, passwordMinLength: 12 };
    const server = { ...baseline, passwordMinLength: 10 };

    const { conflicts } = rebaseCategory(
      "authentication",
      baseline,
      working,
      server,
    );

    const resolved = resolveCategoryConflicts(
      baseline,
      working,
      server,
      conflicts,
      "keep_local",
    );

    // Working copy stays 12
    expect(resolved.rebasedWorking.passwordMinLength).toBe(12);
    // Baseline becomes 10 (server value)
    expect(resolved.rebasedBaseline.passwordMinLength).toBe(10);

    // Diff against baseline will send 12 to overwrite server 10
    const diff = computeCategoryDiff(
      resolved.rebasedBaseline,
      resolved.rebasedWorking,
    );
    expect(diff).toEqual({ passwordMinLength: 12 });
  });

  it("rebases across all categories properly", () => {
    const baseline: SettingsCategoryMap = JSON.parse(
      JSON.stringify(DEFAULT_SETTINGS),
    );
    const working: SettingsCategoryMap = JSON.parse(
      JSON.stringify(DEFAULT_SETTINGS),
    );
    const server: SettingsCategoryMap = JSON.parse(
      JSON.stringify(DEFAULT_SETTINGS),
    );

    // Local changes in notifications
    working.notifications.senderDisplayName = "My New Name";
    // Remote changes in notifications (non-overlapping)
    server.notifications.adminAlertDigest = false;

    // Remote changes in maintenance (untouched locally)
    server.maintenance.isMaintenanceMode = true;

    const result = rebaseAllCategories(baseline, working, server);

    expect(result.hasAnyConflicts).toBe(false);
    expect(result.rebasedWorking.notifications.senderDisplayName).toBe(
      "My New Name",
    );
    expect(result.rebasedWorking.notifications.adminAlertDigest).toBe(false);
    expect(result.rebasedWorking.maintenance.isMaintenanceMode).toBe(true);

    const notifDiff = computeCategoryDiff(
      result.rebasedBaseline.notifications,
      result.rebasedWorking.notifications,
    );
    expect(notifDiff).toEqual({
      senderDisplayName: "My New Name",
    });
    expect(notifDiff).not.toHaveProperty("adminAlertDigest");
  });
});
