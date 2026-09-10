"use client";

import React from "react";
import {
  Clock,
  CheckCircle2,
  AlertTriangle,
  Users,
  AlertOctagon,
  TrendingUp,
  TrendingDown,
} from "lucide-react";
import {
  ActivityLogStats,
  ActivityStatus,
  ActivityLogRecord,
} from "@/services/activity-log.service";
import { isCreatedToday, isHighImpactLog } from "./types";

interface ActivityLogSummaryKpisProps {
  stats: ActivityLogStats | null;
  statsError?: string | null;
  recentLogs?: ActivityLogRecord[];
  todayLogs?: ActivityLogRecord[];
  loading?: boolean;
  selectedStatusFilter?: "all" | ActivityStatus;
  onSelectStatusFilter?: (status: "all" | ActivityStatus) => void;
  selectedActionFilter?: string;
  onSelectActionFilter?: (action: string) => void;
  isTodayActive?: boolean;
  onToggleTodayFilter?: () => void;
}

export default function ActivityLogSummaryKpis({
  stats,
  statsError = null,
  recentLogs = [],
  todayLogs: initialTodayLogs,
  loading = false,
  selectedStatusFilter = "all",
  onSelectStatusFilter,
  selectedActionFilter = "all",
  onSelectActionFilter,
  isTodayActive = false,
  onToggleTodayFilter,
}: ActivityLogSummaryKpisProps) {
  // Check if stats are available
  const hasStats = stats !== null && !statsError;

  // Source logs for today metrics: prioritize dedicated todayLogs, fallback to recentLogs
  const todaySource =
    initialTodayLogs !== undefined && initialTodayLogs.length > 0
      ? initialTodayLogs
      : recentLogs;
  const todayLogs = todaySource.filter((l) => isCreatedToday(l.createdAt));

  const todayCount = hasStats
    ? stats.logsToday
    : todayLogs.length > 0
      ? todayLogs.length
      : 0;

  // Failed count: only valid when stats are successfully loaded
  const failedCount = hasStats ? stats.failedLogs : null;

  // Calculate unique active admins today:
  // Deduplicate by distinct user identity (userId, email, or name) so multiple admins named "Alex" are not collapsed
  let activeAdminsCount = 0;
  let activeAdminNames: string[] = [];

  if (hasStats && stats.activeAdminsToday !== undefined) {
    activeAdminsCount = stats.activeAdminsToday;
    activeAdminNames = stats.activeAdminNames || [];
  } else if (todayLogs.length > 0) {
    const adminMap = new Map<string, string>();
    todayLogs.forEach((l) => {
      const userKey = l.userId
        ? `id:${l.userId}`
        : l.userEmail
          ? `email:${l.userEmail}`
          : `name:${l.userName}`;
      if (userKey) {
        if (!adminMap.has(userKey)) {
          adminMap.set(userKey, l.userName || l.userEmail || "Admin");
        }
      }
    });
    activeAdminsCount = adminMap.size;
    activeAdminNames = Array.from(adminMap.values());
  }

  // Calculate high-impact actions count (includes DELETE, ASSIGN, UNASSIGN, system UPDATE, user STATUS_CHANGE)
  let highImpactCount = 0;
  if (hasStats && stats.highImpactActionsCount !== undefined) {
    highImpactCount = stats.highImpactActionsCount;
  } else if (hasStats && stats.byAction) {
    const systemMod = Number(stats.byResource?.system || 0);
    const userStatusMod = Number(stats.byAction.STATUS_CHANGE || 0);
    highImpactCount =
      Number(stats.byAction.DELETE || 0) +
      Number(stats.byAction.UNASSIGN || 0) +
      Number(stats.byAction.ASSIGN || 0) +
      systemMod +
      userStatusMod;
  } else if (todaySource.length > 0) {
    highImpactCount = todaySource.filter(isHighImpactLog).length;
  } else if (recentLogs.length > 0) {
    highImpactCount = recentLogs.filter(isHighImpactLog).length;
  }

  // Active filter indicators
  const isFailedActive = selectedStatusFilter === "FAILED";
  const isHighImpactActive = selectedActionFilter === "HIGH_IMPACT";

  const getFailedCardClasses = () => {
    if (isFailedActive) {
      return "border-rose-500 dark:border-rose-400 ring-2 ring-rose-500/20 dark:ring-rose-400/20 bg-rose-50/10 dark:bg-rose-950/20";
    }
    if (!hasStats) {
      return statsError
        ? "border-amber-300 dark:border-amber-900/60 bg-amber-50/10 dark:bg-amber-950/10"
        : "border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950";
    }
    if (failedCount === 0) {
      return "border-emerald-200 dark:border-emerald-900/50 hover:border-emerald-300 dark:hover:border-emerald-700 bg-white dark:bg-zinc-950";
    }
    if (failedCount !== null && failedCount <= 3) {
      return "border-amber-300 dark:border-amber-800/80 bg-amber-50/20 dark:bg-amber-950/15 hover:border-amber-400";
    }
    return "border-rose-300 dark:border-rose-900/80 bg-rose-50/25 dark:bg-rose-950/20 hover:border-rose-400";
  };

  const getFailedIconAndText = () => {
    if (!hasStats) {
      return {
        icon: AlertTriangle,
        iconColor: statsError
          ? "text-amber-600 dark:text-amber-400"
          : "text-slate-400 dark:text-zinc-500",
        subtext: statsError ? "Stats unavailable" : "Data unavailable",
        trendColor: "text-slate-400 dark:text-zinc-500",
        TrendIcon: AlertTriangle,
      };
    }
    if (failedCount === 0) {
      return {
        icon: CheckCircle2,
        iconColor: "text-emerald-600 dark:text-emerald-400",
        subtext: "Zero errors reported",
        trendColor: "text-emerald-600 dark:text-emerald-400",
        TrendIcon: TrendingUp,
      };
    }
    if (failedCount !== null && failedCount <= 3) {
      return {
        icon: AlertTriangle,
        iconColor: "text-amber-600 dark:text-amber-400",
        subtext: "Requires administrative review",
        trendColor: "text-amber-600 dark:text-amber-400",
        TrendIcon: TrendingDown,
      };
    }
    return {
      icon: AlertTriangle,
      iconColor: "text-rose-600 dark:text-rose-400",
      subtext: "Requires administrative audit",
      trendColor: "text-rose-600 dark:text-rose-400",
      TrendIcon: TrendingDown,
    };
  };

  const failedConfig = getFailedIconAndText();

  // Format admin subtext preview (Never show fake historical users)
  const adminSubtext =
    activeAdminsCount > 0
      ? activeAdminNames.length > 0
        ? `e.g., ${activeAdminNames.slice(0, 2).join(", ")}${
            activeAdminNames.length > 2
              ? ` (+${activeAdminNames.length - 2})`
              : ""
          }`
        : "Active actors today"
      : "No active admins today";

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* Card 1: Activities Today (Interactive click to filter today's logs) */}
      <button
        type="button"
        onClick={onToggleTodayFilter}
        className={`p-5 w-full text-left rounded-xl shadow-xs space-y-2 hover:shadow-md transition-all duration-200 cursor-pointer ${
          isTodayActive
            ? "border-blue-500 dark:border-blue-400 ring-2 ring-blue-500/20 dark:ring-blue-400/20 bg-blue-50/10 dark:bg-blue-950/20"
            : "bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 hover:border-blue-300 dark:hover:border-zinc-700"
        }`}
      >
        <div className="flex items-center justify-between text-slate-400 dark:text-zinc-500">
          <span className="text-[10px] font-bold uppercase tracking-wider">
            Activities Today
          </span>
          <Clock className="w-4 h-4 text-blue-600 dark:text-blue-400" />
        </div>

        <div className="text-2xl font-bold text-slate-900 dark:text-white">
          {loading ? (
            <span className="inline-block w-16 h-7 bg-slate-200 dark:bg-zinc-800 rounded animate-pulse" />
          ) : (
            todayCount.toLocaleString()
          )}
        </div>

        <p className="text-xs font-semibold flex items-center gap-1 text-slate-500 dark:text-zinc-400">
          <TrendingUp className="w-3.5 h-3.5 shrink-0 text-blue-500 dark:text-blue-400" />
          <span className="truncate">
            {isTodayActive
              ? "Filtering logs from today (click to reset)"
              : "Quick pulse of operations since midnight"}
          </span>
        </p>
      </button>

      {/* Card 2: Failed Attempts (Interactive with dynamic border alert) */}
      <button
        type="button"
        onClick={() =>
          onSelectStatusFilter?.(
            isFailedActive ? "all" : ("FAILED" as ActivityStatus),
          )
        }
        className={`p-5 w-full text-left rounded-xl shadow-xs space-y-2 hover:shadow-md transition-all duration-200 cursor-pointer ${getFailedCardClasses()}`}
      >
        <div className="flex items-center justify-between text-slate-400 dark:text-zinc-500">
          <span className="text-[10px] font-bold uppercase tracking-wider">
            Failed Attempts
          </span>
          <failedConfig.icon className={`w-4 h-4 ${failedConfig.iconColor}`} />
        </div>

        <div className="text-2xl font-bold text-slate-900 dark:text-white">
          {loading ? (
            <span className="inline-block w-16 h-7 bg-slate-200 dark:bg-zinc-800 rounded animate-pulse" />
          ) : failedCount !== null ? (
            failedCount.toLocaleString()
          ) : (
            "—"
          )}
        </div>

        <p
          className={`text-xs font-semibold flex items-center gap-1 ${failedConfig.trendColor}`}
        >
          <failedConfig.TrendIcon className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{failedConfig.subtext}</span>
        </p>
      </button>

      {/* Card 3: Active Admins */}
      <div className="p-5 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl shadow-xs space-y-2 hover:border-slate-300 dark:hover:border-zinc-700 hover:shadow-md transition-all duration-200">
        <div className="flex items-center justify-between text-slate-400 dark:text-zinc-500">
          <span className="text-[10px] font-bold uppercase tracking-wider">
            Active Admins
          </span>
          <Users className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
        </div>

        <div className="text-2xl font-bold text-slate-900 dark:text-white">
          {loading ? (
            <span className="inline-block w-16 h-7 bg-slate-200 dark:bg-zinc-800 rounded animate-pulse" />
          ) : hasStats || todayLogs.length > 0 ? (
            activeAdminsCount.toLocaleString()
          ) : (
            "—"
          )}
        </div>

        <p className="text-xs font-semibold flex items-center gap-1 text-indigo-600 dark:text-indigo-400">
          <TrendingUp className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate" title={adminSubtext}>
            {adminSubtext}
          </span>
        </p>
      </div>

      {/* Card 4: High-Impact Actions (Interactive action filter toggle) */}
      <button
        type="button"
        onClick={() =>
          onSelectActionFilter?.(isHighImpactActive ? "all" : "HIGH_IMPACT")
        }
        className={`p-5 w-full text-left rounded-xl shadow-xs space-y-2 hover:shadow-md transition-all duration-200 cursor-pointer ${
          isHighImpactActive
            ? "border-amber-500 dark:border-amber-400 ring-2 ring-amber-500/20 dark:ring-amber-400/20 bg-amber-50/10 dark:bg-amber-950/20"
            : "bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 hover:border-amber-300 dark:hover:border-zinc-700"
        }`}
      >
        <div className="flex items-center justify-between text-slate-400 dark:text-zinc-500">
          <span className="text-[10px] font-bold uppercase tracking-wider">
            High-Impact Actions
          </span>
          <AlertOctagon className="w-4 h-4 text-amber-600 dark:text-amber-400" />
        </div>

        <div className="text-2xl font-bold text-slate-900 dark:text-white">
          {loading ? (
            <span className="inline-block w-16 h-7 bg-slate-200 dark:bg-zinc-800 rounded animate-pulse" />
          ) : hasStats || recentLogs.length > 0 ? (
            highImpactCount.toLocaleString()
          ) : (
            "—"
          )}
        </div>

        <p className="text-xs font-semibold flex items-center gap-1 text-amber-600 dark:text-amber-400">
          <TrendingUp className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">
            {isHighImpactActive
              ? "Filtering high-impact operations"
              : "DELETE, role & system modifications"}
          </span>
        </p>
      </button>
    </div>
  );
}
