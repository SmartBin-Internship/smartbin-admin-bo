import { describe, it, expect } from "vitest";
import {
  validateAuthentication,
  validateNotifications,
  validateMaintenance,
  computeCategoryDiff,
} from "./validation";
import {
  AuthenticationSettings,
  MaintenanceSettings,
  NotificationsSettings,
} from "@/types/settings.types";

describe("Settings Validation Utilities", () => {
  describe("validateAuthentication", () => {
    const validAuth: AuthenticationSettings = {
      passwordMinLength: 8,
      requireUppercase: true,
      requireLowercase: true,
      requireNumbers: true,
      requireSpecialCharacters: false,
      maxLoginAttempts: 5,
      lockoutDurationMinutes: 15,
      sessionTimeoutMinutes: 60,
    };

    it("passes for valid authentication settings", () => {
      const errors = validateAuthentication(validAuth);
      expect(Object.keys(errors)).toHaveLength(0);
    });

    it("fails when passwordMinLength is out of range", () => {
      const errorsLow = validateAuthentication({
        ...validAuth,
        passwordMinLength: 5,
      });
      expect(errorsLow.passwordMinLength).toBeDefined();

      const errorsHigh = validateAuthentication({
        ...validAuth,
        passwordMinLength: 33,
      });
      expect(errorsHigh.passwordMinLength).toBeDefined();
    });

    it("fails when maxLoginAttempts is out of range (3-20)", () => {
      const errorsLow = validateAuthentication({
        ...validAuth,
        maxLoginAttempts: 2,
      });
      expect(errorsLow.maxLoginAttempts).toBeDefined();

      const errorsHigh = validateAuthentication({
        ...validAuth,
        maxLoginAttempts: 25,
      });
      expect(errorsHigh.maxLoginAttempts).toBeDefined();
    });

    it("fails when lockoutDurationMinutes is out of range (5-1440)", () => {
      const errorsLow = validateAuthentication({
        ...validAuth,
        lockoutDurationMinutes: 4,
      });
      expect(errorsLow.lockoutDurationMinutes).toBeDefined();

      const errorsHigh = validateAuthentication({
        ...validAuth,
        lockoutDurationMinutes: 1500,
      });
      expect(errorsHigh.lockoutDurationMinutes).toBeDefined();
    });

    it("fails when sessionTimeoutMinutes is out of range (15-10080)", () => {
      const errorsLow = validateAuthentication({
        ...validAuth,
        sessionTimeoutMinutes: 10,
      });
      expect(errorsLow.sessionTimeoutMinutes).toBeDefined();

      const errorsHigh = validateAuthentication({
        ...validAuth,
        sessionTimeoutMinutes: 12000,
      });
      expect(errorsHigh.sessionTimeoutMinutes).toBeDefined();
    });
  });

  describe("validateNotifications", () => {
    const validNotifications: NotificationsSettings = {
      systemEmailNotifications: true,
      adminAlertDigest: true,
      alertDigestFrequency: "daily",
      criticalAlertNotification: true,
      senderDisplayName: "SmartBin Notifications",
    };

    it("passes for valid notification settings", () => {
      const errors = validateNotifications(validNotifications);
      expect(Object.keys(errors)).toHaveLength(0);
    });

    it("fails when senderDisplayName is empty or exceeds 100 chars", () => {
      const emptyError = validateNotifications({
        ...validNotifications,
        senderDisplayName: "   ",
      });
      expect(emptyError.senderDisplayName).toBeDefined();

      const longError = validateNotifications({
        ...validNotifications,
        senderDisplayName: "a".repeat(101),
      });
      expect(longError.senderDisplayName).toBeDefined();
    });

    it("fails when alertDigestFrequency is invalid while digest enabled", () => {
      const error = validateNotifications({
        ...validNotifications,
        adminAlertDigest: true,
        alertDigestFrequency: "monthly" as unknown as "daily",
      });
      expect(error.alertDigestFrequency).toBeDefined();
    });
  });

  describe("validateMaintenance", () => {
    const validMaintenance: MaintenanceSettings = {
      isMaintenanceMode: true,
      maintenanceMessage: "Scheduled maintenance in progress.",
      estimatedEndTime: "2026-09-15T18:00:00.000Z",
    };

    it("passes for valid maintenance settings", () => {
      const errors = validateMaintenance(validMaintenance);
      expect(Object.keys(errors)).toHaveLength(0);
    });

    it("fails when maintenanceMessage is empty or exceeds 500 chars", () => {
      const emptyError = validateMaintenance({
        ...validMaintenance,
        maintenanceMessage: " ",
      });
      expect(emptyError.maintenanceMessage).toBeDefined();

      const longError = validateMaintenance({
        ...validMaintenance,
        maintenanceMessage: "x".repeat(501),
      });
      expect(longError.maintenanceMessage).toBeDefined();
    });

    it("fails when estimatedEndTime is not a valid date", () => {
      const error = validateMaintenance({
        ...validMaintenance,
        estimatedEndTime: "not-a-date",
      });
      expect(error.estimatedEndTime).toBeDefined();
    });

    it("passes when estimatedEndTime is null", () => {
      const errors = validateMaintenance({
        ...validMaintenance,
        estimatedEndTime: null,
      });
      expect(Object.keys(errors)).toHaveLength(0);
    });
  });

  describe("computeCategoryDiff", () => {
    it("returns an empty object if no values changed", () => {
      const base = { a: 1, b: "hello", c: true };
      const current = { a: 1, b: "hello", c: true };
      expect(computeCategoryDiff(base, current)).toEqual({});
    });

    it("returns ONLY changed fields", () => {
      const base = { a: 1, b: "hello", c: true };
      const current = { a: 1, b: "updated", c: false };
      expect(computeCategoryDiff(base, current)).toEqual({
        b: "updated",
        c: false,
      });
    });
  });
});
