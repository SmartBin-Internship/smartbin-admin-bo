"use client";

import { useState } from "react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { WeeklyTrendItem } from "../types";
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/area-chart";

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
  const isFill = reportType === "fill-rate";

  // Build chart data for recharts
  const chartData = data.map((item) => ({
    label:
      data.length <= 7 ? item.day : item.date ? item.date.slice(5) : item.day,
    fillLevel: item.fillLevel || 0,
    pickups: item.pickups || 0,
  }));

  // Max pickups for dual-axis scaling in fill mode
  const maxPickups = Math.max(...data.map((d) => d.pickups || 0), 1);
  const scaledData = chartData.map((d) => ({
    ...d,
    // Scale pickups to same domain as fillLevel (0–100) for overlay
    pickupsScaled: Math.round((d.pickups / maxPickups) * 100),
  }));

  // Chart configuration
  const fillChartConfig: ChartConfig = {
    fillLevel: {
      label: "Fill Level",
      color: "var(--chart-1)",
    },
    pickupsScaled: {
      label: "Pickups (scaled)",
      color: "var(--chart-2)",
    },
  };

  const collectionChartConfig: ChartConfig = {
    pickups: {
      label: "Pickups",
      color: "var(--chart-3)",
    },
  };

  const activeConfig = isFill ? fillChartConfig : collectionChartConfig;

  return (
    <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl p-6 shadow-sm space-y-4 flex flex-col justify-between hover:border-slate-300 dark:hover:border-zinc-700 hover:shadow-md transition-all duration-200 min-h-[340px]">
      {/* Header & Mode Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
            Weekly Fill Rate &amp; Pickup Trends
          </h2>
          <p className="text-xs text-slate-400 dark:text-zinc-500">
            {isFill
              ? "Average volume capacity reached before dispatch"
              : "Completed bin collection dispatches per day"}
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setReportType("fill-rate")}
            className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-all ${
              isFill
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
              !isFill
                ? "bg-slate-100 dark:bg-zinc-800 text-slate-900 dark:text-white shadow-xs"
                : "text-slate-400 dark:text-zinc-500 hover:text-slate-600 dark:hover:text-zinc-300"
            }`}
          >
            Pickups
          </button>
        </div>
      </div>

      {data.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-xs text-slate-400 dark:text-zinc-500 py-12">
          No weekly trend telemetry available for the selected filter.
        </div>
      ) : (
        <>
          {/* ── Recharts Area Chart ── */}
          <ChartContainer
            config={activeConfig}
            className="h-56 w-full aspect-auto min-h-[224px] min-w-0"
          >
            <AreaChart
              accessibilityLayer
              data={isFill ? scaledData : chartData}
              margin={{ top: 8, right: 8, left: -28, bottom: 0 }}
            >
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                tick={{ fontSize: 10 }}
                tickFormatter={(v) =>
                  data.length > 10 && typeof v === "string" ? v.slice(0, 5) : v
                }
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 9 }}
                tickFormatter={(v) => (isFill ? `${v}%` : String(v))}
                domain={isFill ? [0, 100] : ["auto", "auto"]}
              />
              <ChartTooltip
                cursor={false}
                content={
                  <ChartTooltipContent
                    formatter={(value, name) => {
                      const numVal = Number(value);
                      if (name === "pickupsScaled") {
                        const idx = scaledData.findIndex(
                          (d) => d.pickupsScaled === numVal,
                        );
                        const realPickups =
                          idx >= 0 ? scaledData[idx].pickups : numVal;
                        return (
                          <span className="font-mono font-medium tabular-nums text-foreground">
                            {realPickups} trips
                          </span>
                        );
                      }
                      if (name === "fillLevel") {
                        return (
                          <span className="font-mono font-medium tabular-nums text-foreground">
                            {numVal}%
                          </span>
                        );
                      }
                      return (
                        <span className="font-mono font-medium tabular-nums text-foreground">
                          {numVal} trips
                        </span>
                      );
                    }}
                  />
                }
              />

              <defs>
                <linearGradient
                  id="grad-fill-level"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop
                    offset="5%"
                    stopColor="var(--color-fillLevel)"
                    stopOpacity={0.5}
                  />
                  <stop
                    offset="95%"
                    stopColor="var(--color-fillLevel)"
                    stopOpacity={0.05}
                  />
                </linearGradient>
                <linearGradient
                  id="grad-pickups-scaled"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop
                    offset="5%"
                    stopColor="var(--color-pickupsScaled)"
                    stopOpacity={0.4}
                  />
                  <stop
                    offset="95%"
                    stopColor="var(--color-pickupsScaled)"
                    stopOpacity={0.0}
                  />
                </linearGradient>
                <linearGradient id="grad-pickups" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="5%"
                    stopColor="var(--color-pickups)"
                    stopOpacity={0.5}
                  />
                  <stop
                    offset="95%"
                    stopColor="var(--color-pickups)"
                    stopOpacity={0.05}
                  />
                </linearGradient>
              </defs>

              {isFill ? (
                <>
                  {/* Secondary: Pickups (scaled, dashed) */}
                  <Area
                    dataKey="pickupsScaled"
                    type="monotone"
                    fill="url(#grad-pickups-scaled)"
                    fillOpacity={0.4}
                    stroke="var(--color-pickupsScaled)"
                    strokeWidth={1.5}
                    strokeDasharray="5 4"
                    dot={false}
                    activeDot={{ r: 4 }}
                    isAnimationActive={true}
                    animationDuration={350}
                  />
                  {/* Primary: Fill Level (solid) */}
                  <Area
                    dataKey="fillLevel"
                    type="monotone"
                    fill="url(#grad-fill-level)"
                    fillOpacity={0.6}
                    stroke="var(--color-fillLevel)"
                    strokeWidth={2}
                    dot={false}
                    activeDot={{ r: 5, strokeWidth: 2 }}
                    isAnimationActive={true}
                    animationDuration={350}
                  />
                </>
              ) : (
                <Area
                  dataKey="pickups"
                  type="monotone"
                  fill="url(#grad-pickups)"
                  fillOpacity={0.6}
                  stroke="var(--color-pickups)"
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 5, strokeWidth: 2 }}
                  isAnimationActive={true}
                  animationDuration={350}
                />
              )}
            </AreaChart>
          </ChartContainer>

          {/* Legend */}
          {isFill && (
            <div className="flex items-center gap-5 text-[10px] text-slate-400 dark:text-zinc-500 font-medium pt-1 border-t border-slate-100 dark:border-zinc-800">
              <span className="flex items-center gap-1.5">
                <span
                  className="inline-block w-5 h-[2.5px] rounded-full"
                  style={{ background: "var(--chart-1)" }}
                />
                Fill Level
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block w-5 border-t-2 border-dashed border-indigo-400 dark:border-indigo-500" />
                Pickups (relative)
              </span>
            </div>
          )}

          {/* Footer Meta Row */}
          <div
            className={`flex items-center justify-between text-xs text-slate-400 dark:text-zinc-500 ${isFill ? "" : "pt-1 border-t border-slate-100 dark:border-zinc-800"}`}
          >
            <span className="flex items-center gap-2">
              <span
                className={`w-2.5 h-2.5 rounded-full`}
                style={{
                  background: isFill ? "var(--chart-1)" : "var(--chart-3)",
                }}
              />
              {isFill
                ? "Peak fill threshold set at 80% capacity"
                : "Target daily collection cadence: 25+ trips"}
            </span>
            <span>{updatedTimeText}</span>
          </div>
        </>
      )}
    </div>
  );
}
