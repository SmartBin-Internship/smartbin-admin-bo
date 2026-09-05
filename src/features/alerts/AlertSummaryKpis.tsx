"use client";

import React from "react";
import { AlertCircle, AlertTriangle, Clock, CheckCircle2 } from "lucide-react";
import {
  AlertStats,
  AlertSeverity,
  AlertStatus,
} from "@/services/alert.service";

interface AlertSummaryKpisProps {
  stats: AlertStats;
  selectedSeverityFilter?: AlertSeverity | "all";
  onSelectSeverityFilter?: (severity: AlertSeverity | "all") => void;
  selectedStatusFilter?: AlertStatus | "all";
  onSelectStatusFilter?: (status: AlertStatus | "all") => void;
}

export default function AlertSummaryKpis({
  stats,
  selectedSeverityFilter: _selectedSeverityFilter = "all",
  onSelectSeverityFilter,
  selectedStatusFilter = "all",
  onSelectStatusFilter,
}: AlertSummaryKpisProps) {
  // Check active critical alerts vs warnings vs healthy state
  const hasCritical = (stats.activeCritical ?? 0) > 0;
  const hasWarnings = !hasCritical && (stats.activeWarnings ?? 0) > 0;

  // Unacknowledged alerts pending operator triage
  const unacknowledgedCount =
    stats.newCount !== undefined
      ? stats.newCount
      : Math.max(0, (stats.totalActive ?? 0) - (stats.acknowledgedCount ?? 0));

  // Determine dynamic appearance of the "Active Status" block
  const activeBlockConfig = hasCritical
    ? {
        color: "text-rose-600 dark:text-rose-400",
        bgColor: "bg-rose-500/10 dark:bg-rose-500/15",
        activeBorder: "border-rose-500 dark:border-rose-400",
        activeRing: "ring-2 ring-rose-500/20 dark:ring-rose-400/20",
        dotBg: "bg-rose-500",
        pulseBg: "bg-rose-400",
        isPulsing: true,
        icon: AlertCircle,
        badgeText: "Critical",
        badgeClass:
          "text-rose-700 bg-rose-100 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800/60",
      }
    : hasWarnings
      ? {
          color: "text-amber-600 dark:text-amber-400",
          bgColor: "bg-amber-500/10 dark:bg-amber-500/15",
          activeBorder: "border-amber-500 dark:border-amber-400",
          activeRing: "ring-2 ring-amber-500/20 dark:ring-amber-400/20",
          dotBg: "bg-amber-500",
          pulseBg: "bg-amber-400",
          isPulsing: false,
          icon: AlertTriangle,
          badgeText: "Warning",
          badgeClass:
            "text-amber-700 bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800/60",
        }
      : {
          // NO CRITICAL STATUS - all acknowledged or no active alerts!
          color: "text-emerald-600 dark:text-emerald-400",
          bgColor: "bg-emerald-500/10 dark:bg-emerald-500/15",
          activeBorder: "border-emerald-500 dark:border-emerald-400",
          activeRing: "ring-2 ring-emerald-500/20 dark:ring-emerald-400/20",
          dotBg: "bg-emerald-500",
          pulseBg: "bg-emerald-400",
          isPulsing: false,
          icon: CheckCircle2,
          badgeText: "Normal",
          badgeClass:
            "text-emerald-700 bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60",
        };

  const kpiItems = [
    {
      id: "ACTIVE" as const,
      type: "status" as const,
      label: "Active Status",
      count: unacknowledgedCount,
      icon: activeBlockConfig.icon,
      color: activeBlockConfig.color,
      bgColor: activeBlockConfig.bgColor,
      activeBorder: activeBlockConfig.activeBorder,
      activeRing: activeBlockConfig.activeRing,
      dotBg: activeBlockConfig.dotBg,
      pulseBg: activeBlockConfig.pulseBg,
      isPulsing: activeBlockConfig.isPulsing,
      badgeText: activeBlockConfig.badgeText,
      badgeClass: activeBlockConfig.badgeClass,
      isActive: selectedStatusFilter === "ACTIVE",
    },
    {
      id: "ACK" as const,
      type: "status" as const,
      label: "Acknowledged",
      count: stats.acknowledgedCount ?? 0,
      icon: Clock,
      color: "text-amber-600 dark:text-amber-400",
      bgColor: "bg-amber-500/10 dark:bg-amber-500/15",
      activeBorder: "border-amber-500 dark:border-amber-400",
      activeRing: "ring-2 ring-amber-500/20 dark:ring-amber-400/20",
      dotBg: undefined,
      pulseBg: undefined,
      isPulsing: false,
      badgeText: undefined,
      badgeClass: undefined,
      isActive: selectedStatusFilter === "ACK",
    },
    {
      id: "RESOLVED" as const,
      type: "status" as const,
      label: "Resolved",
      count: stats.resolvedCount ?? 0,
      icon: CheckCircle2,
      color: "text-emerald-600 dark:text-emerald-400",
      bgColor: "bg-emerald-500/10 dark:bg-emerald-500/15",
      activeBorder: "border-emerald-500 dark:border-emerald-400",
      activeRing: "ring-2 ring-emerald-500/20 dark:ring-emerald-400/20",
      dotBg: undefined,
      pulseBg: undefined,
      isPulsing: false,
      badgeText: undefined,
      badgeClass: undefined,
      isActive: selectedStatusFilter === "RESOLVED",
    },
    {
      id: null,
      type: null,
      label: "Avg Solution",
      count: `${stats.avgResolutionHours}h`,
      icon: Clock,
      color: "text-indigo-600 dark:text-indigo-400",
      bgColor: "bg-indigo-500/10 dark:bg-indigo-500/15",
      activeBorder: "border-indigo-500 dark:border-indigo-400",
      activeRing: "ring-2 ring-indigo-500/20 dark:ring-indigo-400/20",
      dotBg: undefined,
      pulseBg: undefined,
      isPulsing: false,
      badgeText: undefined,
      badgeClass: undefined,
      isActive: false,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {kpiItems.map((item, idx) => {
        const isClickable = item.type !== null;
        const Icon = item.icon;
        const isActive = item.isActive;

        const content = (
          <div className="flex h-full flex-col justify-between">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 truncate">
                  {item.label}
                </span>
                {item.isPulsing ? (
                  <span className="relative flex h-2 w-2 shrink-0">
                    <span
                      className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${item.pulseBg || "bg-rose-400"}`}
                    ></span>
                    <span
                      className={`relative inline-flex rounded-full h-2 w-2 ${item.dotBg || "bg-rose-500"}`}
                    ></span>
                  </span>
                ) : item.dotBg ? (
                  <span
                    className={`inline-flex rounded-full h-2 w-2 shrink-0 ${item.dotBg}`}
                  ></span>
                ) : null}
              </div>
              <div
                className={`rounded-lg p-1.5 shrink-0 ${item.bgColor} ${item.color}`}
              >
                <Icon className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-50">
                  {item.count}
                </span>
                {item.badgeText && (
                  <span
                    className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded border uppercase tracking-wider ${item.badgeClass}`}
                  >
                    {item.badgeText}
                  </span>
                )}
              </div>
              {isActive && (
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
                  Active Filter
                </span>
              )}
            </div>
          </div>
        );

        if (isClickable) {
          return (
            <button
              key={idx}
              type="button"
              onClick={() => {
                if (item.type === "status" && onSelectStatusFilter) {
                  if (item.isActive) {
                    onSelectStatusFilter("all");
                  } else {
                    onSelectStatusFilter(item.id as AlertStatus);
                    if (onSelectSeverityFilter) onSelectSeverityFilter("all");
                  }
                }
              }}
              className={`group relative rounded-xl border bg-white p-3.5 text-left transition-all duration-200 ease-in-out hover:-translate-y-0.5 hover:shadow-md dark:bg-zinc-900 dark:hover:shadow-black/40 cursor-pointer ${
                isActive
                  ? `${item.activeBorder} ${item.activeRing} shadow-xs`
                  : "border-zinc-200 dark:border-zinc-800"
              }`}
            >
              {content}
            </button>
          );
        }

        return (
          <div
            key={idx}
            className="relative rounded-xl border border-zinc-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900 shadow-xs"
          >
            {content}
          </div>
        );
      })}
    </div>
  );
}
