"use client";

import React from "react";
import Link from "next/link";
import {
  History,
  RotateCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface SettingsHeaderProps {
  isSuperAdmin: boolean;
  userRole?: string;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  onOpenLogs?: () => void;
}

export const SettingsHeader: React.FC<SettingsHeaderProps> = ({
  isSuperAdmin,
  userRole,
  onRefresh,
  isRefreshing = false,
  onOpenLogs,
}) => {
  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            System Settings
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Manage system security, notifications, API access, and maintenance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              title="Refresh settings from server"
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/80 transition-colors shadow-2xs disabled:opacity-50"
            >
              <RotateCw
                className={cn(
                  "h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400",
                  isRefreshing &&
                    "animate-spin text-blue-600 dark:text-blue-400",
                )}
              />
              <span>{isRefreshing ? "Refreshing..." : "Refresh"}</span>
            </button>
          )}

          {onOpenLogs ? (
            <button
              type="button"
              onClick={onOpenLogs}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/80 transition-colors shadow-2xs"
              title="View settings change history"
            >
              <History className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              <span>Settings Logs</span>
            </button>
          ) : (
            <Link
              href="/activity-logs?resource=system"
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/80 transition-colors shadow-2xs"
              title="View system change audit logs"
            >
              <History className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
              <span>Audit Logs</span>
            </Link>
          )}

          {isSuperAdmin ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
              <ShieldCheck className="h-3.5 w-3.5" />
              Super Admin Access
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 dark:bg-amber-950/60 px-3 py-1 text-xs font-semibold text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
              <Shield className="h-3.5 w-3.5" />
              {userRole ? `${userRole} (Read-Only)` : "Read-Only"}
            </span>
          )}
        </div>
      </div>

      {!isSuperAdmin && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50/80 p-4 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200 shadow-xs"
        >
          <ShieldAlert className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
          <div className="text-sm">
            <p className="font-semibold">
              Read-Only: Super Administrator privileges required to modify
              settings
            </p>
            <p className="text-xs text-amber-700 dark:text-amber-300 mt-0.5">
              You can view all current system settings. Only users with the
              Super Administrator role have permission to commit modifications.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
