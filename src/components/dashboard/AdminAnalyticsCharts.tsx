"use client";

import { useState } from "react";
import { Activity, BarChart3, Radio, TrendingUp, Users } from "lucide-react";
import { DashboardAnalytics } from "../../services/dashboard.service";

import { DateRangeOption } from "./GlobalFilterControls";

interface AdminAnalyticsChartsProps {
  analytics: DashboardAnalytics | null;
  loading: boolean;
  dateRange?: DateRangeOption;
}

export default function AdminAnalyticsCharts({
  analytics,
  loading,
  dateRange,
}: AdminAnalyticsChartsProps) {
  const [activeHoverIndex, setActiveHoverIndex] = useState<number | null>(null);

  if (loading) {
    return (
      <div className="grid gap-6 lg:grid-cols-2">
        {[1, 2].map((i) => (
          <div
            key={i}
            className="animate-pulse rounded-3xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex items-center justify-between">
              <div className="h-6 w-1/3 rounded bg-zinc-200 dark:bg-zinc-800" />
              <div className="h-4 w-12 rounded-full bg-zinc-200 dark:bg-zinc-800" />
            </div>
            <div className="mt-6 h-44 rounded-2xl bg-zinc-100 dark:bg-zinc-800/50" />
          </div>
        ))}
      </div>
    );
  }

  if (
    !analytics ||
    ((!analytics.telemetryTraffic || analytics.telemetryTraffic.length === 0) &&
      (!analytics.platformGrowth || analytics.platformGrowth.length === 0))
  ) {
    return (
      <div className="rounded-3xl border border-zinc-200 bg-white p-6 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
        Analytics telemetry data is currently unavailable.
      </div>
    );
  }

  const trafficData = analytics.telemetryTraffic || [];
  const growthData = analytics.platformGrowth || [];

  // Compute scale boundaries dynamically with fallbacks
  const peakThroughput =
    trafficData.length > 0 ? Math.max(...trafficData.map((d) => d.packets)) : 0;
  const maxPackets = Math.max(peakThroughput, 5000);
  const maxDevices =
    growthData.length > 0
      ? Math.max(...growthData.map((d) => d.devices), 40)
      : 40;

  // Ensure there are at least two telemetry points to construct the SVG line chart
  const hasEnoughTelemetry =
    Array.isArray(trafficData) && trafficData.length >= 2;
  const svgWidth = 500;
  const svgHeight = 160;

  let pathD = "";
  let lineD = "";

  if (hasEnoughTelemetry) {
    const points = trafficData.map((d, index) => {
      const x = (index / (trafficData.length - 1)) * svgWidth;
      const y = svgHeight - (d.packets / maxPackets) * (svgHeight - 20) - 10;
      return `${x},${y}`;
    });

    pathD =
      `M 0,${svgHeight} L ${points[0]} ` +
      points.map((p) => `L ${p}`).join(" ") +
      ` L ${svgWidth},${svgHeight} Z`;
    lineD = `M ${points[0]} ` + points.map((p) => `L ${p}`).join(" ");
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* CARD 1: 24-HOUR NETWORK TELEMETRY TRAFFIC */}
      <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-sky-50 p-2.5 text-sky-600 dark:bg-sky-950/40 dark:text-sky-400">
                <Radio className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-zinc-900 dark:text-white">
                  Network Telemetry Volume
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Packets processed across Phnom Penh grid (
                  {dateRange === "today"
                    ? "24h"
                    : dateRange === "30d"
                      ? "30 Days"
                      : "7 Days"}
                  )
                </p>
              </div>
            </div>

            <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-700 dark:bg-sky-950/30 dark:text-sky-300">
              <Activity className="h-3.5 w-3.5 animate-pulse text-sky-500" />
              Live Feed
            </span>
          </div>

          {/* SVG Area Chart / Fallback */}
          {hasEnoughTelemetry ? (
            <div className="relative mt-6 h-44 w-full">
              <svg
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                className="h-full w-full overflow-visible"
                preserveAspectRatio="none"
              >
                <defs>
                  <linearGradient
                    id="telemetryGradient"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="0%" stopColor="#0284c7" stopOpacity="0.35" />
                    <stop offset="100%" stopColor="#0284c7" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {/* Gridlines */}
                {[0.25, 0.5, 0.75].map((ratio) => (
                  <line
                    key={ratio}
                    x1="0"
                    y1={svgHeight * ratio}
                    x2={svgWidth}
                    y2={svgHeight * ratio}
                    stroke="currentColor"
                    className="text-zinc-100 dark:text-zinc-800/60"
                    strokeDasharray="4 4"
                    strokeWidth="1"
                  />
                ))}

                {/* Area Fill */}
                <path d={pathD} fill="url(#telemetryGradient)" />

                {/* Stroke Line */}
                <path
                  d={lineD}
                  fill="none"
                  stroke="#0284c7"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Data Points */}
                {trafficData.map((d, index) => {
                  const x = (index / (trafficData.length - 1)) * svgWidth;
                  const y =
                    svgHeight -
                    (d.packets / maxPackets) * (svgHeight - 20) -
                    10;
                  const isHovered = activeHoverIndex === index;

                  return (
                    <g key={d.time} className="cursor-pointer">
                      <circle
                        cx={x}
                        cy={y}
                        r={isHovered ? "6" : "4"}
                        className="fill-sky-600 dark:fill-sky-400 stroke-white dark:stroke-zinc-900 transition-all duration-200"
                        strokeWidth="2"
                        onMouseEnter={() => setActiveHoverIndex(index)}
                        onMouseLeave={() => setActiveHoverIndex(null)}
                      />
                    </g>
                  );
                })}
              </svg>

              {/* Hover Tooltip Overlay */}
              {activeHoverIndex !== null &&
                activeHoverIndex < trafficData.length && (
                  <div
                    className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-xl bg-zinc-900 px-3 py-1.5 text-xs text-white shadow-xl dark:bg-zinc-100 dark:text-zinc-900 pointer-events-none transition-opacity"
                    style={{
                      left: `${(activeHoverIndex / Math.max(1, trafficData.length - 1)) * 100}%`,
                    }}
                  >
                    <p className="font-bold">
                      {trafficData[activeHoverIndex].time}
                    </p>
                    <p className="text-[11px] text-sky-400 dark:text-sky-600">
                      {trafficData[activeHoverIndex].packets.toLocaleString()}{" "}
                      telemetry packets
                    </p>
                    <p className="text-[10px] text-zinc-400 dark:text-zinc-500">
                      Gateway Load:{" "}
                      {trafficData[activeHoverIndex].gatewayLoadPct}%
                    </p>
                  </div>
                )}
            </div>
          ) : (
            <div className="mt-6 flex h-44 items-center justify-center rounded-2xl bg-zinc-50/50 text-xs text-zinc-400 dark:bg-zinc-800/30">
              Not enough telemetry data points to display trend chart.
            </div>
          )}

          {/* Time Labels */}
          {hasEnoughTelemetry && (
            <div className="mt-2 flex justify-between text-[11px] font-medium text-zinc-400">
              {trafficData.map((d) => (
                <span key={d.time}>{d.time}</span>
              ))}
            </div>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-3 dark:border-zinc-800 text-xs text-zinc-500 dark:text-zinc-400">
          <span>
            Peak Throughput:{" "}
            <strong className="text-zinc-900 dark:text-white">
              {peakThroughput.toLocaleString()} pkt/h
            </strong>
          </span>
          <span className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
            <TrendingUp className="h-3.5 w-3.5" /> +18.4% vs yesterday
          </span>
        </div>
      </section>

      {/* CARD 2: PLATFORM GROWTH TRAJECTORY */}
      <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-indigo-50 p-2.5 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-400">
                <BarChart3 className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-zinc-900 dark:text-white">
                  Platform Growth Scale
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Registered Owners vs Deployed SmartBins (6 Months)
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 text-xs">
              <span className="flex items-center gap-1 text-indigo-600 dark:text-indigo-400 font-medium">
                <span className="h-2.5 w-2.5 rounded-sm bg-indigo-600 dark:bg-indigo-400" />
                Owners
              </span>
              <span className="flex items-center gap-1 text-sky-600 dark:text-sky-400 font-medium">
                <span className="h-2.5 w-2.5 rounded-sm bg-sky-500" />
                Devices
              </span>
            </div>
          </div>

          {/* Bar Chart Visualization */}
          {growthData.length > 0 ? (
            <div className="mt-6 grid grid-cols-6 items-end gap-3 h-44 pb-2 border-b border-zinc-100 dark:border-zinc-800">
              {growthData.map((item) => {
                const deviceHeightPct = Math.max(
                  12,
                  (item.devices / maxDevices) * 100,
                );
                const ownerHeightPct = Math.max(
                  8,
                  (item.owners / maxDevices) * 100,
                );

                return (
                  <div
                    key={item.month}
                    className="group flex flex-col items-center gap-1.5 h-full justify-end"
                  >
                    <div className="flex items-end gap-1 w-full justify-center h-full">
                      {/* Owner Bar */}
                      <div
                        className="w-1/3 rounded-t-md bg-indigo-500/80 transition-all duration-300 group-hover:bg-indigo-600 dark:bg-indigo-500"
                        style={{ height: `${ownerHeightPct}%` }}
                        title={`${item.owners} Owners`}
                      />
                      {/* Device Bar */}
                      <div
                        className="w-1/3 rounded-t-md bg-sky-500/80 transition-all duration-300 group-hover:bg-sky-600 dark:bg-sky-400"
                        style={{ height: `${deviceHeightPct}%` }}
                        title={`${item.devices} Devices`}
                      />
                    </div>
                    <span className="text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
                      {item.month}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="mt-6 flex h-44 items-center justify-center rounded-2xl bg-zinc-50/50 text-xs text-zinc-400 dark:bg-zinc-800/30">
              No platform growth data available.
            </div>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-3 dark:border-zinc-800 text-xs text-zinc-500 dark:text-zinc-400">
          <span>
            Current Scale:{" "}
            <strong className="text-zinc-900 dark:text-white">
              {growthData.length > 0
                ? growthData[growthData.length - 1]?.devices || 0
                : 0}{" "}
              Devices /{" "}
              {growthData.length > 0
                ? growthData[growthData.length - 1]?.owners || 0
                : 0}{" "}
              Owners
            </strong>
          </span>
          <span className="text-indigo-600 dark:text-indigo-400 font-semibold flex items-center gap-1">
            <Users className="h-3.5 w-3.5" /> Steady Growth
          </span>
        </div>
      </section>
    </div>
  );
}
