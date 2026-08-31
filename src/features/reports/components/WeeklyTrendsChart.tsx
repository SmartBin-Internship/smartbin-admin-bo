"use client";

import { useState } from "react";
import { WeeklyTrendItem } from "../types";

interface WeeklyTrendsChartProps {
  trends: WeeklyTrendItem[];
  updatedTimeText?: string;
}

export default function WeeklyTrendsChart({
  trends,
  updatedTimeText = "Updated just now",
}: WeeklyTrendsChartProps) {
  const [reportType, setReportType] = useState<"fill-rate" | "collection">(
    "fill-rate",
  );

  const data = trends && trends.length > 0 ? trends : [];

  // Compute max pickup for scaling
  const maxPickups = Math.max(...data.map((d) => d.pickups || 0), 1);

  if (data.length === 0) {
    return (
      <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl p-6 shadow-sm flex flex-col justify-between hover:border-slate-300 dark:hover:border-zinc-700 hover:shadow-md transition-all duration-200 min-h-[320px]">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
            Weekly Fill Rate & Pickup Trends
          </h2>
          <p className="text-xs text-slate-400 dark:text-zinc-500">
            {reportType === "fill-rate"
              ? "Average volume capacity reached before dispatch"
              : "Completed bin collection dispatches per day"}
          </p>
        </div>
        <div className="flex-1 flex items-center justify-center text-xs text-slate-400 dark:text-zinc-500 py-12">
          No weekly trend telemetry available for the selected filter.
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl p-6 shadow-sm space-y-4 flex flex-col justify-between hover:border-slate-300 dark:hover:border-zinc-700 hover:shadow-md transition-all duration-200">
      {/* Header & Mode Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
            Weekly Fill Rate & Pickup Trends
          </h2>
          <p className="text-xs text-slate-400 dark:text-zinc-500">
            {reportType === "fill-rate"
              ? "Average volume capacity reached before dispatch"
              : "Completed bin collection dispatches per day"}
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setReportType("fill-rate")}
            className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-all ${
              reportType === "fill-rate"
                ? "bg-slate-100 dark:bg-zinc-800 text-slate-900 dark:text-white shadow-xs"
                : "text-slate-400 dark:text-zinc-500 hover:text-slate-600 dark:hover:text-zinc-300"
            }`}
          >
            Fill Level
          </button>
          <button
            type="button"
            onClick={() => setReportType("collection")}
            className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-all ${
              reportType === "collection"
                ? "bg-slate-100 dark:bg-zinc-800 text-slate-900 dark:text-white shadow-xs"
                : "text-slate-400 dark:text-zinc-500 hover:text-slate-600 dark:hover:text-zinc-300"
            }`}
          >
            Pickups
          </button>
        </div>
      </div>

      {/* Vertical Bar Chart Visual */}
      <div className="h-44 sm:h-52 md:h-60 lg:h-64 w-full flex items-end justify-between gap-2 sm:gap-3 pt-4 sm:pt-6 px-2 border-b border-slate-100 dark:border-zinc-800">
        {data.map((item, idx) => {
          const isFill = reportType === "fill-rate";
          const val = isFill ? item.fillLevel : item.pickups;
          const displayLabel = isFill ? `${val}%` : `${val} trips`;
          const heightPct = isFill
            ? Math.min(100, Math.max(8, val))
            : Math.min(100, Math.max(8, Math.round((val / maxPickups) * 100)));

          return (
            <div
              key={idx}
              className="flex-1 flex flex-col items-center gap-2 h-full justify-end group cursor-pointer"
            >
              {/* Hover Value Badge */}
              <div className="text-[10px] font-bold text-slate-500 dark:text-zinc-300 opacity-0 group-hover:opacity-100 transition-all transform -translate-y-0.5 group-hover:translate-y-0 duration-150">
                {displayLabel}
              </div>

              {/* Bar */}
              <div
                style={{ height: `${heightPct}%` }}
                className={`w-full rounded-t-md transition-all duration-300 ${
                  isFill
                    ? val >= 80
                      ? "bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-400"
                      : "bg-blue-500 hover:bg-blue-600 dark:bg-blue-600 dark:hover:bg-blue-500"
                    : "bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400"
                }`}
              ></div>

              {/* Day Label */}
              <span className="text-xs font-semibold text-slate-400 dark:text-zinc-500 mt-2">
                {item.day}
              </span>
            </div>
          );
        })}
      </div>

      {/* Footer Meta Row */}
      <div className="flex items-center justify-between text-xs text-slate-400 dark:text-zinc-500 pt-2">
        <span className="flex items-center gap-2">
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              reportType === "fill-rate" ? "bg-blue-600" : "bg-emerald-500"
            }`}
          ></span>
          {reportType === "fill-rate"
            ? "Peak fill threshold set at 80% capacity"
            : "Target daily collection cadence: 25+ trips"}
        </span>
        <span>{updatedTimeText}</span>
      </div>
    </div>
  );
}
