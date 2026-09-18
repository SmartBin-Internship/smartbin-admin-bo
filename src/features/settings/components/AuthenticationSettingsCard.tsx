"use client";

import React from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { NumberInput } from "@/components/ui/number-input";
import {
  AuthenticationSettings,
  CategoryValidationErrors,
} from "@/types/settings.types";
import { KeyRound, ShieldAlert, Timer } from "lucide-react";

interface AuthenticationSettingsCardProps {
  settings: AuthenticationSettings;
  onChange: (updated: AuthenticationSettings) => void;
  isSuperAdmin: boolean;
  errors: CategoryValidationErrors;
}

export const AuthenticationSettingsCard: React.FC<
  AuthenticationSettingsCardProps
> = ({ settings, onChange, isSuperAdmin, errors }) => {
  const updateField = <K extends keyof AuthenticationSettings>(
    field: K,
    value: AuthenticationSettings[K],
  ) => {
    onChange({
      ...settings,
      [field]: value,
    });
  };

  return (
    <div className="space-y-6">
      {/* 1. Password Policy Card */}
      <Card className="border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 shadow-xs">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-2 text-zinc-900 dark:text-zinc-100">
            <div className="rounded-lg bg-blue-100 dark:bg-blue-950/60 p-2 text-blue-600 dark:text-blue-400">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base font-semibold">
                Password Policy
              </CardTitle>
              <CardDescription className="text-xs text-zinc-500 dark:text-zinc-400">
                Define strength requirements for all administrative and operator
                passwords.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4 divide-y divide-zinc-100 dark:divide-zinc-800/80">
          {/* Minimum Length */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-3 first:pt-0">
            <div className="space-y-0.5 max-w-lg">
              <label
                htmlFor="passwordMinLength"
                className="text-sm font-medium text-zinc-900 dark:text-zinc-100"
              >
                Minimum Password Length
              </label>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Shortest allowed length for passwords (between 6 and 32
                characters).
              </p>
            </div>
            <NumberInput
              id="passwordMinLength"
              value={settings.passwordMinLength}
              min={6}
              max={32}
              unit="characters"
              disabled={!isSuperAdmin}
              onChange={(val) => updateField("passwordMinLength", val)}
              error={errors.passwordMinLength}
              ariaLabel="Minimum Password Length"
            />
          </div>

          {/* Require Uppercase */}
          <div className="flex items-center justify-between gap-4 pt-4">
            <div className="space-y-0.5 max-w-lg">
              <label
                htmlFor="requireUppercase"
                className="text-sm font-medium text-zinc-900 dark:text-zinc-100"
              >
                Require Uppercase Letter
              </label>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Ensure passwords include at least one capital letter (A–Z).
              </p>
            </div>
            <Switch
              id="requireUppercase"
              checked={settings.requireUppercase}
              disabled={!isSuperAdmin}
              onCheckedChange={(checked) =>
                updateField("requireUppercase", checked)
              }
              aria-label="Require Uppercase Letter"
            />
          </div>

          {/* Require Lowercase */}
          <div className="flex items-center justify-between gap-4 pt-4">
            <div className="space-y-0.5 max-w-lg">
              <label
                htmlFor="requireLowercase"
                className="text-sm font-medium text-zinc-900 dark:text-zinc-100"
              >
                Require Lowercase Letter
              </label>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Ensure passwords include at least one small letter (a–z).
              </p>
            </div>
            <Switch
              id="requireLowercase"
              checked={settings.requireLowercase}
              disabled={!isSuperAdmin}
              onCheckedChange={(checked) =>
                updateField("requireLowercase", checked)
              }
              aria-label="Require Lowercase Letter"
            />
          </div>

          {/* Require Numbers */}
          <div className="flex items-center justify-between gap-4 pt-4">
            <div className="space-y-0.5 max-w-lg">
              <label
                htmlFor="requireNumbers"
                className="text-sm font-medium text-zinc-900 dark:text-zinc-100"
              >
                Require Numbers
              </label>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Ensure passwords include at least one numeric digit (0–9).
              </p>
            </div>
            <Switch
              id="requireNumbers"
              checked={settings.requireNumbers}
              disabled={!isSuperAdmin}
              onCheckedChange={(checked) =>
                updateField("requireNumbers", checked)
              }
              aria-label="Require Numbers"
            />
          </div>

          {/* Require Special Characters */}
          <div className="flex items-center justify-between gap-4 pt-4">
            <div className="space-y-0.5 max-w-lg">
              <label
                htmlFor="requireSpecialCharacters"
                className="text-sm font-medium text-zinc-900 dark:text-zinc-100"
              >
                Require Special Characters
              </label>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Ensure passwords include at least one non-alphanumeric symbol
                (!@#$%^&*).
              </p>
            </div>
            <Switch
              id="requireSpecialCharacters"
              checked={settings.requireSpecialCharacters}
              disabled={!isSuperAdmin}
              onCheckedChange={(checked) =>
                updateField("requireSpecialCharacters", checked)
              }
              aria-label="Require Special Characters"
            />
          </div>
        </CardContent>
      </Card>

      {/* 2. Login Protection Card */}
      <Card className="border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 shadow-xs">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-2 text-zinc-900 dark:text-zinc-100">
            <div className="rounded-lg bg-amber-100 dark:bg-amber-950/60 p-2 text-amber-600 dark:text-amber-400">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base font-semibold">
                Login Protection & Account Lockout
              </CardTitle>
              <CardDescription className="text-xs text-zinc-500 dark:text-zinc-400">
                Safeguard the system against brute-force password guessing and
                credential stuffing attacks.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4 divide-y divide-zinc-100 dark:divide-zinc-800/80">
          {/* Max Login Attempts */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-3 first:pt-0">
            <div className="space-y-0.5 max-w-lg">
              <label
                htmlFor="maxLoginAttempts"
                className="text-sm font-medium text-zinc-900 dark:text-zinc-100"
              >
                Max Consecutive Failed Attempts
              </label>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Temporarily lock out the account after this number of failed
                logins (3–20 attempts).
              </p>
            </div>
            <NumberInput
              id="maxLoginAttempts"
              value={settings.maxLoginAttempts}
              min={3}
              max={20}
              unit="attempts"
              disabled={!isSuperAdmin}
              onChange={(val) => updateField("maxLoginAttempts", val)}
              error={errors.maxLoginAttempts}
              ariaLabel="Max Consecutive Failed Attempts"
            />
          </div>

          {/* Lockout Duration */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-4">
            <div className="space-y-0.5 max-w-lg">
              <label
                htmlFor="lockoutDurationMinutes"
                className="text-sm font-medium text-zinc-900 dark:text-zinc-100"
              >
                Account Lockout Duration
              </label>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Time an account stays locked after exceeding failed attempts
                (5–1,440 mins).
                {settings.lockoutDurationMinutes >= 60 && (
                  <span className="text-blue-600 dark:text-blue-400 font-medium ml-1">
                    (~{(settings.lockoutDurationMinutes / 60).toFixed(1)} hrs)
                  </span>
                )}
              </p>
            </div>
            <NumberInput
              id="lockoutDurationMinutes"
              value={settings.lockoutDurationMinutes}
              min={5}
              max={1440}
              step={5}
              unit="minutes"
              disabled={!isSuperAdmin}
              onChange={(val) => updateField("lockoutDurationMinutes", val)}
              error={errors.lockoutDurationMinutes}
              ariaLabel="Account Lockout Duration"
            />
          </div>
        </CardContent>
      </Card>

      {/* 3. Session Management Card */}
      <Card className="border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 shadow-xs">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-2 text-zinc-900 dark:text-zinc-100">
            <div className="rounded-lg bg-emerald-100 dark:bg-emerald-950/60 p-2 text-emerald-600 dark:text-emerald-400">
              <Timer className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base font-semibold">
                Session Management
              </CardTitle>
              <CardDescription className="text-xs text-zinc-500 dark:text-zinc-400">
                Configure inactivity timeouts for administrative sessions.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="space-y-0.5 max-w-lg">
              <label
                htmlFor="sessionTimeoutMinutes"
                className="text-sm font-medium text-zinc-900 dark:text-zinc-100"
              >
                Inactivity Session Timeout
              </label>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Automatically disconnect inactive admin sessions to reduce
                exposure (15–10,080 mins).
                {settings.sessionTimeoutMinutes >= 60 && (
                  <span className="text-blue-600 dark:text-blue-400 font-medium ml-1">
                    ({Math.floor(settings.sessionTimeoutMinutes / 60)}h{" "}
                    {settings.sessionTimeoutMinutes % 60 > 0
                      ? `${settings.sessionTimeoutMinutes % 60}m`
                      : ""}
                    )
                  </span>
                )}
              </p>
            </div>
            <NumberInput
              id="sessionTimeoutMinutes"
              value={settings.sessionTimeoutMinutes}
              min={15}
              max={10080}
              step={15}
              unit="minutes"
              disabled={!isSuperAdmin}
              onChange={(val) => updateField("sessionTimeoutMinutes", val)}
              error={errors.sessionTimeoutMinutes}
              ariaLabel="Inactivity Session Timeout"
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
