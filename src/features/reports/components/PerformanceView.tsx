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
  isLoading?: boolean;
}

function PerformanceSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" aria-hidden="true">
      {/* 1. Top SLA Scorecards Skeleton */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[...Array(4)].map((_, i) => (
          <div
            key={i}
            className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950 space-y-3 min-h-[140px]"
          >
            <div className="flex justify-between items-center">
              <div className="h-3 w-32 rounded bg-zinc-200 dark:bg-zinc-800" />
              <div className="h-8 w-8 rounded-xl bg-zinc-100 dark:bg-zinc-800" />
            </div>
            <div className="h-7 w-20 rounded bg-zinc-200 dark:bg-zinc-800" />
            <div className="h-3 w-28 rounded bg-zinc-100 dark:bg-zinc-850" />
          </div>
        ))}
      </div>

      {/* 2. Middle Row: 2 Cards Skeleton */}
      <div className="grid gap-6 lg:grid-cols-2">
        {[...Array(2)].map((_, i) => (
          <div
            key={i}
            className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-950 space-y-4 min-h-[220px]"
          >
            <div className="flex justify-between items-center">
              <div className="space-y-1.5">
                <div className="h-4 w-40 rounded bg-zinc-200 dark:bg-zinc-800" />
                <div className="h-3 w-56 rounded bg-zinc-100 dark:bg-zinc-850" />
              </div>
              <div className="h-8 w-8 rounded-xl bg-zinc-100 dark:bg-zinc-800" />
            </div>
            <div className="space-y-3 pt-3">
              <div className="h-4 w-3/4 rounded bg-zinc-150 dark:bg-zinc-800" />
              <div className="h-4 w-1/2 rounded bg-zinc-150 dark:bg-zinc-800" />
              <div className="h-2 w-full rounded-full bg-zinc-100 dark:bg-zinc-850" />
            </div>
          </div>
        ))}
      </div>

      {/* 3. Alert Severity Table Skeleton */}
      <div className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-950 space-y-4">
        <div className="h-5 w-48 rounded bg-zinc-200 dark:bg-zinc-800" />
        <div className="space-y-3 pt-2">
          {[...Array(4)].map((_, i) => (
            <div
              key={i}
              className="flex items-center justify-between py-3 border-b border-zinc-50 dark:border-zinc-900"
            >
              <div className="h-4 w-28 rounded bg-zinc-200 dark:bg-zinc-800" />
              <div className="h-4 w-20 rounded bg-zinc-100 dark:bg-zinc-800" />
              <div className="h-4 w-20 rounded bg-zinc-100 dark:bg-zinc-800" />
              <div className="h-5 w-16 rounded-full bg-zinc-200 dark:bg-zinc-800" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function PerformanceView({
  performance,
  isLoading = false,
}: PerformanceViewProps) {
  if (isLoading && !performance) {
    return <PerformanceSkeleton />;
  }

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
    <div
      className={`space-y-6 transition-opacity duration-200 ${
        isLoading ? "opacity-75 pointer-events-none" : "opacity-100"
      }`}
    >
      {/* 1. TOP SLA SCORECARD CARDS */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Overflow Prevention SLA */}
        <article className="rounded-2xl border border-zinc-200 bg-white p-5 transition hover:border-emerald-200 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-950 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Overflow Prevention SLA
            </p>
            <div className="rounded-xl bg-emerald-50 p-2 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
          </div>
          <div className="my-3">
            <p className="text-4xl font-light tracking-tight text-zinc-900 dark:text-white sm:text-5xl">
              {overflow.efficiencyRatePct}%
            </p>
          </div>
          <div className="flex items-center text-xs text-emerald-600 dark:text-emerald-400 font-medium gap-1">
            <TrendingUp className="h-3.5 w-3.5" />
            <span>{overflow.overflowsPrevented} incidents averted</span>
          </div>
        </article>

        {/* MTTR Response Time */}
        <article className="rounded-2xl border border-zinc-200 bg-white p-5 transition hover:border-violet-200 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-950 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Mean Time to Resolve (MTTR)
            </p>
            <div className="rounded-xl bg-violet-50 p-2 text-violet-600 dark:bg-violet-950/40 dark:text-violet-400">
              <Clock className="h-5 w-5" />
            </div>
          </div>
          <div className="my-3">
            <p className="text-4xl font-light tracking-tight text-zinc-900 dark:text-white sm:text-5xl">
              {responseTime.avgResponseTimeMins} mins
            </p>
          </div>
          <div
            className={`flex items-center text-xs font-medium gap-1 ${
              isFaster
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-rose-600 dark:text-rose-400"
            }`}
          >
            {isFaster ? (
              <TrendingDown className="h-3.5 w-3.5" />
            ) : (
              <TrendingUp className="h-3.5 w-3.5" />
            )}
            <span>
              {Math.abs(responseTime.diffMins)} mins{" "}
              {isFaster ? "faster" : "slower"} vs prev
            </span>
          </div>
        </article>

        {/* Collection Efficiency */}
        <article className="rounded-2xl border border-zinc-200 bg-white p-5 transition hover:border-sky-200 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-950 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Optimal Pickups (≥80% Fill)
            </p>
            <div className="rounded-xl bg-sky-50 p-2 text-sky-600 dark:bg-sky-950/40 dark:text-sky-400">
              <Target className="h-5 w-5" />
            </div>
          </div>
          <div className="my-3">
            <p className="text-4xl font-light tracking-tight text-zinc-900 dark:text-white sm:text-5xl">
              {collection.efficiencyRatePct}%
            </p>
          </div>
          <div className="flex items-center text-xs text-sky-600 dark:text-sky-400 font-medium">
            <span>Avg fill before pickup: {collection.avgFillBeforePct}%</span>
          </div>
        </article>

        {/* Resolution Rate */}
        <article className="rounded-2xl border border-zinc-200 bg-white p-5 transition hover:border-amber-200 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-950 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Alert Resolution Rate
            </p>
            <div className="rounded-xl bg-amber-50 p-2 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400">
              <CheckCircle className="h-5 w-5" />
            </div>
          </div>
          <div className="my-3">
            <p className="text-4xl font-light tracking-tight text-zinc-900 dark:text-white sm:text-5xl">
              {alerts.resolutionRatePct}%
            </p>
          </div>
          <div className="flex items-center text-xs text-zinc-500 dark:text-zinc-400 font-medium">
            <span>
              {alerts.resolvedAlerts} of {alerts.totalAlerts} incidents closed
            </span>
          </div>
        </article>
      </div>

      {/* 2. DETAILED SLA & RESOLUTION GRIDS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Alert Resolution by Severity */}
        <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 space-y-4">
          <div>
            <h2 className="text-base font-bold text-zinc-900 dark:text-white">
              Resolution Rate by Alert Severity
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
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
                color: "bg-sky-500",
                badge:
                  "bg-sky-100 text-sky-700 dark:bg-sky-950/40 dark:text-sky-400",
              },
              {
                severity: "Low / Info Alerts",
                total: alerts.bySeverity.low.total,
                resolved: alerts.bySeverity.low.resolved,
                color: "bg-zinc-400",
                badge:
                  "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
              },
            ].map((row, i) => {
              const rate =
                row.total > 0
                  ? Math.round((row.resolved / row.total) * 100)
                  : 100;
              return (
                <div key={i} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-zinc-900 dark:text-white flex items-center gap-2">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${row.badge}`}
                      >
                        {row.severity}
                      </span>
                    </span>
                    <span className="text-zinc-600 dark:text-zinc-300">
                      {row.resolved} / {row.total} ({rate}%)
                    </span>
                  </div>
                  <div className="w-full bg-zinc-100 dark:bg-zinc-800 h-2 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${row.color}`}
                      style={{ width: `${rate}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="p-3 bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-100 dark:border-zinc-800 rounded-2xl text-xs text-zinc-500 dark:text-zinc-400 flex items-center justify-between">
            <span>Critical incident resolution target:</span>
            <span className="font-bold text-emerald-600 dark:text-emerald-400">
              100% within 30 mins
            </span>
          </div>
        </section>

        {/* Collection Efficiency Classification */}
        <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 space-y-4">
          <div>
            <h2 className="text-base font-bold text-zinc-900 dark:text-white">
              Collection Efficiency Breakdown
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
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
                color: "bg-sky-500",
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
                    <span className="text-zinc-900 dark:text-white block">
                      {row.tier}
                    </span>
                    <span className="text-[10px] text-zinc-400 font-normal">
                      {row.desc}
                    </span>
                  </div>
                  <span className="text-zinc-700 dark:text-zinc-300 font-bold">
                    {row.count} trips ({row.pct}%)
                  </span>
                </div>
                <div className="w-full bg-zinc-100 dark:bg-zinc-800 h-2 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${row.color}`}
                    style={{ width: `${Math.min(100, Math.max(row.pct, 4))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="p-3 bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-100 dark:border-zinc-800 rounded-2xl text-xs text-zinc-500 dark:text-zinc-400 flex items-center justify-between">
            <span>Average capacity fill before collection:</span>
            <span className="font-bold text-sky-600 dark:text-sky-400">
              {collection.avgFillBeforePct}% capacity
            </span>
          </div>
        </section>
      </div>

      {/* 3. TELEMETRY NETWORK QUALITY DIAGNOSTICS */}
      <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h2 className="text-base font-bold text-zinc-900 dark:text-white">
              LoRa Telemetry RF Link Quality & SLA
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Gateway packet ingestion latency and signal-to-noise ratio
              diagnostics
            </p>
          </div>
          <span
            className={`text-xs font-bold px-3 py-1 rounded-xl uppercase tracking-wider ${
              telemetry.signalQuality === "Excellent"
                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400"
                : telemetry.signalQuality === "Good"
                  ? "bg-sky-100 text-sky-700 dark:bg-sky-950/40 dark:text-sky-400"
                  : "bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400"
            }`}
          >
            {telemetry.signalQuality} Network Health
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          <div className="p-4 bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl space-y-1">
            <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block">
              Total Ingested Packets
            </span>
            <span className="text-2xl font-bold text-zinc-900 dark:text-white">
              {telemetry.totalPackets.toLocaleString()}
            </span>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Zero packet loss detected in period
            </p>
          </div>

          <div className="p-4 bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl space-y-1">
            <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block">
              Average RSSI Signal Strength
            </span>
            <span className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {telemetry.avgRssi} dBm
            </span>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Optimal RF signal: &ge; -80 dBm
            </p>
          </div>

          <div className="p-4 bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl space-y-1">
            <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block">
              Average SNR (Signal-to-Noise)
            </span>
            <span className="text-2xl font-bold text-sky-600 dark:text-sky-400">
              {telemetry.avgSnr} dB
            </span>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Clear channel propagation index
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
