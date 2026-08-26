"use client";

import React from "react";
import {
  AlertCircle,
  AlertTriangle,
  Info,
  Clock,
  CheckCircle2,
} from "lucide-react";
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
  selectedSeverityFilter = "all",
  onSelectSeverityFilter,
  selectedStatusFilter = "all",
  onSelectStatusFilter,
}: AlertSummaryKpisProps) {
  const kpiItems = [
    {
      id: "CRITICAL" as const,
      type: "severity" as const,
      label: "Active Critical",
      count: stats.activeCritical,
      icon: AlertCircle,
      color: "text-rose-600 dark:text-rose-400",
      bgColor: "bg-rose-500/10 dark:bg-rose-500/15",
      activeBorder: "border-rose-500 dark:border-rose-400",
      activeRing: "ring-2 ring-rose-500/20 dark:ring-rose-400/20",
      isPulsing: stats.activeCritical > 0,
      isActive: selectedSeverityFilter === "CRITICAL",
    },
    {
      id: "WARNING" as const,
      type: "severity" as const,
      label: "Active Warnings",
      count: stats.activeWarnings,
      icon: AlertTriangle,
      color: "text-amber-600 dark:text-amber-400",
      bgColor: "bg-amber-500/10 dark:bg-amber-500/15",
      activeBorder: "border-amber-500 dark:border-amber-400",
      activeRing: "ring-2 ring-amber-500/20 dark:ring-amber-400/20",
      isPulsing: false,
      isActive: selectedSeverityFilter === "WARNING",
    },
    {
      id: "INFO" as const,
      type: "severity" as const,
      label: "Info Messages",
      count: stats.infoMessages,
      icon: Info,
      color: "text-blue-500 dark:text-blue-400",
      bgColor: "bg-blue-500/10 dark:bg-blue-500/15",
      activeBorder: "border-blue-500 dark:border-blue-400",
      activeRing: "ring-2 ring-blue-500/20 dark:ring-blue-400/20",
      isPulsing: false,
      isActive: selectedSeverityFilter === "INFO",
    },
    {
      id: "RESOLVED" as const,
      type: "status" as const,
      label: "Resolved",
      count: stats.resolvedCount,
      icon: CheckCircle2,
      color: "text-emerald-600 dark:text-emerald-400",
      bgColor: "bg-emerald-500/10 dark:bg-emerald-500/15",
      activeBorder: "border-emerald-500 dark:border-emerald-400",
      activeRing: "ring-2 ring-emerald-500/20 dark:ring-emerald-400/20",
      isPulsing: false,
      isActive: selectedStatusFilter === "RESOLVED",
    },
    {
      id: null,
      type: null,
      label: "Avg Resolution",
      count: `${stats.avgResolutionHours}h`,
      icon: Clock,
      color: "text-indigo-600 dark:text-indigo-400",
      bgColor: "bg-indigo-500/10 dark:bg-indigo-500/15",
      activeBorder: "border-indigo-500 dark:border-indigo-400",
      activeRing: "ring-2 ring-indigo-500/20 dark:ring-indigo-400/20",
      isPulsing: false,
      isActive: false,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {kpiItems.map((item, idx) => {
        const Icon = item.icon;
        const isClickable = item.id !== null;
        const isActive = item.isActive;

        const content = (
          <div className="flex h-full flex-col justify-between">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 truncate">
                  {item.label}
                </span>
                {item.isPulsing && (
                  <span className="relative flex h-2 w-2 shrink-0">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500"></span>
                  </span>
                )}
              </div>
              <div
                className={`rounded-lg p-1.5 shrink-0 ${item.bgColor} ${item.color}`}
              >
                <Icon className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-2xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-50">
                {item.count}
              </span>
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
                if (item.type === "severity" && onSelectSeverityFilter) {
                  onSelectSeverityFilter(
                    selectedSeverityFilter === item.id
                      ? "all"
                      : (item.id as AlertSeverity),
                  );
                } else if (item.type === "status" && onSelectStatusFilter) {
                  onSelectStatusFilter(
                    selectedStatusFilter === item.id
                      ? "all"
                      : (item.id as AlertStatus),
                  );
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
