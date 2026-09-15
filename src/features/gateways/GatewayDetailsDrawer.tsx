"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  X,
  Radio,
  MapPin,
  Trash2,
  Pencil,
  Power,
  ExternalLink,
  Copy,
  Check,
  Battery,
  Cpu,
  Activity,
  Plus,
  Maximize2,
  Minimize2,
  ChevronRight,
  Search,
  Building2,
  Shield,
  Loader2,
} from "lucide-react";
import dynamic from "next/dynamic";
import { GatewayRecord } from "@/services/gateway.service";
import { BinStatusEnum } from "@/services/bin.service";

const GatewayLocationPreviewMap = dynamic(
  () => import("@/components/map/GatewayLocationPreviewMap"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[180px] w-full items-center justify-center rounded-2xl border border-zinc-200 bg-zinc-100 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900">
        <Loader2 className="h-4 w-4 animate-spin text-blue-500 mr-2" />
        <span>Loading map preview...</span>
      </div>
    ),
  },
);

interface GatewayDetailsDrawerProps {
  gateway: GatewayRecord | null;
  onClose: () => void;
  onEdit: (gateway: GatewayRecord) => void;
  onManageBins: (gateway: GatewayRecord) => void;
  onToggleStatus: (gateway: GatewayRecord) => void;
  onDelete: (gateway: GatewayRecord) => void;
  onUnassignBin: (gatewayId: string, binId: string) => Promise<void>;
  canManage?: boolean | ((gateway: GatewayRecord | null) => boolean);
  initialTab?: TabType;
}

type TabType = "overview" | "bins" | "specs";

function formatRelativeTime(dateString?: string | null): string {
  if (!dateString) return "Never";
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return "Never";

  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSeconds < 60) return "Just now";
  if (diffSeconds < 3600) return `${Math.floor(diffSeconds / 60)}m ago`;
  if (diffSeconds < 86400) return `${Math.floor(diffSeconds / 3600)}h ago`;
  return `${Math.floor(diffSeconds / 86400)}d ago`;
}

function getBinStatusBadge(status?: BinStatusEnum): {
  bg: string;
  dot: string;
  label: string;
} {
  switch (status) {
    case BinStatusEnum.AVAILABLE:
      return {
        bg: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-800/60",
        dot: "bg-emerald-500",
        label: "Available",
      };
    case BinStatusEnum.WARNING:
      return {
        bg: "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200/80 dark:border-amber-800/60",
        dot: "bg-amber-500",
        label: "Warning",
      };
    case BinStatusEnum.FULL:
      return {
        bg: "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200/80 dark:border-rose-800/60",
        dot: "bg-rose-500",
        label: "Full",
      };
    case BinStatusEnum.MAINTENANCE:
      return {
        bg: "bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border-purple-200/80 dark:border-purple-800/60",
        dot: "bg-purple-500",
        label: "Maintenance",
      };
    case BinStatusEnum.OFFLINE:
    default:
      return {
        bg: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400 border-zinc-200 dark:border-zinc-700",
        dot: "bg-zinc-400",
        label: "Offline",
      };
  }
}

