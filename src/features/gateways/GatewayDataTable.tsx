"use client";

import React from "react";
import { Radio, MapPin, Trash2, Clock } from "lucide-react";
import { GatewayRecord } from "@/services/gateway.service";
import GatewayActionMenu from "./GatewayActionMenu";

interface GatewayDataTableProps {
  gateways: GatewayRecord[];
  loading: boolean;
  selectedGatewayId?: string | null;
  onSelectGateway: (
    gateway: GatewayRecord,
    tab?: "overview" | "bins" | "specs",
  ) => void;
  onEditGateway?: (gateway: GatewayRecord) => void;
  onManageBins?: (gateway: GatewayRecord) => void;
  onToggleStatus?: (gateway: GatewayRecord) => void;
  onDeleteGateway?: (gateway: GatewayRecord) => void;
  canManage?: boolean | ((gateway: GatewayRecord) => boolean);
}

function formatRelativeTime(dateString?: string | null): string {
  if (!dateString) return "Never";
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return "Never";

  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSeconds < 60) return "Just now";
  if (diffSeconds < 3600) return `${Math.floor(diffSeconds / 60)}m ago`;
  if (diffSeconds < 86400) return `${Math.floor(diffSeconds / 3600)}h ago`;
  if (diffSeconds < 604800) return `${Math.floor(diffSeconds / 86400)}d ago`;
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export default function GatewayDataTable({
  gateways,
  loading,
  selectedGatewayId,
  onSelectGateway,
  onEditGateway,
  onManageBins,
  onToggleStatus,
  onDeleteGateway,
  canManage = true,
}: GatewayDataTableProps) {
  if (loading) {
    return (
      <div className="rounded-2xl border border-zinc-200 bg-white p-12 text-center dark:border-zinc-800 dark:bg-zinc-950 shadow-xs">
        <div className="inline-flex h-10 w-10 animate-spin items-center justify-center rounded-full border-2 border-blue-600 border-t-transparent text-blue-600 dark:border-blue-400 dark:border-t-transparent" />
        <p className="mt-3 text-xs font-medium text-zinc-500 dark:text-zinc-400">
          Loading gateway fleet...
        </p>
      </div>
    );
  }

  if (gateways.length === 0) {
    return (
      <div className="rounded-2xl border border-zinc-200 bg-white p-12 text-center dark:border-zinc-800 dark:bg-zinc-950 shadow-xs">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-zinc-100 text-zinc-400 dark:bg-zinc-900 dark:text-zinc-500">
          <Radio className="h-6 w-6" />
        </div>
        <h3 className="mt-3 text-sm font-bold text-zinc-900 dark:text-zinc-100">
          No Gateways Found
        </h3>
        <p className="mx-auto mt-1 max-w-sm text-xs text-zinc-500 dark:text-zinc-400">
          No gateways match the current filter or search criteria.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xs dark:border-zinc-800 dark:bg-zinc-950">
      <table className="w-full table-fixed text-left text-xs">
        <colgroup>
          <col className="w-auto" />
          <col className="w-[100px] sm:w-[120px]" />
          <col className="hidden md:table-column w-[160px]" />
          <col className="hidden sm:table-column w-[100px]" />
          <col className="hidden lg:table-column w-[130px]" />
          <col className="w-[48px]" />
        </colgroup>

        <thead className="border-b border-zinc-200/90 bg-zinc-50/90 text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/80 dark:text-zinc-400 select-none">
          <tr>
            <th className="py-3 px-3.5">Gateway</th>
            <th className="py-3 px-2">Status</th>
            <th className="hidden md:table-cell py-3 px-2">Location</th>
            <th className="hidden sm:table-cell py-3 px-2 text-center">Bins</th>
            <th className="hidden lg:table-cell py-3 px-3">Last Uplink</th>
            <th className="py-3 pr-3 text-right">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>

        <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/60 font-normal">
          {gateways.map((gw) => {
            const isSelected = selectedGatewayId === gw.id;
            const connectedCount =
              gw.connectedBinsCount !== undefined
                ? gw.connectedBinsCount
                : gw.bins
                  ? gw.bins.length
                  : 0;

            return (
              <tr
                key={gw.id}
                className={`transition-colors duration-150 ${
                  isSelected
                    ? "bg-blue-50/70 dark:bg-blue-950/30 border-l-4 border-l-blue-600 dark:border-l-blue-400"
                    : "hover:bg-zinc-50/80 dark:hover:bg-zinc-900/40 border-l-4 border-l-transparent"
                }`}
              >
                {/* Gateway Name & EUI */}
                <td className="py-2.5 px-3.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                        gw.isOnline
                          ? "bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400"
                          : "bg-rose-500/10 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400"
                      }`}
                    >
                      <Radio className="h-4 w-4 shrink-0" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-bold truncate text-xs text-zinc-900 dark:text-zinc-100">
                          {gw.name}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
                        <span className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400 bg-zinc-100 dark:bg-zinc-800/80 px-1.5 py-0.2 rounded truncate">
                          {gw.eui}
                        </span>
                      </div>
                    </div>
                  </div>
                </td>

                {/* Status Badge */}
                <td className="py-2.5 px-2">
                  <div className="flex items-center">
                    {gw.isOnline ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/50">
                        <span className="relative flex h-1.5 w-1.5 shrink-0">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500"></span>
                        </span>
                        <span className="truncate">Online</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-950/50 dark:text-rose-400 border border-rose-200/60 dark:border-rose-800/50">
                        <span className="inline-flex rounded-full h-1.5 w-1.5 bg-rose-500 shrink-0"></span>
                        <span className="truncate">Offline</span>
                      </span>
                    )}
                  </div>
                </td>

                {/* Location */}
                <td className="hidden md:table-cell py-2.5 px-2 text-zinc-600 dark:text-zinc-300">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <MapPin className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
                    <div className="flex flex-col min-w-0">
                      <span className="truncate text-xs font-medium text-zinc-800 dark:text-zinc-200">
                        {gw.locationName || "No location"}
                      </span>
                      {gw.district && (
                        <span className="text-[10px] text-zinc-400 dark:text-zinc-500 truncate">
                          {gw.district}
                        </span>
                      )}
                    </div>
                  </div>
                </td>

                {/* Connected Bins */}
                <td className="hidden sm:table-cell py-2.5 px-2 text-center">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                      connectedCount > 0
                        ? "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800/50"
                        : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800/60 dark:text-zinc-400"
                    }`}
                  >
                    <Trash2 className="h-3 w-3 shrink-0" />
                    <span>{connectedCount}</span>
                  </span>
                </td>

                {/* Last Heartbeat */}
                <td className="hidden lg:table-cell py-2.5 px-3 text-zinc-500 dark:text-zinc-400">
                  <div className="flex items-center gap-1 min-w-0">
                    <Clock className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
                    <span className="truncate text-xs">
                      {formatRelativeTime(gw.lastSeenAt)}
                    </span>
                  </div>
                </td>

                {/* Actions Menu */}
                <td className="py-2.5 pr-3 text-right">
                  <div className="flex items-center justify-end">
                    <GatewayActionMenu
                      gateway={gw}
                      onViewDetails={onSelectGateway}
                      onViewMap={(g) => onSelectGateway(g, "specs")}
                      onEdit={onEditGateway}
                      onManageBins={onManageBins}
                      onToggleStatus={onToggleStatus}
                      onDelete={onDeleteGateway}
                      canManage={
                        typeof canManage === "function"
                          ? canManage(gw)
                          : canManage
                      }
                    />
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
