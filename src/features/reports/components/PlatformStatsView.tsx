"use client";

import { PieChart, Radio, Trash2, Users } from "lucide-react";
import {
  PlatformStats,
  ReportKpis,
  WeeklyTrendItem,
  DistrictStat,
} from "../types";
import AnalyticsKPIHeader from "./AnalyticsKPIHeader";
import WeeklyTrendsChart from "./WeeklyTrendsChart";

interface PlatformStatsViewProps {
  platformStats: PlatformStats | null;
  kpis: ReportKpis | null;
  trends: WeeklyTrendItem[];
  districts: DistrictStat[];
  isLoading?: boolean;
}

const DEFAULT_WASTE_COMPOSITION = [
  { type: "Organic Waste", percentage: "42%", color: "bg-emerald-500" },
  { type: "Plastics & Bottles", percentage: "28%", color: "bg-sky-500" },
  { type: "Paper & Cardboard", percentage: "18%", color: "bg-amber-500" },
  { type: "Hazardous / Other", percentage: "12%", color: "bg-rose-500" },
];

function PlatformStatsSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" aria-hidden="true">
      {/* 1. Top Metric KPI Cards Skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div
            key={i}
            className="p-5 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl shadow-xs space-y-3"
          >
            <div className="flex justify-between items-center">
              <div className="h-3 w-28 rounded bg-slate-200 dark:bg-zinc-800" />
              <div className="h-5 w-5 rounded bg-slate-100 dark:bg-zinc-800" />
            </div>
            <div className="h-8 w-24 rounded-lg bg-slate-200 dark:bg-zinc-800" />
            <div className="h-3 w-32 rounded bg-slate-100 dark:bg-zinc-800" />
          </div>
        ))}
      </div>

      {/* 2. Charts Row Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-6 min-h-[340px] space-y-4">
          <div className="flex justify-between items-center pb-2">
            <div className="space-y-1.5">
              <div className="h-4 w-48 rounded bg-slate-200 dark:bg-zinc-800" />
              <div className="h-3 w-64 rounded bg-slate-100 dark:bg-zinc-850" />
            </div>
            <div className="h-8 w-32 rounded-lg bg-slate-100 dark:bg-zinc-800" />
          </div>
          <div className="h-56 w-full rounded-lg bg-slate-100/70 dark:bg-zinc-900/70 flex items-center justify-center">
            <div className="h-10 w-10 rounded-full border-2 border-blue-500/20 border-t-blue-500 animate-spin" />
          </div>
        </div>

        <div className="rounded-3xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900 min-h-[340px] space-y-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-slate-100 dark:bg-zinc-800" />
            <div className="space-y-1.5">
              <div className="h-4 w-36 rounded bg-slate-200 dark:bg-zinc-800" />
              <div className="h-3 w-48 rounded bg-slate-100 dark:bg-zinc-850" />
            </div>
          </div>
          <div className="space-y-4 pt-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="space-y-2">
                <div className="flex justify-between">
                  <div className="h-3 w-28 rounded bg-slate-200 dark:bg-zinc-800" />
                  <div className="h-3 w-10 rounded bg-slate-200 dark:bg-zinc-800" />
                </div>
                <div className="h-2 w-full rounded bg-slate-100 dark:bg-zinc-800" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 3. Fleet Distribution Row Skeleton */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[...Array(3)].map((_, i) => (
          <div
            key={i}
            className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950 min-h-[260px] space-y-4"
          >
            <div className="flex justify-between items-center">
              <div className="h-4 w-36 rounded bg-slate-200 dark:bg-zinc-800" />
              <div className="h-8 w-8 rounded-xl bg-slate-100 dark:bg-zinc-800" />
            </div>
            <div className="space-y-3 pt-2">
              {[...Array(4)].map((_, j) => (
                <div
                  key={j}
                  className="h-8 rounded-xl bg-slate-100 dark:bg-zinc-900"
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function PlatformStatsView({
  platformStats,
  kpis,
  trends,
  districts,
  isLoading = false,
}: PlatformStatsViewProps) {
  if (isLoading && !platformStats) {
    return <PlatformStatsSkeleton />;
  }

  const smartBins = platformStats?.smartBins ?? {
    total: 0,
    available: 0,
    warning: 0,
    full: 0,
    offline: 0,
    maintenance: 0,
    avgFillLevelPct: 0,
  };

  const gateways = platformStats?.gateways ?? {
    total: 0,
    online: 0,
    offline: 0,
    onlineRatePct: 0,
  };

  const users = platformStats?.users ?? {
    totalOwners: 0,
    activeOwners: 0,
    totalCollectors: 0,
    activeCollectors: 0,
  };

  return (
    <div
      className={`space-y-6 transition-opacity duration-200 ${
        isLoading ? "opacity-75 pointer-events-none" : "opacity-100"
      }`}
    >
      {/* 1. TOP METRIC KPI CARDS */}
      <AnalyticsKPIHeader kpis={kpis} platformStats={platformStats} />

      {/* 2. VISUAL CHARTS ROW (Weekly Trends + Waste Composition) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Weekly Fill Rate & Pickup Trends (2 cols) */}
        <div className="lg:col-span-2">
          <WeeklyTrendsChart trends={trends} />
        </div>

        {/* Waste Composition Card (1 col) */}
        <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-indigo-50 p-2.5 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-400">
                <PieChart className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-zinc-900 dark:text-white">
                  Waste Composition
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Categorized bin telemetry breakdown
                </p>
              </div>
            </div>

            <div className="space-y-4 mt-6">
              {DEFAULT_WASTE_COMPOSITION.map((item, i) => (
                <div key={i} className="space-y-1.5">
                  <div className="flex justify-between text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    <span className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${item.color}`} />
                      {item.type}
                    </span>
                    <span className="font-bold text-zinc-900 dark:text-white">
                      {item.percentage}
                    </span>
                  </div>
                  <div className="w-full bg-zinc-100 dark:bg-zinc-800 h-2 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${item.color}`}
                      style={{ width: item.percentage }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="p-3 bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-100 dark:border-zinc-800 rounded-2xl text-xs text-zinc-500 dark:text-zinc-400 flex items-center gap-2.5">
            <PieChart className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
            <span>Organic waste spikes on weekends in commercial sectors.</span>
          </div>
        </section>
      </div>

      {/* 3. FLEET STATUS & GATEWAY HEALTH ROW */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* SmartBins Fleet Status */}
        <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-950 space-y-3 transition hover:border-sky-200 hover:shadow-md">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="rounded-xl bg-sky-50 p-2 text-sky-600 dark:bg-sky-950/40 dark:text-sky-400">
                <Trash2 className="w-4 h-4" />
              </div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300">
                SmartBins Fleet Health
              </h3>
            </div>
            <span className="text-xs font-bold text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/40 px-2 py-0.5 rounded-md">
              {smartBins.total} Deployed
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs pt-1">
            <div className="p-2.5 bg-zinc-50 dark:bg-zinc-900/60 rounded-xl">
              <span className="text-zinc-400 dark:text-zinc-500 block text-[10px] font-semibold uppercase">
                Available
              </span>
              <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                {smartBins.available}
              </span>
            </div>
            <div className="p-2.5 bg-zinc-50 dark:bg-zinc-900/60 rounded-xl">
              <span className="text-zinc-400 dark:text-zinc-500 block text-[10px] font-semibold uppercase">
                Warning (60-79%)
              </span>
              <span className="text-sm font-bold text-amber-600 dark:text-amber-400">
                {smartBins.warning}
              </span>
            </div>
            <div className="p-2.5 bg-zinc-50 dark:bg-zinc-900/60 rounded-xl">
              <span className="text-zinc-400 dark:text-zinc-500 block text-[10px] font-semibold uppercase">
                Critical Full (≥80%)
              </span>
              <span className="text-sm font-bold text-rose-600 dark:text-rose-400">
                {smartBins.full}
              </span>
            </div>
            <div className="p-2.5 bg-zinc-50 dark:bg-zinc-900/60 rounded-xl">
              <span className="text-zinc-400 dark:text-zinc-500 block text-[10px] font-semibold uppercase">
                Offline / Maintenance
              </span>
              <span className="text-sm font-bold text-zinc-500 dark:text-zinc-400">
                {smartBins.offline + smartBins.maintenance}
              </span>
            </div>
          </div>
        </div>

        {/* Gateways Health */}
        <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-950 space-y-3 transition hover:border-emerald-200 hover:shadow-md">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="rounded-xl bg-emerald-50 p-2 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400">
                <Radio className="w-4 h-4" />
              </div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300">
                LoRa Gateways
              </h3>
            </div>
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md">
              {gateways.onlineRatePct}% Online
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs pt-1">
            <div className="p-2.5 bg-zinc-50 dark:bg-zinc-900/60 rounded-xl">
              <span className="text-zinc-400 dark:text-zinc-500 block text-[10px] font-semibold uppercase">
                Total Gateways
              </span>
              <span className="text-sm font-bold text-zinc-900 dark:text-white">
                {gateways.total}
              </span>
            </div>
            <div className="p-2.5 bg-zinc-50 dark:bg-zinc-900/60 rounded-xl">
              <span className="text-zinc-400 dark:text-zinc-500 block text-[10px] font-semibold uppercase">
                Online Active
              </span>
              <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                {gateways.online}
              </span>
            </div>
            <div className="p-2.5 bg-zinc-50 dark:bg-zinc-900/60 rounded-xl">
              <span className="text-zinc-400 dark:text-zinc-500 block text-[10px] font-semibold uppercase">
                Offline
              </span>
              <span className="text-sm font-bold text-rose-600 dark:text-rose-400">
                {gateways.offline}
              </span>
            </div>
            <div className="p-2.5 bg-zinc-50 dark:bg-zinc-900/60 rounded-xl">
              <span className="text-zinc-400 dark:text-zinc-500 block text-[10px] font-semibold uppercase">
                Avg Fill Fleet
              </span>
              <span className="text-sm font-bold text-sky-600 dark:text-sky-400">
                {smartBins.avgFillLevelPct}%
              </span>
            </div>
          </div>
        </div>

        {/* User Roles */}
        <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-950 space-y-3 transition hover:border-indigo-200 hover:shadow-md">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="rounded-xl bg-indigo-50 p-2 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-400">
                <Users className="w-4 h-4" />
              </div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300">
                Operational Staff
              </h3>
            </div>
            <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 px-2 py-0.5 rounded-md">
              {users.activeOwners + users.activeCollectors} Active
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs pt-1">
            <div className="p-2.5 bg-zinc-50 dark:bg-zinc-900/60 rounded-xl">
              <span className="text-zinc-400 dark:text-zinc-500 block text-[10px] font-semibold uppercase">
                Total Owners
              </span>
              <span className="text-sm font-bold text-zinc-900 dark:text-white">
                {users.totalOwners}
              </span>
            </div>
            <div className="p-2.5 bg-zinc-50 dark:bg-zinc-900/60 rounded-xl">
              <span className="text-zinc-400 dark:text-zinc-500 block text-[10px] font-semibold uppercase">
                Active Owners
              </span>
              <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                {users.activeOwners}
              </span>
            </div>
            <div className="p-2.5 bg-zinc-50 dark:bg-zinc-900/60 rounded-xl">
              <span className="text-zinc-400 dark:text-zinc-500 block text-[10px] font-semibold uppercase">
                Total Collectors
              </span>
              <span className="text-sm font-bold text-zinc-900 dark:text-white">
                {users.totalCollectors}
              </span>
            </div>
            <div className="p-2.5 bg-zinc-50 dark:bg-zinc-900/60 rounded-xl">
              <span className="text-zinc-400 dark:text-zinc-500 block text-[10px] font-semibold uppercase">
                Active Collectors
              </span>
              <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                {users.activeCollectors}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 4. DISTRICT LEVEL ANALYTICS TABLE */}
      <div className="rounded-3xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900 overflow-hidden shadow-sm">
        <div className="p-6 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-zinc-900 dark:text-white">
              District Level Analytics
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Monitoring regional bin deployment efficiency and fill capacity
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-zinc-50 dark:bg-zinc-800/50 border-b border-zinc-200 dark:border-zinc-800 text-xs text-zinc-400 dark:text-zinc-500 uppercase tracking-wider">
              <tr>
                <th className="py-3.5 px-6 font-semibold">
                  Location / District
                </th>
                <th className="py-3.5 px-6 font-semibold">Total Smartbins</th>
                <th className="py-3.5 px-6 font-semibold">Avg Fill Level</th>
                <th className="py-3.5 px-6 font-semibold">Status</th>
                <th className="py-3.5 px-6 font-semibold">Dominant Category</th>
                <th className="py-3.5 px-6 font-semibold text-right">
                  Total Pickups
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/60">
              {districts && districts.length > 0 ? (
                districts.map((row, i) => (
                  <tr
                    key={i}
                    className="hover:bg-zinc-50/80 dark:hover:bg-zinc-800/40 transition-colors"
                  >
                    <td className="py-4 px-6 font-semibold text-zinc-900 dark:text-white">
                      {row.district}
                    </td>
                    <td className="py-4 px-6 font-bold text-zinc-700 dark:text-zinc-300">
                      {row.totalBins}
                    </td>
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-3">
                        <span className="font-bold text-zinc-800 dark:text-zinc-200 w-8">
                          {row.avgFillLevel}%
                        </span>
                        <div className="w-24 bg-zinc-100 dark:bg-zinc-800 h-2 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${
                              row.avgFillLevel >= 75
                                ? "bg-rose-500"
                                : row.avgFillLevel >= 60
                                  ? "bg-amber-500"
                                  : "bg-emerald-500"
                            }`}
                            style={{ width: `${row.avgFillLevel}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <span
                        className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full uppercase tracking-wider ${
                          row.status === "Critical"
                            ? "bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400"
                            : row.status === "Warning"
                              ? "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400"
                              : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400"
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-xs text-zinc-500 dark:text-zinc-400">
                      {row.topWasteType}
                    </td>
                    <td className="py-4 px-6 text-right font-bold text-zinc-700 dark:text-zinc-300">
                      {row.totalPickups ?? 0}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={6}
                    className="py-8 text-center text-xs text-zinc-400"
                  >
                    No district analytics found matching filter criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
