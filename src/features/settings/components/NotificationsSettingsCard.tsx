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
import {
  AlertDigestFrequency,
  CategoryValidationErrors,
  NotificationsSettings,
} from "@/types/settings.types";
import { BellRing, Mail, Send, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

interface NotificationsSettingsCardProps {
  settings: NotificationsSettings;
  onChange: (updated: NotificationsSettings) => void;
  isSuperAdmin: boolean;
  errors: CategoryValidationErrors;
}

export const NotificationsSettingsCard: React.FC<
  NotificationsSettingsCardProps
> = ({ settings, onChange, isSuperAdmin, errors }) => {
  const updateField = <K extends keyof NotificationsSettings>(
    field: K,
    value: NotificationsSettings[K],
  ) => {
    onChange({
      ...settings,
      [field]: value,
    });
  };

  return (
    <div className="space-y-6">
      {/* 1. Email Notifications Master Card */}
      <Card className="border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 shadow-xs">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-2 text-zinc-900 dark:text-zinc-100">
            <div className="rounded-lg bg-blue-100 dark:bg-blue-950/60 p-2 text-blue-600 dark:text-blue-400">
              <Mail className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base font-semibold">
                Email Dispatch Controls
              </CardTitle>
              <CardDescription className="text-xs text-zinc-500 dark:text-zinc-400">
                Manage automated system emails and critical incident alert
                notifications.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4 divide-y divide-zinc-100 dark:divide-zinc-800/80">
          {/* System Email Notifications (Master switch) */}
          <div className="flex items-center justify-between gap-4 pt-3 first:pt-0">
            <div className="space-y-0.5 max-w-lg">
              <label
                htmlFor="systemEmailNotifications"
                className="text-sm font-medium text-zinc-900 dark:text-zinc-100"
              >
                System Email Dispatch
              </label>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Master switch enabling the platform to send automated emails
                (password resets, invitation links, and reports).
              </p>
            </div>
            <Switch
              id="systemEmailNotifications"
              checked={settings.systemEmailNotifications}
              disabled={!isSuperAdmin}
              onCheckedChange={(checked) =>
                updateField("systemEmailNotifications", checked)
              }
              aria-label="System Email Dispatch"
            />
          </div>

          {/* Critical Alert Notifications */}
          <div className="flex items-center justify-between gap-4 pt-4">
            <div className="space-y-0.5 max-w-lg">
              <label
                htmlFor="criticalAlertNotification"
                className="text-sm font-medium text-zinc-900 dark:text-zinc-100"
              >
                Critical Incident Notifications
              </label>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Trigger immediate high-priority email alerts when bin fires,
                structural damage, or emergency overflow occurs.
              </p>
            </div>
            <Switch
              id="criticalAlertNotification"
              checked={settings.criticalAlertNotification}
              disabled={!isSuperAdmin}
              onCheckedChange={(checked) =>
                updateField("criticalAlertNotification", checked)
              }
              aria-label="Critical Incident Notifications"
            />
          </div>
        </CardContent>
      </Card>

      {/* 2. Alert Digest Card */}
      <Card className="border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 shadow-xs">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-2 text-zinc-900 dark:text-zinc-100">
            <div className="rounded-lg bg-indigo-100 dark:bg-indigo-950/60 p-2 text-indigo-600 dark:text-indigo-400">
              <BellRing className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base font-semibold">
                Administrator Alert Digest
              </CardTitle>
              <CardDescription className="text-xs text-zinc-500 dark:text-zinc-400">
                Receive scheduled summary reports of fleet performance, bin fill
                trends, and resolved alerts.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Admin Alert Digest switch */}
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-0.5 max-w-lg">
              <label
                htmlFor="adminAlertDigest"
                className="text-sm font-medium text-zinc-900 dark:text-zinc-100"
              >
                Enable Alert Digest
              </label>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Bundle non-urgent status updates into a consolidated periodic
                summary email for administrators.
              </p>
            </div>
            <Switch
              id="adminAlertDigest"
              checked={settings.adminAlertDigest}
              disabled={!isSuperAdmin}
              onCheckedChange={(checked) =>
                updateField("adminAlertDigest", checked)
              }
              aria-label="Enable Alert Digest"
            />
          </div>

          {/* Progressive Disclosure: Alert Digest Frequency */}
          {settings.adminAlertDigest && (
            <div className="rounded-xl border border-indigo-100 dark:border-indigo-950/60 bg-indigo-50/50 dark:bg-indigo-950/20 p-4 mt-3 transition-all duration-200">
              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wider text-indigo-900 dark:text-indigo-300">
                  Digest Delivery Frequency
                </label>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-2">
                  Choose how often administrators receive the consolidated
                  digest report.
                </p>

                <div className="flex items-center gap-3">
                  {(["daily", "weekly"] as AlertDigestFrequency[]).map(
                    (freq) => {
                      const isSelected = settings.alertDigestFrequency === freq;
                      return (
                        <button
                          key={freq}
                          type="button"
                          disabled={!isSuperAdmin}
                          onClick={() =>
                            updateField("alertDigestFrequency", freq)
                          }
                          className={cn(
                            "flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-all",
                            isSelected
                              ? "bg-indigo-600 text-white shadow-xs dark:bg-indigo-500"
                              : "bg-white text-zinc-700 hover:bg-zinc-100 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700",
                            !isSuperAdmin && "cursor-not-allowed opacity-60",
                          )}
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          <span className="capitalize">{freq}</span>
                        </button>
                      );
                    },
                  )}
                </div>

                {errors.alertDigestFrequency && (
                  <p className="text-xs text-rose-600 dark:text-rose-400 mt-1 font-medium">
                    {errors.alertDigestFrequency}
                  </p>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 3. Sender Display Information */}
      <Card className="border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 shadow-xs">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-2 text-zinc-900 dark:text-zinc-100">
            <div className="rounded-lg bg-emerald-100 dark:bg-emerald-950/60 p-2 text-emerald-600 dark:text-emerald-400">
              <Send className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base font-semibold">
                Sender Information
              </CardTitle>
              <CardDescription className="text-xs text-zinc-500 dark:text-zinc-400">
                Configure the branding name that recipients see when receiving
                emails from this platform.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          <div className="space-y-1.5 max-w-lg">
            <div className="flex items-center justify-between">
              <label
                htmlFor="senderDisplayName"
                className="text-sm font-medium text-zinc-900 dark:text-zinc-100"
              >
                Sender Display Name
              </label>
              <span className="text-xs text-zinc-400 dark:text-zinc-500">
                {settings.senderDisplayName?.length || 0} / 100
              </span>
            </div>

            <input
              id="senderDisplayName"
              type="text"
              maxLength={100}
              value={settings.senderDisplayName || ""}
              disabled={!isSuperAdmin}
              onChange={(e) => updateField("senderDisplayName", e.target.value)}
              placeholder="e.g. SmartBin Notification System"
              className={cn(
                "h-9 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-sm text-zinc-900 dark:text-zinc-100 shadow-xs focus:border-blue-500 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 disabled:cursor-not-allowed disabled:opacity-60",
                errors.senderDisplayName &&
                  "border-rose-500 dark:border-rose-500 focus:border-rose-500 focus:ring-rose-500/20",
              )}
            />

            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              This name will appear in the &quot;From&quot; header of all
              outbound alert and digest emails.
            </p>

            {errors.senderDisplayName && (
              <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                {errors.senderDisplayName}
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
