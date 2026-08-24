"use client";

import React from "react";
import { Radio, Wifi, WifiOff, Trash2 } from "lucide-react";
import { GatewayStatsRecord } from "@/services/gateway.service";

interface GatewaySummaryKpisProps {
  stats: GatewayStatsRecord;
  selectedStatusFilter?: "all" | "online" | "offline";
  onSelectStatusFilter?: (status: "all" | "online" | "offline") => void;
}

export default function GatewaySummaryKpis({
  stats,
  selectedStatusFilter = "all",
  onSelectStatusFilter,
}: GatewaySummaryKpisProps) {
  const kpiItems = [
    {
      id: "all" as const,
      label: "Total Gateways",
      count: stats.total,
      icon: Radio,
      color: "text-blue-500 dark:text-blue-400",
      bgColor: "bg-blue-500/10 dark:bg-blue-500/15",
      activeBorder: "border-blue-500 dark:border-blue-400",
      activeRing: "ring-2 ring-blue-500/20 dark:ring-blue-400/20",
    },
    {
      id: "online" as const,
      label: "Online Gateways",
      count: stats.online,
      icon: Wifi,
      color: "text-emerald-600 dark:text-emerald-400",
      bgColor: "bg-emerald-500/10 dark:bg-emerald-500/15",
      activeBorder: "border-emerald-500 dark:border-emerald-400",
      activeRing: "ring-2 ring-emerald-500/20 dark:ring-emerald-400/20",
    },
    {
      id: "offline" as const,
      label: "Offline Gateways",
      count: stats.offline,
      icon: WifiOff,
      color: "text-rose-600 dark:text-rose-400",
      bgColor: "bg-rose-500/10 dark:bg-rose-500/15",
      activeBorder: "border-rose-500 dark:border-rose-400",
      activeRing: "ring-2 ring-rose-500/20 dark:ring-rose-400/20",
    },
    {
      id: null,
      label: "Connected SmartBins",
      count: stats.totalConnectedBins,
      icon: Trash2,
      color: "text-purple-600 dark:text-purple-400",
      bgColor: "bg-purple-500/10 dark:bg-purple-500/15",
      activeBorder: "border-purple-500 dark:border-purple-400",
      activeRing: "ring-2 ring-purple-500/20 dark:ring-purple-400/20",
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {kpiItems.map((item, idx) => {
        const Icon = item.icon;
        const isClickable = item.id !== null;
        const isActive = item.id !== null && selectedStatusFilter === item.id;

        const content = (
          <div className="flex h-full flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 truncate">
                {item.label}
              </span>
              <div className={`rounded-lg p-1.5 ${item.bgColor} ${item.color}`}>
                <Icon className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-2xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-50">
                {item.count}
              </span>
              {isActive && (
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Active Filter
                </span>
              )}
            </div>
          </div>
        );

        if (isClickable) {
          return (
            <button
              key={idx}
              type="button"
              onClick={() => item.id && onSelectStatusFilter?.(item.id)}
              className={`group relative rounded-xl border bg-white p-3.5 text-left transition-all duration-200 ease-in-out hover:-translate-y-0.5 hover:shadow-md dark:bg-zinc-900 dark:hover:shadow-black/40 ${
                isActive
                  ? `${item.activeBorder} ${item.activeRing} shadow-xs`
                  : "border-zinc-200 dark:border-zinc-800"
              }`}
            >
              {content}
            </button>
          );
        }

        return (
          <div
            key={idx}
            className="relative rounded-xl border border-zinc-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900 shadow-xs"
          >
            {content}
          </div>
        );
      })}
    </div>
  );
}
