"use client";

import {
  ShieldCheck,
  Clock,
  CheckCircle,
  TrendingUp,
  TrendingDown,
  Target,
} from "lucide-react";
import { PlatformPerformance } from "../types";

interface PerformanceViewProps {
  performance: PlatformPerformance | null;
}

export default function PerformanceView({ performance }: PerformanceViewProps) {
  const overflow = performance?.overflowPrevention ?? {
    overflowsPrevented: 0,
    overflowsTrendPct: 0,
    efficiencyRatePct: 0,
  };

  const responseTime = performance?.responseTime ?? {
    avgResponseTimeMins: 0,
    prevResponseTimeMins: 0,
    diffMins: 0,
    status: "No data",
  };

  const alerts = performance?.alertResolution ?? {
    totalAlerts: 0,
    resolvedAlerts: 0,
    resolutionRatePct: 0,
    bySeverity: {
      critical: { total: 0, resolved: 0 },
      high: { total: 0, resolved: 0 },
      medium: { total: 0, resolved: 0 },
      low: { total: 0, resolved: 0 },
    },
  };

  const collection = performance?.collectionEfficiency ?? {
    totalCollections: 0,
    avgFillBeforePct: 0,
    optimalPickups: 0,
    standardPickups: 0,
    prematurePickups: 0,
    efficiencyRatePct: 0,
  };

  const telemetry = performance?.telemetryQuality ?? {
    totalPackets: 0,
    avgRssi: 0,
    avgSnr: 0,
    signalQuality: "Weak",
  };

  const isFaster = responseTime.diffMins <= 0;

  return (
    <div className="space-y-6">
      {/* 1. TOP SLA SCORECARD CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Overflow Prevention SLA */}
        <div className="p-5 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl shadow-sm space-y-2 hover:border-slate-300 dark:hover:border-zinc-700 hover:shadow-md transition-all duration-200">
          <div className="flex items-center justify-between text-slate-400 dark:text-zinc-500">
            <span className="text-[10px] font-bold uppercase tracking-wider">
              Overflow Prevention SLA
            </span>
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">
            {overflow.efficiencyRatePct}%
          </div>
          <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5" />
            {overflow.overflowsPrevented} incidents averted
          </p>
        </div>

        {/* MTTR Response Time */}
        <div className="p-5 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl shadow-sm space-y-2 hover:border-slate-300 dark:hover:border-zinc-700 hover:shadow-md transition-all duration-200">
          <div className="flex items-center justify-between text-slate-400 dark:text-zinc-500">
            <span className="text-[10px] font-bold uppercase tracking-wider">
              Mean Time to Resolve (MTTR)
            </span>
            <Clock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">
            {responseTime.avgResponseTimeMins} mins
          </div>
          <p
            className={`text-xs font-semibold flex items-center gap-1 ${
              isFaster
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-rose-600 dark:text-rose-400"
            }`}
          >
            {isFaster ? (
              <TrendingDown className="w-3.5 h-3.5" />
            ) : (
              <TrendingUp className="w-3.5 h-3.5" />
            )}
            {Math.abs(responseTime.diffMins)} mins{" "}
            {isFaster ? "faster" : "slower"} vs prev
          </p>
        </div>

        {/* Collection Efficiency */}
        <div className="p-5 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl shadow-sm space-y-2 hover:border-slate-300 dark:hover:border-zinc-700 hover:shadow-md transition-all duration-200">
          <div className="flex items-center justify-between text-slate-400 dark:text-zinc-500">
            <span className="text-[10px] font-bold uppercase tracking-wider">
              Optimal Pickups (≥80% Fill)
            </span>
            <Target className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">
            {collection.efficiencyRatePct}%
          </div>
          <p className="text-xs text-blue-600 dark:text-blue-400 font-semibold">
            Avg fill before collection: {collection.avgFillBeforePct}%
          </p>
        </div>

        {/* Resolution Rate */}
        <div className="p-5 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl shadow-sm space-y-2 hover:border-slate-300 dark:hover:border-zinc-700 hover:shadow-md transition-all duration-200">
          <div className="flex items-center justify-between text-slate-400 dark:text-zinc-500">
            <span className="text-[10px] font-bold uppercase tracking-wider">
              Alert Resolution Rate
            </span>
            <CheckCircle className="w-4 h-4 text-amber-500 dark:text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">
            {alerts.resolutionRatePct}%
          </div>
          <p className="text-xs text-slate-500 dark:text-zinc-400 font-semibold">
            {alerts.resolvedAlerts} of {alerts.totalAlerts} closed
          </p>
        </div>
      </div>

      {/* 2. DETAILED SLA & RESOLUTION GRIDS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Alert Resolution by Severity */}
        <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl p-6 shadow-sm space-y-4 hover:border-slate-300 dark:hover:border-zinc-700 hover:shadow-md transition-all duration-200">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              Resolution Rate by Alert Severity
            </h2>
            <p className="text-xs text-slate-400 dark:text-zinc-500">
              SLA target compliance across priority tiers
            </p>
          </div>

          <div className="space-y-4 pt-2">
            {[
              {
                severity: "Critical Alerts",
                total: alerts.bySeverity.critical.total,
                resolved: alerts.bySeverity.critical.resolved,
                color: "bg-rose-500",
                badge:
                  "bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400",
              },
              {
                severity: "High Priority",
                total: alerts.bySeverity.high.total,
                resolved: alerts.bySeverity.high.resolved,
                color: "bg-amber-500",
                badge:
                  "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400",
              },
              {
                severity: "Medium Priority",
                total: alerts.bySeverity.medium.total,
                resolved: alerts.bySeverity.medium.resolved,
                color: "bg-blue-500",
                badge:
                  "bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400",
              },
              {
                severity: "Low / Info Alerts",
                total: alerts.bySeverity.low.total,
                resolved: alerts.bySeverity.low.resolved,
                color: "bg-slate-400",
                badge:
                  "bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300",
              },
            ].map((row, i) => {
              const rate =
                row.total > 0
                  ? Math.round((row.resolved / row.total) * 100)
                  : 100;
              return (
                <div key={i} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-slate-900 dark:text-white flex items-center gap-2">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${row.badge}`}
                      >
                        {row.severity}
                      </span>
                    </span>
                    <span className="text-slate-600 dark:text-zinc-300">
                      {row.resolved} / {row.total} ({rate}%)
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 dark:bg-zinc-900 h-2.5 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${row.color}`}
                      style={{ width: `${rate}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="p-3 bg-slate-50 dark:bg-zinc-900 rounded-xl text-xs text-slate-500 dark:text-zinc-400 flex items-center justify-between">
            <span>Critical incident resolution target:</span>
            <span className="font-bold text-emerald-600 dark:text-emerald-400">
              100% within 30 mins
            </span>
          </div>
        </div>

        {/* Collection Efficiency Classification */}
        <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl p-6 shadow-sm space-y-4 hover:border-slate-300 dark:hover:border-zinc-700 hover:shadow-md transition-all duration-200">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              Collection Efficiency Breakdown
            </h2>
            <p className="text-xs text-slate-400 dark:text-zinc-500">
              Capacity utilized before truck pickup dispatch
            </p>
          </div>

          <div className="space-y-4 pt-2">
            {[
              {
                tier: "Optimal Collections (≥ 80% capacity)",
                count: collection.optimalPickups,
                color: "bg-emerald-500",
                pct: Math.round(
                  (collection.optimalPickups /
                    (collection.totalCollections || 1)) *
                    100,
                ),
                desc: "High fuel and route optimization",
              },
              {
                tier: "Standard Collections (60% - 79%)",
                count: collection.standardPickups,
                color: "bg-blue-500",
                pct: Math.round(
                  (collection.standardPickups /
                    (collection.totalCollections || 1)) *
                    100,
                ),
                desc: "Scheduled maintenance / route bundling",
              },
              {
                tier: "Premature Pickups (< 60% capacity)",
                count: collection.prematurePickups,
                color: "bg-rose-500",
                pct: Math.round(
                  (collection.prematurePickups /
                    (collection.totalCollections || 1)) *
                    100,
                ),
                desc: "Sub-optimal dispatch or manual collector bypass",
              },
            ].map((row, i) => (
              <div key={i} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <div>
                    <span className="text-slate-900 dark:text-white block">
                      {row.tier}
                    </span>
                    <span className="text-[10px] text-slate-400 font-normal">
                      {row.desc}
                    </span>
                  </div>
                  <span className="text-slate-700 dark:text-zinc-300 font-bold">
                    {row.count} trips ({row.pct}%)
                  </span>
                </div>
                <div className="w-full bg-slate-100 dark:bg-zinc-900 h-2.5 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${row.color}`}
                    style={{ width: `${Math.min(100, Math.max(row.pct, 4))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="p-3 bg-slate-50 dark:bg-zinc-900 rounded-xl text-xs text-slate-500 dark:text-zinc-400 flex items-center justify-between">
            <span>Average capacity fill before collection:</span>
            <span className="font-bold text-blue-600 dark:text-blue-400">
              {collection.avgFillBeforePct}% capacity
            </span>
          </div>
        </div>
      </div>

      {/* 3. TELEMETRY NETWORK QUALITY DIAGNOSTICS */}
      <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl p-6 shadow-sm space-y-4 hover:border-slate-300 dark:hover:border-zinc-700 hover:shadow-md transition-all duration-200">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              LoRa Telemetry RF Link Quality & SLA
            </h2>
            <p className="text-xs text-slate-400 dark:text-zinc-500">
              Gateway packet ingestion latency and signal-to-noise ratio
              diagnostics
            </p>
          </div>
          <span
            className={`text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider ${
              telemetry.signalQuality === "Excellent"
                ? "bg-emerald-100 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400"
                : telemetry.signalQuality === "Good"
                  ? "bg-blue-100 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400"
                  : "bg-rose-100 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400"
            }`}
          >
            {telemetry.signalQuality} Network Health
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          <div className="p-4 bg-slate-50 dark:bg-zinc-900 rounded-xl space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
              Total Ingested Packets
            </span>
            <span className="text-xl font-extrabold text-slate-900 dark:text-white">
              {telemetry.totalPackets.toLocaleString()}
            </span>
            <p className="text-[11px] text-slate-500 dark:text-zinc-400">
              Zero packet loss detected in period
            </p>
          </div>

          <div className="p-4 bg-slate-50 dark:bg-zinc-900 rounded-xl space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
              Average RSSI Signal Strength
            </span>
            <span className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
              {telemetry.avgRssi} dBm
            </span>
            <p className="text-[11px] text-slate-500 dark:text-zinc-400">
              Optimal RF signal: &ge; -80 dBm
            </p>
          </div>

          <div className="p-4 bg-slate-50 dark:bg-zinc-900 rounded-xl space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
              Average SNR (Signal-to-Noise)
            </span>
            <span className="text-xl font-extrabold text-blue-600 dark:text-blue-400">
              {telemetry.avgSnr} dB
            </span>
            <p className="text-[11px] text-slate-500 dark:text-zinc-400">
              Clear channel propagation index
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
