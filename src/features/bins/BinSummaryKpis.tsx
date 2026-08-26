"use client";

import React from "react";
import {
  Layers,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Wrench,
  WifiOff,
} from "lucide-react";
import { BinStatsRecord } from "@/services/bin.service";

interface BinSummaryKpisProps {
  stats: BinStatsRecord;
  selectedStatusFilter?: string;
  onSelectStatusFilter?: (status: string) => void;
}

export default function BinSummaryKpis({
  stats,
  selectedStatusFilter = "all",
  onSelectStatusFilter,
}: BinSummaryKpisProps) {
  const kpiItems = [
    {
      id: "all",
      label: "Total Bins",
      count: stats.total,
      icon: Layers,
      color: "text-blue-500 dark:text-blue-400",
      bgColor: "bg-blue-500/10 dark:bg-blue-500/15",
      activeBorder: "border-blue-500 dark:border-blue-400",
      activeRing: "ring-2 ring-blue-500/20 dark:ring-blue-400/20",
    },
    {
      id: "available",
      label: "Available",
      count: stats.available,
      icon: CheckCircle2,
      color: "text-emerald-600 dark:text-emerald-400",
      bgColor: "bg-emerald-500/10 dark:bg-emerald-500/15",
      activeBorder: "border-emerald-500 dark:border-emerald-400",
      activeRing: "ring-2 ring-emerald-500/20 dark:ring-emerald-400/20",
    },
    {
      id: "warning",
      label: "Warning",
      count: stats.warning,
      icon: AlertTriangle,
      color: "text-amber-600 dark:text-amber-400",
      bgColor: "bg-amber-500/10 dark:bg-amber-500/15",
      activeBorder: "border-amber-500 dark:border-amber-400",
      activeRing: "ring-2 ring-amber-500/20 dark:ring-amber-400/20",
    },
    {
      id: "full",
      label: "Full / Critical",
      count: stats.full,
      icon: AlertCircle,
      color: "text-rose-600 dark:text-rose-400",
      bgColor: "bg-rose-500/10 dark:bg-rose-500/15",
      activeBorder: "border-rose-500 dark:border-rose-400",
      activeRing: "ring-2 ring-rose-500/20 dark:ring-rose-400/20",
    },
    {
      id: "maintenance",
      label: "Maintenance",
      count: stats.maintenance,
      icon: Wrench,
      color: "text-purple-600 dark:text-purple-400",
      bgColor: "bg-purple-500/10 dark:bg-purple-500/15",
      activeBorder: "border-purple-500 dark:border-purple-400",
      activeRing: "ring-2 ring-purple-500/20 dark:ring-purple-400/20",
    },
    {
      id: "offline",
      label: "Offline",
      count: stats.offline,
      icon: WifiOff,
      color: "text-zinc-600 dark:text-zinc-400",
      bgColor: "bg-zinc-500/10 dark:bg-zinc-500/15",
      activeBorder: "border-zinc-500 dark:border-zinc-400",
      activeRing: "ring-2 ring-zinc-500/20 dark:ring-zinc-400/20",
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
      {kpiItems.map((item) => {
        const Icon = item.icon;
        const isActive = selectedStatusFilter === item.id;

        return (
          <button
            key={item.id}
            type="button"
            onClick={() =>
              onSelectStatusFilter && onSelectStatusFilter(item.id)
            }
            className={`group relative flex flex-col justify-between rounded-xl border bg-white p-3 text-left transition-all duration-200 ease-in-out hover:-translate-y-0.5 hover:shadow-md dark:bg-zinc-950 dark:hover:shadow-black/40 ${
              isActive
                ? `${item.activeBorder} ${item.activeRing} shadow-xs`
                : "border-zinc-200 dark:border-zinc-800"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 truncate">
                {item.label}
              </span>
              <div className={`rounded-lg p-1.5 ${item.bgColor} ${item.color}`}>
                <Icon className="h-3.5 w-3.5" />
              </div>
            </div>
            <div className="mt-1.5 flex items-baseline justify-between">
              <span className="text-xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-50">
                {item.count}
              </span>
              {isActive && (
                <span className="text-[9px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Active
                </span>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}
