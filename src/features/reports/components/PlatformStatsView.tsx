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
}

const DEFAULT_WASTE_COMPOSITION = [
  { type: "Organic Waste", percentage: "42%", color: "bg-emerald-500" },
  { type: "Plastics & Bottles", percentage: "28%", color: "bg-blue-500" },
  { type: "Paper & Cardboard", percentage: "18%", color: "bg-amber-500" },
  { type: "Hazardous / Other", percentage: "12%", color: "bg-red-500" },
];

export default function PlatformStatsView({
  platformStats,
  kpis,
  trends,
  districts,
}: PlatformStatsViewProps) {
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
    <div className="space-y-6">
      {/* 1. TOP METRIC KPI CARDS */}
      <AnalyticsKPIHeader kpis={kpis} platformStats={platformStats} />

      {/* 2. VISUAL CHARTS ROW (Weekly Trends + Waste Composition) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Weekly Fill Rate & Pickup Trends (2 cols) */}
        <div className="lg:col-span-2">
          <WeeklyTrendsChart trends={trends} />
        </div>

        {/* Waste Composition Card (1 col) */}
        <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl p-6 shadow-sm flex flex-col justify-between space-y-4 hover:border-slate-300 dark:hover:border-zinc-700 hover:shadow-md transition-all duration-200">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              Waste Composition
            </h2>
            <p className="text-xs text-slate-400 dark:text-zinc-500 mb-6">
              Categorized bin telemetry breakdown
            </p>

            <div className="space-y-4">
              {DEFAULT_WASTE_COMPOSITION.map((item, i) => (
                <div key={i} className="space-y-1">
                  <div className="flex justify-between text-xs font-bold text-slate-700 dark:text-zinc-300">
                    <span className="flex items-center gap-2">
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${item.color}`}
                      ></span>
                      {item.type}
                    </span>
                    <span>{item.percentage}</span>
                  </div>
                  <div className="w-full bg-slate-100 dark:bg-zinc-900 h-2 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${item.color}`}
                      style={{ width: item.percentage }}
                    ></div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="p-3 bg-slate-50 dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 rounded-xl text-xs text-slate-500 dark:text-zinc-400 flex items-center gap-2">
            <PieChart className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <span>Organic waste spikes on weekends in commercial sectors.</span>
          </div>
        </div>
      </div>

      {/* 3. FLEET STATUS & GATEWAY HEALTH ROW */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* SmartBins Fleet Status */}
        <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl p-5 shadow-sm space-y-3 hover:border-slate-300 dark:hover:border-zinc-700 hover:shadow-md transition-all duration-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Trash2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-300">
                SmartBins Fleet Health
              </h3>
            </div>
            <span className="text-xs font-bold text-blue-600 bg-blue-50 dark:bg-blue-950/40 px-2 py-0.5 rounded-md">
              {smartBins.total} Deployed
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs pt-1">
            <div className="p-2.5 bg-slate-50 dark:bg-zinc-900/60 rounded-lg">
              <span className="text-slate-400 dark:text-zinc-500 block text-[10px] font-semibold uppercase">
                Available
              </span>
              <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                {smartBins.available}
              </span>
            </div>
            <div className="p-2.5 bg-slate-50 dark:bg-zinc-900/60 rounded-lg">
              <span className="text-slate-400 dark:text-zinc-500 block text-[10px] font-semibold uppercase">
                Warning (60-79%)
              </span>
              <span className="text-sm font-bold text-amber-600 dark:text-amber-400">
                {smartBins.warning}
              </span>
            </div>
            <div className="p-2.5 bg-slate-50 dark:bg-zinc-900/60 rounded-lg">
              <span className="text-slate-400 dark:text-zinc-500 block text-[10px] font-semibold uppercase">
                Critical Full (≥80%)
              </span>
              <span className="text-sm font-bold text-rose-600 dark:text-rose-400">
                {smartBins.full}
              </span>
            </div>
            <div className="p-2.5 bg-slate-50 dark:bg-zinc-900/60 rounded-lg">
              <span className="text-slate-400 dark:text-zinc-500 block text-[10px] font-semibold uppercase">
                Offline / Maintenance
              </span>
              <span className="text-sm font-bold text-slate-500 dark:text-zinc-400">
                {smartBins.offline + smartBins.maintenance}
              </span>
            </div>
          </div>
        </div>

        {/* Gateways Health */}
        <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl p-5 shadow-sm space-y-3 hover:border-slate-300 dark:hover:border-zinc-700 hover:shadow-md transition-all duration-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Radio className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-300">
                LoRa Gateways
              </h3>
            </div>
            <span className="text-xs font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md">
              {gateways.onlineRatePct}% Online
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs pt-1">
            <div className="p-2.5 bg-slate-50 dark:bg-zinc-900/60 rounded-lg">
              <span className="text-slate-400 dark:text-zinc-500 block text-[10px] font-semibold uppercase">
                Total Gateways
              </span>
              <span className="text-sm font-bold text-slate-900 dark:text-white">
                {gateways.total}
              </span>
            </div>
            <div className="p-2.5 bg-slate-50 dark:bg-zinc-900/60 rounded-lg">
              <span className="text-slate-400 dark:text-zinc-500 block text-[10px] font-semibold uppercase">
                Online Active
              </span>
              <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                {gateways.online}
              </span>
            </div>
            <div className="p-2.5 bg-slate-50 dark:bg-zinc-900/60 rounded-lg">
              <span className="text-slate-400 dark:text-zinc-500 block text-[10px] font-semibold uppercase">
                Offline
              </span>
              <span className="text-sm font-bold text-rose-600 dark:text-rose-400">
                {gateways.offline}
              </span>
            </div>
            <div className="p-2.5 bg-slate-50 dark:bg-zinc-900/60 rounded-lg">
              <span className="text-slate-400 dark:text-zinc-500 block text-[10px] font-semibold uppercase">
                Avg Fill Fleet
              </span>
              <span className="text-sm font-bold text-blue-600 dark:text-blue-400">
                {smartBins.avgFillLevelPct}%
              </span>
            </div>
          </div>
        </div>

        {/* User Roles */}
        <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl p-5 shadow-sm space-y-3 hover:border-slate-300 dark:hover:border-zinc-700 hover:shadow-md transition-all duration-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-300">
                Operational Staff
              </h3>
            </div>
            <span className="text-xs font-bold text-indigo-600 bg-indigo-50 dark:bg-indigo-950/40 px-2 py-0.5 rounded-md">
              {users.activeOwners + users.activeCollectors} Active
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs pt-1">
            <div className="p-2.5 bg-slate-50 dark:bg-zinc-900/60 rounded-lg">
              <span className="text-slate-400 dark:text-zinc-500 block text-[10px] font-semibold uppercase">
                Total Owners
              </span>
              <span className="text-sm font-bold text-slate-900 dark:text-white">
                {users.totalOwners}
              </span>
            </div>
            <div className="p-2.5 bg-slate-50 dark:bg-zinc-900/60 rounded-lg">
              <span className="text-slate-400 dark:text-zinc-500 block text-[10px] font-semibold uppercase">
                Active Owners
              </span>
              <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                {users.activeOwners}
              </span>
            </div>
            <div className="p-2.5 bg-slate-50 dark:bg-zinc-900/60 rounded-lg">
              <span className="text-slate-400 dark:text-zinc-500 block text-[10px] font-semibold uppercase">
                Total Collectors
              </span>
              <span className="text-sm font-bold text-slate-900 dark:text-white">
                {users.totalCollectors}
              </span>
            </div>
            <div className="p-2.5 bg-slate-50 dark:bg-zinc-900/60 rounded-lg">
              <span className="text-slate-400 dark:text-zinc-500 block text-[10px] font-semibold uppercase">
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
      <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-sm hover:border-slate-300 dark:hover:border-zinc-700 hover:shadow-md transition-all duration-200">
        <div className="p-5 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              District Level Analytics
            </h2>
            <p className="text-xs text-slate-400 dark:text-zinc-500">
              Monitoring regional bin deployment efficiency and fill capacity
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-zinc-900/50 border-b border-slate-200 dark:border-zinc-800 text-xs text-slate-400 dark:text-zinc-500 uppercase tracking-wider">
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
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/60">
              {districts && districts.length > 0 ? (
                districts.map((row, i) => (
                  <tr
                    key={i}
                    className="hover:bg-slate-50/80 dark:hover:bg-zinc-900/40 transition-colors"
                  >
                    <td className="py-4 px-6 font-semibold text-slate-900 dark:text-white">
                      {row.district}
                    </td>
                    <td className="py-4 px-6 font-bold text-slate-700 dark:text-zinc-300">
                      {row.totalBins}
                    </td>
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-3">
                        <span className="font-bold text-slate-800 dark:text-zinc-200 w-8">
                          {row.avgFillLevel}%
                        </span>
                        <div className="w-24 bg-slate-100 dark:bg-zinc-800 h-2 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${
                              row.avgFillLevel >= 75
                                ? "bg-red-500"
                                : row.avgFillLevel >= 60
                                  ? "bg-amber-500"
                                  : "bg-emerald-500"
                            }`}
                            style={{ width: `${row.avgFillLevel}%` }}
                          ></div>
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <span
                        className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full uppercase tracking-wider ${
                          row.status === "Critical"
                            ? "bg-red-100 text-red-600 dark:bg-red-950/40 dark:text-red-400"
                            : row.status === "Warning"
                              ? "bg-amber-100 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400"
                              : "bg-emerald-100 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400"
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-xs text-slate-500 dark:text-zinc-400">
                      {row.topWasteType}
                    </td>
                    <td className="py-4 px-6 text-right font-bold text-slate-700 dark:text-zinc-300">
                      {row.totalPickups ?? 0}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={6}
                    className="py-8 text-center text-xs text-slate-400"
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
