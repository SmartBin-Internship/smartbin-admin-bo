"use client";

import {
  Trash2,
  Truck,
  BarChart2,
  Clock,
  TrendingUp,
  TrendingDown,
} from "lucide-react";
import { ReportKpis, PlatformStats } from "../types";

interface AnalyticsKPIHeaderProps {
  kpis: ReportKpis | null;
  platformStats?: PlatformStats | null;
}

export default function AnalyticsKPIHeader({
  kpis,
  platformStats,
}: AnalyticsKPIHeaderProps) {
  const wasteCollected =
    kpis?.wasteCollected ||
    (platformStats?.wasteAndOperations
      ? `${platformStats.wasteAndOperations.totalWasteTons} Tons`
      : "0 Tons");

  const wasteTrend =
    kpis?.wasteTrend ||
    (platformStats?.wasteAndOperations
      ? `${platformStats.wasteAndOperations.wasteTrendPct >= 0 ? "+" : ""}${platformStats.wasteAndOperations.wasteTrendPct}% vs last period`
      : "—");

  const collectionsDone =
    kpis?.collectionsDone ??
    platformStats?.wasteAndOperations.collectionTrips ??
    0;

  const collectionsTrend =
    kpis?.collectionsTrend ||
    (platformStats?.wasteAndOperations
      ? `${platformStats.wasteAndOperations.tripsTrendPct >= 0 ? "+" : ""}${platformStats.wasteAndOperations.tripsTrendPct}% vs last period`
      : "—");

  const overflowPrevented =
    kpis?.overflowPrevented ??
    platformStats?.wasteAndOperations.overflowsPrevented ??
    0;

  const overflowTrend =
    kpis?.overflowTrend ||
    (platformStats?.wasteAndOperations
      ? `${platformStats.wasteAndOperations.overflowsTrendPct >= 0 ? "+" : ""}${platformStats.wasteAndOperations.overflowsTrendPct}% efficiency`
      : "—");

  const avgPickupTime =
    kpis?.avgPickupTime ||
    (platformStats?.wasteAndOperations
      ? `${platformStats.wasteAndOperations.avgResponseTimeMins} mins`
      : "0 mins");

  const pickupTrend =
    kpis?.pickupTrend ||
    (platformStats?.wasteAndOperations
      ? `${platformStats.wasteAndOperations.responseDiffMins <= 0 ? "" : "+"}${platformStats.wasteAndOperations.responseDiffMins} mins diff`
      : "—");

  const isWastePositive = !wasteTrend.includes("-");
  const isTripsPositive = !collectionsTrend.includes("-");
  const isOverflowPositive = !overflowTrend.includes("-");
  const isResponseFaster =
    pickupTrend.includes("-") || pickupTrend.toLowerCase().includes("faster");

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* 1. Total Waste Collected */}
      <div className="p-5 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl shadow-sm space-y-2 hover:border-slate-300 dark:hover:border-zinc-700 hover:shadow-md transition-all duration-200">
        <div className="flex items-center justify-between text-slate-400 dark:text-zinc-500">
          <span className="text-[10px] font-bold uppercase tracking-wider">
            Total Waste Collected
          </span>
          <Trash2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
        </div>
        <div className="text-2xl font-bold text-slate-900 dark:text-white">
          {wasteCollected}
        </div>
        <p
          className={`text-xs font-semibold flex items-center gap-1 ${
            isWastePositive
              ? "text-emerald-600 dark:text-emerald-400"
              : "text-rose-600 dark:text-rose-400"
          }`}
        >
          {isWastePositive ? (
            <TrendingUp className="w-3.5 h-3.5" />
          ) : (
            <TrendingDown className="w-3.5 h-3.5" />
          )}
          {wasteTrend}
        </p>
      </div>

      {/* 2. Collection Trips */}
      <div className="p-5 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl shadow-sm space-y-2 hover:border-slate-300 dark:hover:border-zinc-700 hover:shadow-md transition-all duration-200">
        <div className="flex items-center justify-between text-slate-400 dark:text-zinc-500">
          <span className="text-[10px] font-bold uppercase tracking-wider">
            Collection Trips
          </span>
          <Truck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
        </div>
        <div className="text-2xl font-bold text-slate-900 dark:text-white">
          {collectionsDone}
        </div>
        <p
          className={`text-xs font-semibold flex items-center gap-1 ${
            isTripsPositive
              ? "text-emerald-600 dark:text-emerald-400"
              : "text-rose-600 dark:text-rose-400"
          }`}
        >
          {isTripsPositive ? (
            <TrendingUp className="w-3.5 h-3.5" />
          ) : (
            <TrendingDown className="w-3.5 h-3.5" />
          )}
          {collectionsTrend}
        </p>
      </div>

      {/* 3. Overflows Prevented */}
      <div className="p-5 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl shadow-sm space-y-2 hover:border-slate-300 dark:hover:border-zinc-700 hover:shadow-md transition-all duration-200">
        <div className="flex items-center justify-between text-slate-400 dark:text-zinc-500">
          <span className="text-[10px] font-bold uppercase tracking-wider">
            Overflows Prevented
          </span>
          <BarChart2 className="w-4 h-4 text-amber-500 dark:text-amber-400" />
        </div>
        <div className="text-2xl font-bold text-slate-900 dark:text-white">
          {overflowPrevented}
        </div>
        <p
          className={`text-xs font-semibold flex items-center gap-1 ${
            isOverflowPositive
              ? "text-emerald-600 dark:text-emerald-400"
              : "text-amber-600 dark:text-amber-400"
          }`}
        >
          <TrendingUp className="w-3.5 h-3.5" />
          {overflowTrend}
        </p>
      </div>

      {/* 4. Avg Response Time */}
      <div className="p-5 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl shadow-sm space-y-2 hover:border-slate-300 dark:hover:border-zinc-700 hover:shadow-md transition-all duration-200">
        <div className="flex items-center justify-between text-slate-400 dark:text-zinc-500">
          <span className="text-[10px] font-bold uppercase tracking-wider">
            Avg Response Time
          </span>
          <Clock className="w-4 h-4 text-indigo-500 dark:text-indigo-400" />
        </div>
        <div className="text-2xl font-bold text-slate-900 dark:text-white">
          {avgPickupTime}
        </div>
        <p
          className={`text-xs font-semibold flex items-center gap-1 ${
            isResponseFaster
              ? "text-emerald-600 dark:text-emerald-400"
              : "text-rose-600 dark:text-rose-400"
          }`}
        >
          {isResponseFaster ? (
            <TrendingUp className="w-3.5 h-3.5" />
          ) : (
            <TrendingDown className="w-3.5 h-3.5" />
          )}
          {pickupTrend}
        </p>
      </div>
    </div>
  );
}
