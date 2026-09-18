"use client";

import React, { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import {
  CategoryValidationErrors,
  MaintenanceSettings,
} from "@/types/settings.types";
import { MaintenanceConfirmModal } from "./MaintenanceConfirmModal";
import {
  AlertTriangle,
  CalendarClock,
  MessageSquare,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface MaintenanceSettingsCardProps {
  settings: MaintenanceSettings;
  onChange: (updated: MaintenanceSettings) => void;
  isSuperAdmin: boolean;
  errors: CategoryValidationErrors;
}

export const MaintenanceSettingsCard: React.FC<
  MaintenanceSettingsCardProps
> = ({ settings, onChange, isSuperAdmin, errors }) => {
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  const updateField = <K extends keyof MaintenanceSettings>(
    field: K,
    value: MaintenanceSettings[K],
  ) => {
    onChange({
      ...settings,
      [field]: value,
    });
  };

  const handleSwitchToggle = (checked: boolean) => {
    if (!isSuperAdmin) return;

    if (checked) {
      // High-risk prompt: show modal before activating
      setShowConfirmModal(true);
    } else {
      // Deactivating maintenance mode
      updateField("isMaintenanceMode", false);
    }
  };

  const handleConfirmActivation = () => {
    updateField("isMaintenanceMode", true);
  };

  // Format ISO string to datetime-local value (YYYY-MM-DDTHH:mm)
  const formatDatetimeLocal = (isoString?: string | null): string => {
    if (!isoString) return "";
    try {
      const date = new Date(isoString);
      if (isNaN(date.getTime())) return "";
      // Formats to YYYY-MM-DDTHH:mm in local time
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, "0");
      const day = String(date.getDate()).padStart(2, "0");
      const hours = String(date.getHours()).padStart(2, "0");
      const minutes = String(date.getMinutes()).padStart(2, "0");
      return `${year}-${month}-${day}T${hours}:${minutes}`;
    } catch {
      return "";
    }
  };

  const handleDatetimeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (!val) {
      updateField("estimatedEndTime", null);
      return;
    }
    try {
      const date = new Date(val);
      if (!isNaN(date.getTime())) {
        updateField("estimatedEndTime", date.toISOString());
      }
    } catch {
      // Invalid input ignored
    }
  };

  const handleClearEstimatedTime = () => {
    updateField("estimatedEndTime", null);
  };

  return (
    <div className="space-y-6">
      <MaintenanceConfirmModal
        isOpen={showConfirmModal}
        onClose={() => setShowConfirmModal(false)}
        onConfirm={handleConfirmActivation}
      />

      {/* 1. High-Risk Maintenance Status Card */}
      <Card
        className={cn(
          "border-2 transition-colors shadow-xs",
          settings.isMaintenanceMode
            ? "border-amber-500/80 bg-amber-50/40 dark:border-amber-600/60 dark:bg-amber-950/20"
            : "border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60",
        )}
      >
        <CardHeader className="pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={cn(
                  "rounded-xl p-2.5",
                  settings.isMaintenanceMode
                    ? "bg-amber-500 text-white shadow-md shadow-amber-500/20"
                    : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400",
                )}
              >
                <AlertTriangle className="h-6 w-6" />
              </div>
              <div>
                <CardTitle className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                  Maintenance Mode Activation
                </CardTitle>
                <CardDescription className="text-xs text-zinc-500 dark:text-zinc-400">
                  Controls global service availability across all public and
                  operational portals.
                </CardDescription>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider border",
                  settings.isMaintenanceMode
                    ? "bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-900/60 dark:text-amber-200 dark:border-amber-700"
                    : "bg-zinc-100 text-zinc-600 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700",
                )}
              >
                {settings.isMaintenanceMode
                  ? "ACTIVE (RESTRICTED)"
                  : "INACTIVE (OPERATIONAL)"}
              </span>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="flex items-center justify-between gap-4 pt-2">
            <div className="space-y-1 max-w-lg">
              <label
                htmlFor="isMaintenanceMode"
                className="text-sm font-semibold text-zinc-900 dark:text-zinc-100"
              >
                System Maintenance Mode
              </label>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                When activated, non-Super Admin users cannot log in or make API
                calls. The public system displays the maintenance notice below.
              </p>
            </div>
            <Switch
              id="isMaintenanceMode"
              checked={settings.isMaintenanceMode}
              disabled={!isSuperAdmin}
              onCheckedChange={handleSwitchToggle}
              aria-label="System Maintenance Mode"
            />
          </div>

          {settings.isMaintenanceMode && (
            <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-100/70 p-4 text-xs text-amber-900 dark:border-amber-800/80 dark:bg-amber-950/40 dark:text-amber-200">
              <ShieldAlert className="h-5 w-5 shrink-0 text-amber-700 dark:text-amber-400 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold text-sm">
                  ⚠️ Platform Access is Restricted
                </p>
                <p>
                  Only Super Administrators have active back-office privileges.
                  All municipal operators, collectors, and public consumers are
                  directed to the maintenance downtime screen.
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 2. Public Notice Message Card */}
      <Card className="border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 shadow-xs">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-2 text-zinc-900 dark:text-zinc-100">
            <div className="rounded-lg bg-blue-100 dark:bg-blue-950/60 p-2 text-blue-600 dark:text-blue-400">
              <MessageSquare className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base font-semibold">
                Maintenance Notice Message
              </CardTitle>
              <CardDescription className="text-xs text-zinc-500 dark:text-zinc-400">
                Public announcement displayed to citizens and portal visitors
                during scheduled maintenance.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-2">
          <div className="flex items-center justify-between">
            <label
              htmlFor="maintenanceMessage"
              className="text-sm font-medium text-zinc-900 dark:text-zinc-100"
            >
              Public Banner Message
            </label>
            <span
              className={cn(
                "text-xs font-mono",
                (settings.maintenanceMessage?.length || 0) > 500
                  ? "text-rose-600 font-bold"
                  : "text-zinc-400 dark:text-zinc-500",
              )}
            >
              {settings.maintenanceMessage?.length || 0} / 500
            </span>
          </div>

          <textarea
            id="maintenanceMessage"
            rows={4}
            maxLength={500}
            value={settings.maintenanceMessage || ""}
            disabled={!isSuperAdmin}
            onChange={(e) => updateField("maintenanceMessage", e.target.value)}
            placeholder="The SmartBin platform is currently undergoing scheduled maintenance. Please check back shortly."
            className={cn(
              "w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3 text-sm text-zinc-900 dark:text-zinc-100 shadow-xs focus:border-blue-500 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 disabled:cursor-not-allowed disabled:opacity-60 resize-y",
              errors.maintenanceMessage &&
                "border-rose-500 dark:border-rose-500 focus:border-rose-500 focus:ring-rose-500/20",
            )}
          />

          {errors.maintenanceMessage && (
            <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
              {errors.maintenanceMessage}
            </p>
          )}
        </CardContent>
      </Card>

      {/* 3. Estimated Completion Time Card */}
      <Card className="border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 shadow-xs">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-2 text-zinc-900 dark:text-zinc-100">
            <div className="rounded-lg bg-emerald-100 dark:bg-emerald-950/60 p-2 text-emerald-600 dark:text-emerald-400">
              <CalendarClock className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base font-semibold">
                Estimated Completion Time
              </CardTitle>
              <CardDescription className="text-xs text-zinc-500 dark:text-zinc-400">
                Optional target timestamp informing users when normal service is
                expected to resume.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          <div className="space-y-1.5 max-w-md">
            <label
              htmlFor="estimatedEndTime"
              className={cn(
                "text-sm font-medium",
                settings.isMaintenanceMode
                  ? "text-zinc-900 dark:text-zinc-100"
                  : "text-zinc-400 dark:text-zinc-600",
              )}
            >
              Estimated End Time
            </label>

            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  id="estimatedEndTime"
                  type="datetime-local"
                  disabled={!isSuperAdmin || !settings.isMaintenanceMode}
                  value={formatDatetimeLocal(settings.estimatedEndTime)}
                  onChange={handleDatetimeChange}
                  className={cn(
                    "h-9 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-sm text-zinc-900 dark:text-zinc-100 shadow-xs focus:border-blue-500 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 disabled:cursor-not-allowed disabled:opacity-50",
                    errors.estimatedEndTime &&
                      "border-rose-500 dark:border-rose-500",
                  )}
                />
              </div>

              {settings.estimatedEndTime &&
                isSuperAdmin &&
                settings.isMaintenanceMode && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleClearEstimatedTime}
                    className="h-9 px-3 text-xs gap-1.5 text-zinc-600 hover:text-rose-600 dark:text-zinc-400 dark:hover:text-rose-400"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Clear
                  </Button>
                )}
            </div>

            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {!settings.isMaintenanceMode
                ? "This field is only editable when Maintenance Mode is actively enabled."
                : settings.estimatedEndTime
                  ? `Target: ${new Date(settings.estimatedEndTime).toLocaleString()}`
                  : "No estimated completion time specified."}
            </p>

            {errors.estimatedEndTime && (
              <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                {errors.estimatedEndTime}
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
