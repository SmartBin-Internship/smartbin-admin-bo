"use client";

import React from "react";
import { Radio, MapPin, Trash2, Clock, Eye } from "lucide-react";
import { GatewayRecord } from "@/services/gateway.service";
import GatewayActionMenu from "./GatewayActionMenu";

interface GatewayCardsViewProps {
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
  if (diffSeconds < 3600) return `${Math.floor(diffSeconds / 60)} mins ago`;
  if (diffSeconds < 86400) return `${Math.floor(diffSeconds / 3600)} hrs ago`;
  if (diffSeconds < 604800)
    return `${Math.floor(diffSeconds / 86400)} days ago`;
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function GatewayCardsView({
  gateways,
  loading,
  selectedGatewayId,
  onSelectGateway,
  onEditGateway,
  onManageBins,
  onToggleStatus,
  onDeleteGateway,
  canManage = true,
}: GatewayCardsViewProps) {
  const isSplitOpen = Boolean(selectedGatewayId);

  if (loading) {
    return (
      <div
        className={`grid gap-4 transition-all duration-300 animate-pulse ${
          isSplitOpen
            ? "grid-cols-1 xl:grid-cols-2"
            : "grid-cols-1 md:grid-cols-2 lg:grid-cols-3"
        }`}
      >
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <div
            key={n}
            className="h-44 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900 shadow-xs"
          />
        ))}
      </div>
    );
  }

  if (gateways.length === 0) {
    return (
      <div className="rounded-2xl border border-zinc-200 bg-white p-12 text-center dark:border-zinc-800 dark:bg-zinc-950 shadow-xs animate-in fade-in duration-300">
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
    <div
      className={`grid gap-4 transition-all duration-300 ease-in-out animate-in fade-in duration-200 ${
        isSplitOpen
          ? "grid-cols-1 xl:grid-cols-2"
          : "grid-cols-1 md:grid-cols-2 lg:grid-cols-3"
      }`}
    >
      {gateways.map((gw) => {
        const isSelected = selectedGatewayId === gw.id;
        const connectedCount =
          gw.connectedBinsCount !== undefined
            ? gw.connectedBinsCount
            : gw.bins
              ? gw.bins.length
              : 0;

        return (
          <div
            key={gw.id}
            className={`group relative flex flex-col justify-between rounded-2xl border bg-white p-4.5 text-left transition-all duration-200 dark:bg-zinc-900 ${
              isSelected
                ? "border-blue-500 ring-2 ring-blue-500/25 dark:border-blue-400 dark:ring-blue-400/30 shadow-md bg-blue-50/20 dark:bg-blue-950/20"
                : "border-zinc-200/90 dark:border-zinc-800 shadow-xs hover:border-zinc-300 dark:hover:border-zinc-700"
            }`}
          >
            {/* Top Row: Icon + Name + Action Menu */}
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                      gw.isOnline
                        ? "bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400"
                        : "bg-rose-500/10 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400"
                    }`}
                  >
                    <Radio className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-sm text-zinc-900 dark:text-zinc-100 truncate">
                      {gw.name}
                    </h3>
                    <span className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400 bg-zinc-100 dark:bg-zinc-800/80 px-1.5 py-0.5 rounded truncate inline-block mt-0.5">
                      {gw.eui}
                    </span>
                  </div>
                </div>

                <div className="shrink-0">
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
              </div>

              {/* Status & Location Info */}
              <div className="mt-3.5 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-zinc-500 dark:text-zinc-400">
                    Status:
                  </span>
                  {gw.isOnline ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400 border border-emerald-200/50 dark:border-emerald-800/50 transition-colors">
                      <span className="relative flex h-1.5 w-1.5">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500"></span>
                      </span>
                      Online
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700 dark:bg-rose-950/50 dark:text-rose-400 border border-rose-200/50 dark:border-rose-800/50 transition-colors">
                      <span className="inline-flex rounded-full h-1.5 w-1.5 bg-rose-500"></span>
                      Offline
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-zinc-500 dark:text-zinc-400 flex items-center gap-1">
                    <MapPin className="h-3 w-3" /> Location:
                  </span>
                  <div className="flex flex-col items-end truncate max-w-[150px]">
                    <span className="font-medium text-zinc-800 dark:text-zinc-200 truncate">
                      {gw.locationName || "Unspecified"}
                    </span>
                    {gw.district && (
                      <span className="text-[10px] text-zinc-400 dark:text-zinc-500 truncate">
                        {gw.district}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-zinc-500 dark:text-zinc-400 flex items-center gap-1">
                    <Clock className="h-3 w-3" /> Last Seen:
                  </span>
                  <span className="font-medium text-zinc-700 dark:text-zinc-300">
                    {formatRelativeTime(gw.lastSeenAt)}
                  </span>
                </div>
              </div>
            </div>

            {/* Bottom Row: Connected Bins & Quick Actions */}
            <div className="mt-3.5 pt-2.5 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 font-semibold bg-blue-50 dark:bg-blue-950/40 px-2 py-0.5 rounded-lg text-[11px] transition-colors">
                <Trash2 className="h-3.5 w-3.5" />
                <span>{connectedCount} Connected Bins</span>
              </span>

              <button
                type="button"
                onClick={() => onSelectGateway(gw)}
                className="flex items-center gap-1 text-xs font-semibold text-zinc-600 hover:text-blue-600 dark:text-zinc-400 dark:hover:text-blue-400 transition-colors cursor-pointer"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>Details</span>
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
