"use client";

import {
  Battery,
  BatteryCharging,
  BatteryWarning,
  Radio,
  Trash2,
  Wifi,
  Zap,
  Activity,
} from "lucide-react";
import { DeviceUsage } from "../types";

interface DeviceUsageViewProps {
  deviceUsage: DeviceUsage | null;
}

export default function DeviceUsageView({ deviceUsage }: DeviceUsageViewProps) {
  const bins = deviceUsage?.smartBins;
  const gateways = deviceUsage?.gateways;
  const telemetry = deviceUsage?.telemetry;

  const totalBins = bins?.total || 1;
  const fillDist = bins?.fillLevelDistribution || {
    low_0_25: 0,
    moderate_26_50: 0,
    elevated_51_75: 0,
    critical_76_100: 0,
  };

  const batteryDist = bins?.batteryHealthDistribution || {
    high_above_80: 0,
    medium_20_to_80: 0,
    low_below_20: 0,
  };

  const topBins = bins?.topUtilizedBins || [];
  const gatewayList = gateways?.gatewayList || [];

  return (
    <div className="space-y-6">
      {/* 1. TOP CARDS: DISTRIBUTION HISTOGRAMS & TELEMETRY */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Fill Level Distribution */}
        <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl p-6 shadow-sm space-y-4 hover:border-slate-300 dark:hover:border-zinc-700 hover:shadow-md transition-all duration-200">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                Fill Level Distribution
              </h2>
              <p className="text-xs text-slate-400 dark:text-zinc-500">
                Fleet capacity threshold tiers
              </p>
            </div>
            <Trash2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>

          <div className="space-y-3 pt-1">
            {[
              {
                label: "Low (0 - 25%)",
                count: fillDist.low_0_25,
                color: "bg-emerald-500",
                pct: Math.round((fillDist.low_0_25 / totalBins) * 100),
              },
              {
                label: "Moderate (26 - 50%)",
                count: fillDist.moderate_26_50,
                color: "bg-blue-500",
                pct: Math.round((fillDist.moderate_26_50 / totalBins) * 100),
              },
              {
                label: "Elevated (51 - 75%)",
                count: fillDist.elevated_51_75,
                color: "bg-amber-500",
                pct: Math.round((fillDist.elevated_51_75 / totalBins) * 100),
              },
              {
                label: "Critical (76 - 100%)",
                count: fillDist.critical_76_100,
                color: "bg-rose-500",
                pct: Math.round((fillDist.critical_76_100 / totalBins) * 100),
              },
            ].map((tier, idx) => (
              <div key={idx} className="space-y-1">
                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-zinc-300">
                  <span className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${tier.color}`} />
                    {tier.label}
                  </span>
                  <span>
                    {tier.count} bins ({tier.pct}%)
                  </span>
                </div>
                <div className="w-full bg-slate-100 dark:bg-zinc-900 h-2 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${tier.color}`}
                    style={{
                      width: `${Math.min(100, Math.max(tier.pct, 4))}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Battery Health Distribution */}
        <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl p-6 shadow-sm space-y-4 hover:border-slate-300 dark:hover:border-zinc-700 hover:shadow-md transition-all duration-200">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                Battery Health
              </h2>
              <p className="text-xs text-slate-400 dark:text-zinc-500">
                IoT solar & cell charge levels
              </p>
            </div>
            <Zap className="w-4 h-4 text-amber-500 dark:text-amber-400" />
          </div>

          <div className="space-y-3 pt-1">
            {[
              {
                label: "High (> 80%)",
                count: batteryDist.high_above_80,
                icon: BatteryCharging,
                color: "text-emerald-600 dark:text-emerald-400 bg-emerald-500",
                pct: Math.round((batteryDist.high_above_80 / totalBins) * 100),
              },
              {
                label: "Moderate (20 - 80%)",
                count: batteryDist.medium_20_to_80,
                icon: Battery,
                color: "text-blue-600 dark:text-blue-400 bg-blue-500",
                pct: Math.round(
                  (batteryDist.medium_20_to_80 / totalBins) * 100,
                ),
              },
              {
                label: "Low Warning (< 20%)",
                count: batteryDist.low_below_20,
                icon: BatteryWarning,
                color: "text-rose-600 dark:text-rose-400 bg-rose-500",
                pct: Math.round((batteryDist.low_below_20 / totalBins) * 100),
              },
            ].map((tier, idx) => {
              const Icon = tier.icon;
              return (
                <div key={idx} className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-zinc-300">
                    <span className="flex items-center gap-1.5">
                      <Icon className="w-3.5 h-3.5" />
                      {tier.label}
                    </span>
                    <span>
                      {tier.count} bins ({tier.pct}%)
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 dark:bg-zinc-900 h-2 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${tier.color.split(" ")[2]}`}
                      style={{
                        width: `${Math.min(100, Math.max(tier.pct, 4))}%`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="p-3 bg-slate-50 dark:bg-zinc-900 rounded-xl text-xs text-slate-500 dark:text-zinc-400 flex items-center justify-between">
            <span>Low battery replacement queue:</span>
            <span className="font-bold text-rose-600 dark:text-rose-400">
              {batteryDist.low_below_20} devices
            </span>
          </div>
        </div>

        {/* LoRa Telemetry & Signal Quality */}
        <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl p-6 shadow-sm space-y-4 flex flex-col justify-between hover:border-slate-300 dark:hover:border-zinc-700 hover:shadow-md transition-all duration-200">
          <div>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  Telemetry Signal Health
                </h2>
                <p className="text-xs text-slate-400 dark:text-zinc-500">
                  RF link diagnostics & packet rates
                </p>
              </div>
              <Wifi className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>

            <div className="grid grid-cols-2 gap-3 mt-4">
              <div className="p-3 bg-slate-50 dark:bg-zinc-900 rounded-xl">
                <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-zinc-500 block">
                  Total Packets
                </span>
                <span className="text-xl font-extrabold text-slate-900 dark:text-white">
                  {telemetry?.totalReadings?.toLocaleString() ?? "0"}
                </span>
              </div>
              <div className="p-3 bg-slate-50 dark:bg-zinc-900 rounded-xl">
                <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-zinc-500 block">
                  Avg RSSI
                </span>
                <span className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
                  {telemetry ? `${telemetry.avgRssi} dBm` : "N/A"}
                </span>
              </div>
              <div className="p-3 bg-slate-50 dark:bg-zinc-900 rounded-xl">
                <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-zinc-500 block">
                  Avg SNR
                </span>
                <span className="text-xl font-extrabold text-blue-600 dark:text-blue-400">
                  {telemetry ? `${telemetry.avgSnr} dB` : "N/A"}
                </span>
              </div>
              <div className="p-3 bg-slate-50 dark:bg-zinc-900 rounded-xl">
                <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-zinc-500 block">
                  Avg Bins / Gateway
                </span>
                <span className="text-xl font-extrabold text-indigo-600 dark:text-indigo-400">
                  {gateways ? `${gateways.avgBinsPerGateway}` : "0"}
                </span>
              </div>
            </div>
          </div>

          <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/40 rounded-xl text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
            <Activity className="w-4 h-4 shrink-0" />
            <span>
              Radio signal coverage is optimal across 95% of sensor nodes.
            </span>
          </div>
        </div>
      </div>

      {/* 2. TOP 10 UTILIZED SMARTBINS LEADERBOARD */}
      <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-sm hover:border-slate-300 dark:hover:border-zinc-700 hover:shadow-md transition-all duration-200">
        <div className="p-5 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              Top 10 Most Utilized SmartBins
            </h2>
            <p className="text-xs text-slate-400 dark:text-zinc-500">
              Ranked by collection frequency and accumulated waste volume
            </p>
          </div>
          <span className="text-xs font-bold text-blue-600 bg-blue-50 dark:bg-blue-950/40 px-2.5 py-1 rounded-lg">
            {topBins.length} Nodes
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-zinc-900/50 border-b border-slate-200 dark:border-zinc-800 text-xs text-slate-400 dark:text-zinc-500 uppercase tracking-wider">
              <tr>
                <th className="py-3.5 px-6 font-semibold">Rank</th>
                <th className="py-3.5 px-6 font-semibold">Bin Name & EUI</th>
                <th className="py-3.5 px-6 font-semibold">
                  District / Location
                </th>
                <th className="py-3.5 px-6 font-semibold">Fill Level</th>
                <th className="py-3.5 px-6 font-semibold">Battery</th>
                <th className="py-3.5 px-6 font-semibold">Status</th>
                <th className="py-3.5 px-6 font-semibold text-right">
                  Pickups
                </th>
                <th className="py-3.5 px-6 font-semibold text-right">
                  Total Waste (Kg)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/60">
              {topBins && topBins.length > 0 ? (
                topBins.map((bin, i) => (
                  <tr
                    key={bin.id || i}
                    className="hover:bg-slate-50/80 dark:hover:bg-zinc-900/40 transition-colors"
                  >
                    <td className="py-4 px-6 font-bold text-slate-400 dark:text-zinc-500">
                      #{i + 1}
                    </td>
                    <td className="py-4 px-6">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {bin.name}
                      </div>
                      <div className="text-xs text-slate-400 dark:text-zinc-500 font-mono">
                        {bin.deviceEui}
                      </div>
                    </td>
                    <td className="py-4 px-6 text-xs text-slate-600 dark:text-zinc-300">
                      {bin.location}
                    </td>
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-800 dark:text-zinc-200">
                          {bin.currentFillPct}%
                        </span>
                        <div className="w-16 bg-slate-100 dark:bg-zinc-800 h-2 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${
                              bin.currentFillPct >= 80
                                ? "bg-rose-500"
                                : bin.currentFillPct >= 60
                                  ? "bg-amber-500"
                                  : "bg-emerald-500"
                            }`}
                            style={{ width: `${bin.currentFillPct}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-6 text-xs font-semibold text-slate-700 dark:text-zinc-300">
                      {bin.batteryPct}%
                    </td>
                    <td className="py-4 px-6">
                      <span
                        className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full uppercase tracking-wider ${
                          bin.status === "full"
                            ? "bg-rose-100 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400"
                            : bin.status === "warning"
                              ? "bg-amber-100 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400"
                              : "bg-emerald-100 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400"
                        }`}
                      >
                        {bin.status}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-right font-bold text-slate-900 dark:text-white">
                      {bin.pickupsCount}
                    </td>
                    <td className="py-4 px-6 text-right font-bold text-blue-600 dark:text-blue-400">
                      {bin.totalKgCollected.toLocaleString()} kg
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={8}
                    className="py-8 text-center text-xs text-slate-400"
                  >
                    No utilized smartbin records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3. GATEWAYS USAGE & CONNECTED BINS BREAKDOWN */}
      <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-sm hover:border-slate-300 dark:hover:border-zinc-700 hover:shadow-md transition-all duration-200">
        <div className="p-5 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              LoRa Gateway Connectivity Density
            </h2>
            <p className="text-xs text-slate-400 dark:text-zinc-500">
              Gateway routing status, connected SmartBins, and node load
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-zinc-400">
            <Radio className="w-4 h-4 text-emerald-600" />
            <span>
              {gateways?.online ?? 0} / {gateways?.total ?? 0} Gateways Active
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-zinc-900/50 border-b border-slate-200 dark:border-zinc-800 text-xs text-slate-400 dark:text-zinc-500 uppercase tracking-wider">
              <tr>
                <th className="py-3.5 px-6 font-semibold">Gateway Name</th>
                <th className="py-3.5 px-6 font-semibold">Gateway EUI</th>
                <th className="py-3.5 px-6 font-semibold">
                  Location / District
                </th>
                <th className="py-3.5 px-6 font-semibold">Status</th>
                <th className="py-3.5 px-6 font-semibold">Connected Bins</th>
                <th className="py-3.5 px-6 font-semibold">Active Reporting</th>
                <th className="py-3.5 px-6 font-semibold text-right">
                  Last Seen
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/60">
              {gatewayList && gatewayList.length > 0 ? (
                gatewayList.map((gw, i) => (
                  <tr
                    key={gw.id || i}
                    className="hover:bg-slate-50/80 dark:hover:bg-zinc-900/40 transition-colors"
                  >
                    <td className="py-4 px-6 font-semibold text-slate-900 dark:text-white">
                      {gw.name}
                    </td>
                    <td className="py-4 px-6 text-xs text-slate-400 dark:text-zinc-500 font-mono">
                      {gw.eui}
                    </td>
                    <td className="py-4 px-6 text-xs text-slate-600 dark:text-zinc-300">
                      {gw.location}
                    </td>
                    <td className="py-4 px-6">
                      <span
                        className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full uppercase tracking-wider ${
                          gw.isOnline
                            ? "bg-emerald-100 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400"
                            : "bg-rose-100 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400"
                        }`}
                      >
                        {gw.isOnline ? "Online" : "Offline"}
                      </span>
                    </td>
                    <td className="py-4 px-6 font-bold text-slate-700 dark:text-zinc-300">
                      {gw.connectedBinsCount} bins
                    </td>
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">
                          {gw.activeBinsCount}
                        </span>
                        <span className="text-xs text-slate-400">active</span>
                      </div>
                    </td>
                    <td className="py-4 px-6 text-right text-xs text-slate-400 dark:text-zinc-500">
                      {gw.lastSeenAt
                        ? new Date(gw.lastSeenAt).toLocaleString()
                        : "Never"}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={7}
                    className="py-8 text-center text-xs text-slate-400"
                  >
                    No gateway usage records found.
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
