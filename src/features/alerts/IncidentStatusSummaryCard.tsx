"use client";

import React, { useMemo } from "react";
import {
  AlertItem,
  AlertSourceType,
  AlertStatus,
} from "@/services/alert.service";
import {
  ShieldAlert,
  Wrench,
  CheckCircle2,
  Clock,
  Radio,
  Trash2,
  Server,
  Activity,
  Layers,
} from "lucide-react";

interface IncidentStatusSummaryCardProps {
  alerts: AlertItem[];
  canManage?: boolean;
  selectedStatusFilter?: string;
  onSelectStatusFilter?: (status: AlertStatus | "all") => void;
}

export default function IncidentStatusSummaryCard({
  alerts,
  canManage: _canManage = true,
  selectedStatusFilter = "all",
  onSelectStatusFilter,
}: IncidentStatusSummaryCardProps) {
  const safeAlerts = useMemo(
    () => (Array.isArray(alerts) ? alerts : []),
    [alerts],
  );

  const summary = useMemo(() => {
    const total = safeAlerts.length;
    const newCount = safeAlerts.filter((a) => a.status === "NEW").length;
    const ackCount = safeAlerts.filter((a) => a.status === "ACK").length;
    const resolvedCount = safeAlerts.filter(
      (a) => a.status === "RESOLVED",
    ).length;
    const maintenanceCount = safeAlerts.filter(
      (a) => a.isUnderMaintenance,
    ).length;

    const sourceCounts: Record<AlertSourceType, number> = {
      GATEWAY: 0,
      SMARTBIN: 0,
      SERVER: 0,
      DATABASE: 0,
      INTEGRATION: 0,
      NETWORK: 0,
    };

    safeAlerts.forEach((a) => {
      if (a.sourceType && sourceCounts[a.sourceType] !== undefined) {
        sourceCounts[a.sourceType]++;
      }
    });

    return {
      total,
      newCount,
      ackCount,
      resolvedCount,
      maintenanceCount,
      sourceCounts,
    };
  }, [safeAlerts]);

  const handleToggle = (target: AlertStatus) => {
    if (!onSelectStatusFilter) return;
    onSelectStatusFilter(selectedStatusFilter === target ? "all" : target);
  };

  return (
    <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-xs flex flex-col justify-between h-full">
      <div className="space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-blue-500" />
              OPERATIONAL STATUS & TRIAGE
            </h2>
            <p className="text-[11px] text-zinc-400 dark:text-zinc-500 mt-0.5">
              Direct incident lifecycle and equipment status
            </p>
          </div>
          <span className="flex items-center gap-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/40">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
            LIVE
          </span>
        </div>

        {/* Status Lifecycle Grid */}
        <div className="grid grid-cols-2 gap-2.5">
          {/* New / Action Required */}
          <div
            onClick={() => handleToggle("NEW")}
            className={`p-3 rounded-xl border flex items-center gap-3 transition-all ${
              onSelectStatusFilter
                ? "cursor-pointer hover:shadow-xs active:scale-98"
                : ""
            } ${
              selectedStatusFilter === "NEW"
                ? "bg-rose-100/70 border-rose-400 dark:bg-rose-950/60 dark:border-rose-600 ring-2 ring-rose-500/20"
                : "bg-rose-50/60 dark:bg-rose-950/30 border-rose-100 dark:border-rose-900/40"
            }`}
          >
            <div className="p-2 rounded-lg bg-rose-100 dark:bg-rose-900/60 text-rose-600 dark:text-rose-400">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                Action Required
              </span>
              <div className="text-lg font-black text-rose-900 dark:text-rose-100 leading-tight">
                {summary.newCount}
              </div>
            </div>
          </div>

          {/* Under Maintenance */}
          <div className="p-3 rounded-xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-100 dark:border-amber-900/40 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-900/60 text-amber-600 dark:text-amber-400">
              <Wrench className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                In Maintenance
              </span>
              <div className="text-lg font-black text-amber-900 dark:text-amber-100 leading-tight">
                {summary.maintenanceCount}
              </div>
            </div>
          </div>

          {/* Acknowledged / In Progress */}
          <div
            onClick={() => handleToggle("ACK")}
            className={`p-3 rounded-xl border flex items-center gap-3 transition-all ${
              onSelectStatusFilter
                ? "cursor-pointer hover:shadow-xs active:scale-98"
                : ""
            } ${
              selectedStatusFilter === "ACK"
                ? "bg-blue-100/70 border-blue-400 dark:bg-blue-950/60 dark:border-blue-600 ring-2 ring-blue-500/20"
                : "bg-blue-50/60 dark:bg-blue-950/30 border-blue-100 dark:border-blue-900/40"
            }`}
          >
            <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/60 text-blue-600 dark:text-blue-400">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                Acknowledged
              </span>
              <div className="text-lg font-black text-zinc-900 dark:text-white leading-tight">
                {summary.ackCount}
              </div>
            </div>
          </div>

          {/* Resolved */}
          <div
            onClick={() => handleToggle("RESOLVED")}
            className={`p-3 rounded-xl border flex items-center gap-3 transition-all ${
              onSelectStatusFilter
                ? "cursor-pointer hover:shadow-xs active:scale-98"
                : ""
            } ${
              selectedStatusFilter === "RESOLVED"
                ? "bg-emerald-100/70 border-emerald-400 dark:bg-emerald-950/60 dark:border-emerald-600 ring-2 ring-emerald-500/20"
                : "bg-emerald-50/60 dark:bg-emerald-950/30 border-emerald-100 dark:border-emerald-900/40"
            }`}
          >
            <div className="p-2 rounded-lg bg-emerald-100 dark:bg-emerald-900/60 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Resolved
              </span>
              <div className="text-lg font-black text-zinc-900 dark:text-white leading-tight">
                {summary.resolvedCount}
              </div>
            </div>
          </div>
        </div>

        {/* Source Categories Breakdown */}
        <div className="pt-2 border-t border-zinc-100 dark:border-zinc-900 space-y-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1">
            <Layers className="w-3 h-3" />
            Equipment & Service Distribution
          </span>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
            <div className="p-2 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-100 dark:border-zinc-800/60">
              <div className="flex items-center justify-center gap-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                <Trash2 className="w-3 h-3 text-blue-500 shrink-0" />
                <span className="truncate">Bins</span>
              </div>
              <p className="text-xs font-bold text-zinc-900 dark:text-white mt-0.5">
                {summary.sourceCounts.SMARTBIN}
              </p>
            </div>

            <div className="p-2 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-100 dark:border-zinc-800/60">
              <div className="flex items-center justify-center gap-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                <Radio className="w-3 h-3 text-emerald-500 shrink-0" />
                <span className="truncate">Gateways</span>
              </div>
              <p className="text-xs font-bold text-zinc-900 dark:text-white mt-0.5">
                {summary.sourceCounts.GATEWAY}
              </p>
            </div>

            <div className="p-2 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-100 dark:border-zinc-800/60">
              <div className="flex items-center justify-center gap-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                <Layers className="w-3 h-3 text-amber-500 shrink-0" />
                <span className="truncate">DB & APIs</span>
              </div>
              <p className="text-xs font-bold text-zinc-900 dark:text-white mt-0.5">
                {summary.sourceCounts.DATABASE +
                  summary.sourceCounts.INTEGRATION}
              </p>
            </div>

            <div className="p-2 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-100 dark:border-zinc-800/60">
              <div className="flex items-center justify-center gap-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                <Server className="w-3 h-3 text-purple-500 shrink-0" />
                <span className="truncate">Servers</span>
              </div>
              <p className="text-xs font-bold text-zinc-900 dark:text-white mt-0.5">
                {summary.sourceCounts.SERVER + summary.sourceCounts.NETWORK}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