export default function GatewayDetailsDrawer({
  gateway,
  onClose,
  onEdit,
  onManageBins,
  onToggleStatus,
  onDelete,
  onUnassignBin,
  canManage: canManageProp = true,
  initialTab = "overview",
}: GatewayDetailsDrawerProps) {
  const canManage =
    typeof canManageProp === "function"
      ? gateway
        ? canManageProp(gateway)
        : false
      : canManageProp;
  const [copiedEui, setCopiedEui] = useState(false);
  const [unassigningBinId, setUnassigningBinId] = useState<string | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [activeTab, setActiveTab] = useState<TabType>(initialTab);
  const [binSearchQuery, setBinSearchQuery] = useState("");
  const [isClosing, setIsClosing] = useState(false);
  const [prevTrackKey, setPrevTrackKey] = useState(
    `${gateway?.id}_${initialTab}`,
  );

  if (prevTrackKey !== `${gateway?.id}_${initialTab}`) {
    setPrevTrackKey(`${gateway?.id}_${initialTab}`);
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }

  const hasGps = Boolean(
    gateway &&
    gateway.latitude !== null &&
    gateway.latitude !== undefined &&
    gateway.longitude !== null &&
    gateway.longitude !== undefined &&
    !isNaN(Number(gateway.latitude)) &&
    !isNaN(Number(gateway.longitude)),
  );

  // Animated close handler
  const handleAnimatedClose = useCallback(() => {
    setIsClosing(true);
    setTimeout(() => {
      onClose();
      setIsClosing(false);
    }, 220);
  }, [onClose]);

  // Close on Escape key press
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleAnimatedClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleAnimatedClose]);

  if (!gateway) return null;

  const handleCopyEui = () => {
    navigator.clipboard.writeText(gateway.eui);
    setCopiedEui(true);
    setTimeout(() => setCopiedEui(false), 2000);
  };

  const handleUnassign = async (binId: string) => {
    if (
      !confirm("Are you sure you want to unassign this bin from this gateway?")
    ) {
      return;
    }
    setUnassigningBinId(binId);
    try {
      await onUnassignBin(gateway.id, binId);
    } finally {
      setUnassigningBinId(null);
    }
  };

  const connectedBins = gateway.bins || [];

  const filteredBins = connectedBins.filter((b) => {
    if (!binSearchQuery.trim()) return true;
    const query = binSearchQuery.toLowerCase();
    return (
      b.name.toLowerCase().includes(query) ||
      b.deviceEui.toLowerCase().includes(query) ||
      (b.locationName && b.locationName.toLowerCase().includes(query))
    );
  });

  return (
    <>
      {/* Mobile backdrop for small screens (< lg) */}
      <div
        className={`fixed inset-0 z-40 bg-black/40 backdrop-blur-xs lg:hidden transition-opacity duration-200 ease-out ${
          isClosing ? "opacity-0" : "opacity-100 animate-in fade-in"
        }`}
        onClick={handleAnimatedClose}
        aria-hidden="true"
      />

      {/* Split-Pane Container */}
      <aside
        aria-label="Gateway Details Split-Pane"
        className={`fixed inset-y-0 right-0 z-50 lg:static lg:z-auto flex flex-col bg-white dark:bg-zinc-950 border-l border-zinc-200 dark:border-zinc-800 shadow-2xl lg:shadow-none h-full transition-all duration-300 ease-in-out shrink-0 overflow-hidden ${
          isClosing
            ? "translate-x-full opacity-0"
            : "translate-x-0 opacity-100 animate-in slide-in-from-right duration-300"
        } ${
          isExpanded
            ? "w-full sm:w-[580px] lg:w-[640px] xl:w-[720px]"
            : "w-full sm:w-[420px] lg:w-[440px] xl:w-[480px]"
        }`}
      >
        {/* Ambient Top Glow Bar */}
        <div
          className={`h-1.5 w-full shrink-0 transition-colors duration-500 ${
            gateway.isOnline
              ? "bg-gradient-to-r from-emerald-400 via-teal-500 to-cyan-500"
              : "bg-gradient-to-r from-rose-400 via-amber-500 to-zinc-400"
          }`}
        />

        {/* Split-Pane Top Header */}
        <div className="flex flex-col border-b border-zinc-100 dark:border-zinc-800/80 bg-zinc-50/70 dark:bg-zinc-900/50 backdrop-blur-md px-4 py-3 shrink-0">
          <div className="flex items-center justify-between gap-2">
            {/* Title & EUI */}
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border shadow-xs transition-all duration-300 ${
                  gateway.isOnline
                    ? "bg-emerald-500/10 text-emerald-600 border-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-800/50"
                    : "bg-rose-500/10 text-rose-600 border-rose-200/80 dark:bg-rose-500/15 dark:text-rose-400 dark:border-rose-800/50"
                }`}
              >
                <Radio className="h-4 w-4" />
                {gateway.isOnline && (
                  <span className="absolute -top-0.5 -right-0.5 flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                  </span>
                )}
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded-full border border-blue-200/60 dark:border-blue-800/50">
                    Gateway Pane
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border transition-all duration-300 ${
                      gateway.isOnline
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200/60 dark:bg-emerald-950/50 dark:text-emerald-400 dark:border-emerald-800/50"
                        : "bg-rose-50 text-rose-700 border-rose-200/60 dark:bg-rose-950/50 dark:text-rose-400 dark:border-rose-800/50"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full transition-colors duration-300 ${
                        gateway.isOnline ? "bg-emerald-500" : "bg-rose-500"
                      }`}
                    />
                    {gateway.isOnline ? "Online" : "Offline"}
                  </span>
                </div>
                <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100 truncate mt-0.5 transition-colors">
                  {gateway.name}
                </h2>
              </div>
            </div>

            {/* Header Control Buttons */}
            <div className="flex items-center gap-1 shrink-0">
              {/* Expand / Minimize Split Width Button (Desktop) */}
              <button
                type="button"
                onClick={() => setIsExpanded(!isExpanded)}
                className="hidden lg:flex items-center justify-center h-8 w-8 rounded-lg text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 transition-colors cursor-pointer"
                title={isExpanded ? "Collapse width" : "Expand width"}
              >
                {isExpanded ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
              </button>

              {/* Close Button */}
              <button
                type="button"
                onClick={handleAnimatedClose}
                className="flex items-center justify-center h-8 w-8 rounded-lg text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 transition-colors cursor-pointer"
                title="Close split pane (Esc)"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Quick Tab Selector */}
          <div className="mt-3 flex items-center gap-1 border-t border-zinc-200/60 dark:border-zinc-800/60 pt-2.5">
            <button
              type="button"
              onClick={() => setActiveTab("overview")}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                activeTab === "overview"
                  ? "bg-white text-blue-600 shadow-xs dark:bg-zinc-800 dark:text-blue-400 border border-zinc-200/80 dark:border-zinc-700/80"
                  : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              }`}
            >
              <Activity className="h-3.5 w-3.5" />
              <span>Overview</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("bins")}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                activeTab === "bins"
                  ? "bg-white text-blue-600 shadow-xs dark:bg-zinc-800 dark:text-blue-400 border border-zinc-200/80 dark:border-zinc-700/80"
                  : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              }`}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>SmartBins</span>
              <span
                className={`ml-0.5 rounded-full px-1.5 py-0.2 text-[10px] font-bold transition-colors ${
                  activeTab === "bins"
                    ? "bg-blue-100 text-blue-700 dark:bg-blue-900/60 dark:text-blue-300"
                    : "bg-zinc-200/80 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
                }`}
              >
                {connectedBins.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("specs")}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                activeTab === "specs"
                  ? "bg-white text-blue-600 shadow-xs dark:bg-zinc-800 dark:text-blue-400 border border-zinc-200/80 dark:border-zinc-700/80"
                  : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              }`}
            >
              <Cpu className="h-3.5 w-3.5" />
              <span>Hardware & Map</span>
            </button>
          </div>
        </div>

        {/* Scrollable Content Body with Gateway Transition Key */}
        <div
          key={gateway.id}
          className="flex-1 overflow-y-auto p-4 space-y-4 text-xs min-h-0 animate-in fade-in slide-in-from-right-3 duration-250 ease-out"
        >
          {/* TAB 1: OVERVIEW */}
          {activeTab === "overview" && (
            <div className="space-y-4 animate-in fade-in duration-200">
              {/* Telemetry Hero Card */}
              <div
                className={`rounded-2xl border p-3.5 transition-all duration-300 shadow-xs ${
                  gateway.isOnline
                    ? "border-emerald-200/90 bg-gradient-to-br from-emerald-50/80 via-emerald-50/40 to-transparent dark:border-emerald-900/50 dark:from-emerald-950/40 dark:via-emerald-950/20 dark:to-transparent"
                    : "border-rose-200/90 bg-gradient-to-br from-rose-50/80 via-rose-50/40 to-transparent dark:border-rose-900/50 dark:from-rose-950/40 dark:via-rose-950/20 dark:to-transparent"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="relative flex h-3.5 w-3.5 items-center justify-center">
                      {gateway.isOnline ? (
                        <>
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                        </>
                      ) : (
                        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500"></span>
                      )}
                    </div>
                    <div>
                      <div className="font-bold text-zinc-900 dark:text-zinc-100 text-sm">
                        {gateway.isOnline
                          ? "Active & Uplinking"
                          : "Offline / Unreachable"}
                      </div>
                      <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        {gateway.isOnline
                          ? "Healthy telemetry packet forwarder active"
                          : "No recent heartbeat signal recorded"}
                      </div>
                    </div>
                  </div>

                  {canManage && (
                    <button
                      type="button"
                      onClick={() => onToggleStatus(gateway)}
                      className={`flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-xl border transition-all shadow-2xs cursor-pointer active:scale-95 ${
                        gateway.isOnline
                          ? "bg-white hover:bg-amber-50 text-amber-700 border-amber-300/80 hover:border-amber-400 dark:bg-amber-950/40 dark:hover:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800"
                          : "bg-white hover:bg-emerald-50 text-emerald-700 border-emerald-300/80 hover:border-emerald-400 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800"
                      }`}
                      title="Toggle online/offline status manually"
                    >
                      <Power className="h-3.5 w-3.5" />
                      <span>
                        {gateway.isOnline ? "Force Offline" : "Set Online"}
                      </span>
                    </button>
                  )}
                </div>

                {/* Key Metrics Grid */}
                <div className="mt-3.5 grid grid-cols-2 gap-2.5 pt-3 border-t border-zinc-200/60 dark:border-zinc-800/60">
                  <div className="rounded-xl bg-white/70 dark:bg-zinc-900/60 border border-zinc-200/60 dark:border-zinc-800/60 p-2.5">
                    <span className="text-zinc-400 dark:text-zinc-500 text-[10px] font-bold uppercase tracking-wider block">
                      Last Uplink Heartbeat
                    </span>
                    <span className="font-semibold text-zinc-900 dark:text-zinc-100 text-xs mt-0.5 block">
                      {formatRelativeTime(gateway.lastSeenAt)}
                    </span>
                    <span className="text-[10px] text-zinc-400 font-mono truncate block">
                      {gateway.lastSeenAt
                        ? new Date(gateway.lastSeenAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                            second: "2-digit",
                          })
                        : "No telemetry yet"}
                    </span>
                  </div>

                  <div className="rounded-xl bg-white/70 dark:bg-zinc-900/60 border border-zinc-200/60 dark:border-zinc-800/60 p-2.5">
                    <span className="text-zinc-400 dark:text-zinc-500 text-[10px] font-bold uppercase tracking-wider block">
                      Connected Bins
                    </span>
                    <span className="font-semibold text-zinc-900 dark:text-zinc-100 text-xs mt-0.5 block">
                      {connectedBins.length} Smart{" "}
                      {connectedBins.length === 1 ? "Bin" : "Bins"}
                    </span>
                    <span className="text-[10px] text-blue-600 dark:text-blue-400 font-medium truncate block">
                      {connectedBins.length > 0
                        ? `${connectedBins.filter((b) => b.status?.status === BinStatusEnum.FULL).length} full / warning`
                        : "0 assigned"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Quick EUI & Specs Summary Card */}
              <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-3.5 space-y-3 dark:border-zinc-800/80 dark:bg-zinc-900/40">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-300">
                    <Cpu className="h-3.5 w-3.5 text-zinc-400" />
                    <span className="font-semibold">
                      Gateway EUI Identifier
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono font-bold text-zinc-900 dark:text-zinc-100 bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 px-2 py-0.5 rounded-md text-[11px] shadow-2xs">
                      {gateway.eui}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyEui}
                      className="p-1 rounded-md bg-white hover:bg-zinc-100 dark:bg-zinc-800 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700 text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100 transition-colors shadow-2xs cursor-pointer active:scale-90"
                      title="Copy EUI"
                    >
                      {copiedEui ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-zinc-200/60 dark:border-zinc-800/60 pt-2.5">
                  <div className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-300">
                    <MapPin className="h-3.5 w-3.5 text-zinc-400" />
                    <span>Location Area</span>
                  </div>
                  <span className="font-medium text-zinc-900 dark:text-zinc-100">
                    {gateway.locationName || "Unassigned"}
                  </span>
                </div>

                {gateway.district && (
                  <div className="flex items-center justify-between text-zinc-600 dark:text-zinc-300">
                    <div className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-300">
                      <Building2 className="h-3.5 w-3.5 text-zinc-400" />
                      <span>District Jurisdiction</span>
                    </div>
                    <span className="font-medium text-zinc-900 dark:text-zinc-100">
                      {gateway.district}
                    </span>
                  </div>
                )}

                {gateway.description && (
                  <div className="border-t border-zinc-200/60 dark:border-zinc-800/60 pt-2.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 block mb-1">
                      Notes / Description
                    </span>
                    <p className="text-zinc-600 dark:text-zinc-300 text-xs leading-relaxed bg-white/60 dark:bg-zinc-800/40 p-2 rounded-lg border border-zinc-200/50 dark:border-zinc-800/50">
                      {gateway.description}
                    </p>
                  </div>
                )}
              </div>

              {/* Geospatial Deployment Map Preview Card */}
              <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-3.5 space-y-2.5 dark:border-zinc-800/80 dark:bg-zinc-900/40">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-zinc-800 dark:text-zinc-200 font-semibold">
                    <MapPin className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                    <span>Deployment Site & Map</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("specs")}
                    className="text-[10px] font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 cursor-pointer"
                  >
                    Hardware & Map &rarr;
                  </button>
                </div>

                {hasGps ? (
                  <GatewayLocationPreviewMap
                    latitude={Number(gateway.latitude)}
                    longitude={Number(gateway.longitude)}
                    gatewayName={gateway.name}
                    eui={gateway.eui}
                    locationName={gateway.locationName}
                    district={gateway.district}
                    isOnline={gateway.isOnline}
                    connectedBins={connectedBins}
                    height="185px"
                  />
                ) : (
                  <div className="rounded-xl border border-dashed border-zinc-200 bg-white/70 p-4 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-850 dark:text-zinc-400 space-y-1.5">
                    <MapPin className="h-5 w-5 mx-auto text-zinc-400 opacity-60" />
                    <p className="font-semibold text-zinc-700 dark:text-zinc-300">
                      No GPS coordinates mapped for this gateway
                    </p>
                    <p className="text-[11px] text-zinc-400">
                      Pin the deployment location on the map to monitor wireless
                      telemetry coverage.
                    </p>
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => onEdit(gateway)}
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200/60 dark:border-blue-800/60 px-2.5 py-1 text-[11px] font-semibold hover:bg-blue-100/70 transition-colors cursor-pointer mt-1"
                      >
                        <Pencil className="h-3 w-3" />
                        <span>Add GPS Location</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Connected Bins Quick Preview */}
              <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-3.5 dark:border-zinc-800/80 dark:bg-zinc-900/40">
                <div className="flex items-center justify-between mb-2.5">
                  <div className="flex items-center gap-1.5">
                    <Trash2 className="h-3.5 w-3.5 text-zinc-400" />
                    <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                      SmartBin Fleet ({connectedBins.length})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("bins")}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 cursor-pointer"
                  >
                    <span>View all</span>
                    <ChevronRight className="h-3 w-3" />
                  </button>
                </div>

                {connectedBins.length === 0 ? (
                  <div className="text-center py-4 text-zinc-400">
                    <p className="text-xs">
                      No SmartBins assigned to this gateway yet.
                    </p>
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => onManageBins(gateway)}
                        className="mt-2 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        + Assign smart bins now
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {connectedBins.slice(0, 3).map((bin) => {
                      const statusStyle = getBinStatusBadge(bin.status?.status);
                      return (
                        <div
                          key={bin.id}
                          className="flex items-center justify-between p-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200/60 dark:border-zinc-800/60 text-xs transition-colors hover:border-zinc-300 dark:hover:border-zinc-700"
                        >
                          <div className="min-w-0 pr-2">
                            <div className="font-medium text-zinc-900 dark:text-zinc-100 truncate">
                              {bin.name}
                            </div>
                            <div className="text-[10px] font-mono text-zinc-400 truncate">
                              {bin.deviceEui}
                            </div>
                          </div>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${statusStyle.bg}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${statusStyle.dot}`}
                            />
                            {statusStyle.label}
                          </span>
                        </div>
                      );
                    })}
                    {connectedBins.length > 3 && (
                      <div className="text-center pt-1">
                        <span className="text-[11px] text-zinc-400">
                          +{connectedBins.length - 3} more connected bins
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: CONNECTED SMARTBINS */}
          {activeTab === "bins" && (
            <div className="space-y-3 animate-in fade-in duration-200">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-zinc-900 dark:text-zinc-100 text-xs">
                    Connected SmartBins
                  </h3>
                  <p className="text-[11px] text-zinc-400">
                    SmartBins routing telemetry uplinks via this gateway
                  </p>
                </div>

                {canManage && (
                  <button
                    type="button"
                    onClick={() => onManageBins(gateway)}
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 px-2.5 py-1.5 text-xs font-semibold text-blue-600 hover:bg-blue-100 dark:text-blue-400 shadow-2xs cursor-pointer active:scale-95"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Link Bins</span>
                  </button>
                )}
              </div>

              {/* Search Filter for Bins */}
              {connectedBins.length > 0 && (
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                  <input
                    type="text"
                    placeholder="Filter assigned bins..."
                    value={binSearchQuery}
                    onChange={(e) => setBinSearchQuery(e.target.value)}
                    className="h-8 w-full rounded-lg border border-zinc-200 bg-zinc-50/50 pl-8 pr-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-blue-500 focus:bg-white focus:outline-hidden dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 transition-colors"
                  />
                </div>
              )}

              {/* Bins List */}
              {connectedBins.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/20 p-6 text-center">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-400 mb-2">
                    <Trash2 className="h-5 w-5" />
                  </div>
                  <p className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                    No smart bins assigned
                  </p>
                  <p className="text-[11px] text-zinc-400 dark:text-zinc-500 max-w-[220px] mt-0.5">
                    Connect smart bins in this gateway range to start routing
                    sensor data.
                  </p>
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => onManageBins(gateway)}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 shadow-xs cursor-pointer active:scale-95"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Link SmartBins</span>
                    </button>
                  )}
                </div>
              ) : filteredBins.length === 0 ? (
                <div className="p-4 text-center text-zinc-400 text-xs">
                  No smart bins match &quot;{binSearchQuery}&quot;
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredBins.map((bin) => {
                    const statusStyle = getBinStatusBadge(bin.status?.status);
                    const fillPct = bin.status?.fillLevelPct ?? 0;
                    const isUnassigning = unassigningBinId === bin.id;

                    return (
                      <div
                        key={bin.id}
                        className="group flex flex-col gap-2 rounded-2xl border border-zinc-200/80 bg-white p-3 shadow-xs hover:border-zinc-300 dark:border-zinc-800/80 dark:bg-zinc-900/60 dark:hover:border-zinc-700 transition-all duration-200"
                      >
                        <div className="flex items-center justify-between">
                          <div className="min-w-0 pr-2">
                            <h4 className="font-bold text-zinc-900 dark:text-zinc-100 text-xs truncate">
                              {bin.name}
                            </h4>
                            <span className="font-mono text-[10px] text-zinc-400 tracking-wider">
                              {bin.deviceEui}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusStyle.bg}`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${statusStyle.dot}`}
                              />
                              {statusStyle.label}
                            </span>

                            {canManage && (
                              <button
                                type="button"
                                onClick={() => handleUnassign(bin.id)}
                                disabled={isUnassigning}
                                className="rounded-lg p-1 text-zinc-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 transition-colors cursor-pointer"
                                title="Unassign bin from gateway"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Fill level progress & Battery */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
                            <span className="font-medium">
                              Fill Level: {fillPct}%
                            </span>
                            {bin.status?.batteryPct !== undefined &&
                              bin.status?.batteryPct !== null && (
                                <span className="flex items-center gap-1 text-[10px] font-medium text-zinc-600 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 rounded">
                                  <Battery className="h-3 w-3 text-zinc-400" />
                                  {bin.status.batteryPct}%
                                </span>
                              )}
                          </div>

                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${
                                fillPct >= 90
                                  ? "bg-gradient-to-r from-rose-500 to-red-600"
                                  : fillPct >= 75
                                    ? "bg-gradient-to-r from-amber-400 to-orange-500"
                                    : "bg-gradient-to-r from-blue-500 to-cyan-500"
                              }`}
                              style={{
                                width: `${Math.min(100, Math.max(0, fillPct))}%`,
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: HARDWARE & MAP */}
          {activeTab === "specs" && (
            <div className="space-y-4 animate-in fade-in duration-200">
              {/* Hardware Specifications */}
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 px-0.5">
                  <Cpu className="h-3.5 w-3.5 text-zinc-400" />
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Hardware Specifications
                  </h3>
                </div>

                <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-4 space-y-3 dark:border-zinc-800/80 dark:bg-zinc-900/40">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-zinc-500 dark:text-zinc-400 font-medium">
                      Gateway EUI
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-medium text-zinc-900 dark:text-zinc-100 bg-white dark:bg-zinc-800/90 border border-zinc-200/80 dark:border-zinc-700/60 px-2.5 py-1 rounded-lg text-xs tracking-wider shadow-2xs">
                        {gateway.eui}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyEui}
                        className="flex items-center justify-center h-7 w-7 rounded-lg border border-zinc-200/80 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100 transition-colors shadow-2xs cursor-pointer active:scale-90"
                        title="Copy EUI"
                      >
                        {copiedEui ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-zinc-200/70 pt-2.5 dark:border-zinc-800/70">
                    <span className="text-zinc-500 dark:text-zinc-400 font-medium">
                      Protocol & Stack
                    </span>
                    <span className="font-medium text-zinc-900 dark:text-zinc-100">
                      LoRaWAN 1.0.3 / Semtech Packet Forwarder
                    </span>
                  </div>

                  {gateway.description && (
                    <div className="border-t border-zinc-200/70 pt-2.5 dark:border-zinc-800/70">
                      <span className="text-zinc-400 dark:text-zinc-500 text-[10px] font-medium uppercase tracking-wider block mb-1">
                        Description & Notes
                      </span>
                      <div className="rounded-xl bg-white/70 dark:bg-zinc-900/80 border border-zinc-200/60 dark:border-zinc-800/60 p-2.5 text-zinc-700 dark:text-zinc-300 text-xs leading-relaxed">
                        {gateway.description}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Deployment Location & GPS */}
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 px-0.5">
                  <MapPin className="h-3.5 w-3.5 text-zinc-400" />
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Deployment Location
                  </h3>
                </div>

                <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-4 space-y-3 dark:border-zinc-800/80 dark:bg-zinc-900/40">
                  {gateway.district && (
                    <div className="flex items-center justify-between gap-2 border-b border-zinc-200/70 pb-2.5 dark:border-zinc-800/70">
                      <span className="text-zinc-500 dark:text-zinc-400 font-medium flex items-center gap-1">
                        <Shield className="h-3 w-3 text-blue-500" />
                        District Jurisdiction
                      </span>
                      <span className="font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 border border-blue-200/60 dark:border-blue-800/50 px-2.5 py-0.5 rounded-full text-xs shadow-2xs">
                        {gateway.district}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-zinc-500 dark:text-zinc-400 font-medium">
                      Zone / Site Name
                    </span>
                    <span className="font-semibold text-zinc-900 dark:text-zinc-100 bg-white dark:bg-zinc-800/90 border border-zinc-200/80 dark:border-zinc-700/60 px-2.5 py-1 rounded-lg text-xs shadow-2xs">
                      {gateway.locationName || "Unspecified Zone"}
                    </span>
                  </div>

                  {hasGps ? (
                    <div className="space-y-2 border-t border-zinc-200/70 pt-2.5 dark:border-zinc-800/70">
                      <div className="flex items-center justify-between">
                        <span className="text-zinc-500 dark:text-zinc-400 font-medium">
                          GPS Coordinates
                        </span>
                        <a
                          href={`https://www.google.com/maps?q=${gateway.latitude},${gateway.longitude}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 bg-blue-50/80 hover:bg-blue-100/80 dark:bg-blue-950/50 dark:hover:bg-blue-900/50 border border-blue-200/70 dark:border-blue-800/60 px-2.5 py-1 rounded-lg transition-colors shadow-2xs"
                        >
                          <span>
                            {Number(gateway.latitude).toFixed(6)},{" "}
                            {Number(gateway.longitude).toFixed(6)}
                          </span>
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                      </div>

                      {/* Embedded Live Map */}
                      <div className="pt-1">
                        <GatewayLocationPreviewMap
                          latitude={Number(gateway.latitude)}
                          longitude={Number(gateway.longitude)}
                          gatewayName={gateway.name}
                          eui={gateway.eui}
                          locationName={gateway.locationName}
                          district={gateway.district}
                          isOnline={gateway.isOnline}
                          connectedBins={connectedBins}
                          height="220px"
                          zoom={15}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="border-t border-zinc-200/70 pt-2 text-zinc-400 text-[11px] italic dark:border-zinc-800/70">
                      No GPS coordinates registered for this gateway.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Split-Pane Footer Actions */}
        {canManage && (
          <div className="border-t border-zinc-200/80 p-3.5 dark:border-zinc-800/80 bg-zinc-50/80 dark:bg-zinc-900/60 backdrop-blur-md shrink-0">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onEdit(gateway)}
                className="flex items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 hover:border-zinc-300 dark:border-zinc-700/80 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700 transition-all shadow-2xs active:scale-[0.98] cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
                <span>Edit Gateway</span>
              </button>

              <button
                type="button"
                onClick={() => onDelete(gateway)}
                className="flex items-center justify-center gap-2 rounded-xl border border-rose-200/90 bg-rose-50/80 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100/90 hover:border-rose-300 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-900/50 transition-all shadow-2xs active:scale-[0.98] cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
                <span>Delete Gateway</span>
              </button>
            </div>
          </div>
        )}
      </aside>
    </>
  );
}
