"use client";

import React, { useState } from "react";
import {
  X,
  MapPin,
  Radio,
  Trash2,
  Database,
  Server,
  Activity,
  CheckCircle2,
  Wrench,
  Copy,
  Check,
  Signal,
  WifiOff,
  Battery,
  User,
  Building2,
  ShieldAlert,
} from "lucide-react";
import {
  AlertItem,
  AlertSourceType,
  formatAlertProblemText,
} from "@/services/alert.service";

interface AlertDetailsDrawerProps {
  alert: AlertItem | null;
  onClose: () => void;
  onAcknowledge: (alert: AlertItem) => void;
  onToggleMaintenance: (alert: AlertItem) => void;
  onOpenResolve: (alert: AlertItem) => void;
  canManage?: boolean;
  canManageAlert?: (alert: AlertItem) => boolean;
}

export default function AlertDetailsDrawer({
  alert,
  onClose,
  onAcknowledge,
  onToggleMaintenance,
  onOpenResolve,
  canManage = true,
  canManageAlert,
}: AlertDetailsDrawerProps) {
  const [copiedText, setCopiedText] = useState<string | null>(null);

  if (!alert) return null;

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(label);
    setTimeout(() => setCopiedText(null), 2000);
  };

  const getSourceIcon = (type: AlertSourceType) => {
    switch (type) {
      case "GATEWAY":
        return <Radio className="w-5 h-5 text-emerald-500" />;
      case "SMARTBIN":
        return <Trash2 className="w-5 h-5 text-blue-500" />;
      case "DATABASE":
        return <Database className="w-5 h-5 text-purple-500" />;
      case "SERVER":
        return <Server className="w-5 h-5 text-indigo-500" />;
      case "INTEGRATION":
      case "NETWORK":
      default:
        return <Activity className="w-5 h-5 text-amber-500" />;
    }
  };

  const isCritical = alert.severity === "CRITICAL";
  const isWarning = alert.severity === "WARNING";

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-zinc-950/40 backdrop-blur-xs transition-opacity animate-in fade-in"
        onClick={onClose}
      />

      {/* Slide-over Drawer Panel */}
      <aside className="fixed inset-y-0 right-0 z-50 w-full sm:w-[480px] lg:w-[540px] bg-white dark:bg-zinc-950 border-l border-zinc-200 dark:border-zinc-800 shadow-2xl flex flex-col animate-in slide-in-from-right duration-250">
        {/* Drawer Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black tracking-wide ${
                isCritical
                  ? "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-900/50"
                  : isWarning
                    ? "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-900/50"
                    : "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-900/50"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  isCritical
                    ? "bg-rose-500 animate-pulse"
                    : isWarning
                      ? "bg-amber-500"
                      : "bg-blue-500"
                }`}
              />
              {alert.severity}
            </span>

            <span
              className={`text-[10px] font-extrabold px-2 py-0.5 rounded border uppercase tracking-wider ${
                alert.status === "NEW"
                  ? "border-rose-200 text-rose-600 bg-rose-50 dark:bg-rose-950/40"
                  : alert.status === "ACK"
                    ? "border-amber-200 text-amber-600 bg-amber-50 dark:bg-amber-950/40"
                    : "border-emerald-200 text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40"
              }`}
            >
              {alert.status === "ACK" ? "ACKNOWLEDGED" : alert.status}
            </span>

            {alert.isUnderMaintenance && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 text-[10px] font-extrabold uppercase tracking-wider">
                <Wrench className="w-3 h-3" />
                Maintenance
              </span>
            )}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Drawer Body Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-thin">
          {/* Title, Owner & Description */}
          <div>
            <h2 className="text-lg font-bold text-zinc-900 dark:text-white leading-tight">
              {alert.title}
            </h2>
            {alert.ownerName && (
              <div className="flex items-center gap-1.5 mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                <User className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500 shrink-0" />
                <span>Owner:</span>
                <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                  {alert.ownerName}
                </span>
              </div>
            )}
            <div className="text-xs text-zinc-700 dark:text-zinc-300 mt-2.5 leading-relaxed bg-zinc-50 dark:bg-zinc-900/60 p-3.5 rounded-xl border border-zinc-100 dark:border-zinc-800">
              <span className="font-bold text-zinc-900 dark:text-zinc-100">
                Problem:{" "}
              </span>
              <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                {formatAlertProblemText(alert.description)}
              </span>
            </div>

            {alert.sourceType === "GATEWAY" && alert.status !== "RESOLVED" && (
              <div className="flex items-start gap-2.5 mt-3 p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/50 text-xs text-blue-800 dark:text-blue-300">
                <Radio className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                <div className="leading-relaxed">
                  <span className="font-bold">
                    Automated Gateway Resolution:
                  </span>{" "}
                  This alert will automatically resolve once the gateway
                  reconnects and sends its next heartbeat. Super admins and
                  sub-admins can also acknowledge or manually resolve it if
                  handled on-site.
                </div>
              </div>
            )}
          </div>

          {/* Source & Hardware Card */}
          <div className="bg-zinc-50 dark:bg-zinc-900/40 border border-zinc-200 dark:border-zinc-800/80 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                AFFECTED SOURCE & DEVICE
              </span>
              <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                {alert.sourceType}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 shadow-xs">
                {getSourceIcon(alert.sourceType)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-bold text-sm text-zinc-900 dark:text-white truncate">
                  {alert.source}
                </div>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400 bg-zinc-200/60 dark:bg-zinc-800 px-2 py-0.5 rounded">
                    {alert.subSource}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(alert.subSource, "subSource")}
                    className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 cursor-pointer"
                    title="Copy identifier"
                  >
                    {copiedText === "subSource" ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            {alert.locationName && (
              <div className="pt-2 border-t border-zinc-200/60 dark:border-zinc-800 flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300">
                <MapPin className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                <span>{alert.locationName}</span>
                {alert.latitude != null &&
                  alert.longitude != null &&
                  !isNaN(Number(alert.latitude)) &&
                  !isNaN(Number(alert.longitude)) && (
                    <span className="text-[10px] text-zinc-400 font-mono ml-auto">
                      [{Number(alert.latitude).toFixed(4)},{" "}
                      {Number(alert.longitude).toFixed(4)}]
                    </span>
                  )}
              </div>
            )}
          </div>

          {/* Owner & Station 2-Column Info Card */}
          <div className="bg-zinc-50 dark:bg-zinc-900/40 border border-zinc-200 dark:border-zinc-800/80 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                OWNER & STATION DETAILS
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {/* Owner Info Box */}
              <div className="flex items-center gap-3 p-3 rounded-xl bg-white dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700/80 shadow-xs">
                <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 shrink-0">
                  <User className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                    Owner
                  </span>
                  <p className="font-bold text-xs text-zinc-900 dark:text-white truncate mt-0.5">
                    {alert.ownerName || "Unassigned"}
                  </p>
                </div>
              </div>

              {/* Station Info Box */}
              <div className="flex items-center gap-3 p-3 rounded-xl bg-white dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700/80 shadow-xs">
                <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 shrink-0">
                  <Building2 className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                    Station
                  </span>
                  <p className="font-bold text-xs text-zinc-900 dark:text-white truncate mt-0.5">
                    {alert.stationName || "Unassigned"}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Telemetry Snapshot & Diagnostics */}
          {alert.telemetrySnapshot && (
            <div className="space-y-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                TELEMETRY & SYSTEM DIAGNOSTICS
              </span>

              <div className="grid grid-cols-2 gap-2.5">
                {alert.telemetrySnapshot.fillLevelPct !== undefined &&
                  alert.telemetrySnapshot.fillLevelPct !== null && (
                    <div className="p-3 bg-zinc-50 dark:bg-zinc-900/60 rounded-xl border border-zinc-100 dark:border-zinc-800">
                      <span className="text-[10px] text-zinc-400 uppercase font-semibold">
                        Fill Level
                      </span>
                      <div className="text-base font-extrabold text-zinc-900 dark:text-white mt-0.5">
                        {alert.telemetrySnapshot.fillLevelPct}%
                      </div>
                    </div>
                  )}

                {alert.telemetrySnapshot.batteryPct !== undefined &&
                  alert.telemetrySnapshot.batteryPct !== null && (
                    <div className="p-3 bg-zinc-50 dark:bg-zinc-900/60 rounded-xl border border-zinc-100 dark:border-zinc-800">
                      <span className="text-[10px] text-zinc-400 uppercase font-semibold flex items-center gap-1">
                        <Battery className="w-3 h-3" /> Battery
                      </span>
                      <div className="text-base font-extrabold text-zinc-900 dark:text-white mt-0.5">
                        {alert.telemetrySnapshot.batteryPct}%
                      </div>
                    </div>
                  )}

                {alert.telemetrySnapshot.signalRssi !== undefined &&
                  alert.telemetrySnapshot.signalRssi !== null && (
                    <div className="p-3 bg-zinc-50 dark:bg-zinc-900/60 rounded-xl border border-zinc-100 dark:border-zinc-800">
                      <span className="text-[10px] text-zinc-400 uppercase font-semibold flex items-center gap-1">
                        <Signal className="w-3 h-3" /> Signal RSSI
                      </span>
                      <div className="text-base font-extrabold text-zinc-900 dark:text-white mt-0.5 font-mono">
                        {alert.telemetrySnapshot.signalRssi} dBm
                      </div>
                    </div>
                  )}

                {alert.telemetrySnapshot.latencyMs !== undefined &&
                  alert.telemetrySnapshot.latencyMs !== null && (
                    <div className="p-3 bg-zinc-50 dark:bg-zinc-900/60 rounded-xl border border-zinc-100 dark:border-zinc-800">
                      <span className="text-[10px] text-zinc-400 uppercase font-semibold">
                        Latency Spike
                      </span>
                      <div className="text-base font-extrabold text-rose-600 dark:text-rose-400 mt-0.5 font-mono">
                        {alert.telemetrySnapshot.latencyMs} ms
                      </div>
                    </div>
                  )}

                {alert.telemetrySnapshot.packetLossPct !== undefined &&
                  alert.telemetrySnapshot.packetLossPct !== null && (
                    <div className="p-3 bg-zinc-50 dark:bg-zinc-900/60 rounded-xl border border-zinc-100 dark:border-zinc-800">
                      <span className="text-[10px] text-zinc-400 uppercase font-semibold flex items-center gap-1">
                        <WifiOff className="w-3 h-3" /> Packet Loss
                      </span>
                      <div className="text-base font-extrabold text-amber-600 dark:text-amber-400 mt-0.5 font-mono">
                        {alert.telemetrySnapshot.packetLossPct}%
                      </div>
                    </div>
                  )}

                {alert.telemetrySnapshot.port && (
                  <div className="p-3 bg-zinc-50 dark:bg-zinc-900/60 rounded-xl border border-zinc-100 dark:border-zinc-800">
                    <span className="text-[10px] text-zinc-400 uppercase font-semibold">
                      Target Port / IP
                    </span>
                    <div className="text-xs font-mono font-bold text-zinc-800 dark:text-zinc-200 mt-0.5">
                      {alert.telemetrySnapshot.ipAddress || "Local"}:
                      {alert.telemetrySnapshot.port}
                    </div>
                  </div>
                )}
              </div>

              {/* Raw Error Stack Trace */}
              {alert.telemetrySnapshot.errorStack && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-zinc-400 uppercase">
                      Raw Error Stack Trace
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(
                          alert.telemetrySnapshot?.errorStack || "",
                          "errorStack",
                        )
                      }
                      className="text-[10px] text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      {copiedText === "errorStack" ? "Copied" : "Copy Stack"}
                    </button>
                  </div>
                  <pre className="p-3 bg-zinc-950 text-rose-300 text-[11px] font-mono rounded-xl overflow-x-auto whitespace-pre-wrap border border-zinc-800">
                    {alert.telemetrySnapshot.errorStack}
                  </pre>
                </div>
              )}
            </div>
          )}

          {/* Incident Timeline & Lifecycle */}
          <div className="space-y-3">
            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              INCIDENT TIMELINE
            </span>

            <div className="space-y-2 border-l-2 border-zinc-200 dark:border-zinc-800 ml-2 pl-4 text-xs">
              {/* Triggered Step */}
              <div className="relative">
                <span className="absolute -left-[21px] top-1 w-2.5 h-2.5 rounded-full bg-rose-500"></span>
                <p className="font-bold text-zinc-900 dark:text-white">
                  Incident Triggered
                </p>
                <p className="text-[11px] text-zinc-400">{alert.timestamp}</p>
              </div>

              {/* Acknowledged Step */}
              {(alert.acknowledgedAt ||
                alert.status === "ACK" ||
                alert.status === "RESOLVED") && (
                <div className="relative pt-2">
                  <span className="absolute -left-[21px] top-3 w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                  <p className="font-bold text-zinc-900 dark:text-white">
                    Acknowledged by {alert.acknowledgedBy || "Admin User"}
                  </p>
                  {alert.acknowledgedAt && (
                    <p className="text-[11px] text-zinc-400">
                      {new Date(alert.acknowledgedAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  )}
                </div>
              )}

              {/* Resolved Step */}
              {alert.status === "RESOLVED" && (
                <div className="relative pt-2">
                  <span className="absolute -left-[21px] top-3 w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                  <p className="font-bold text-emerald-600 dark:text-emerald-400">
                    Alert Resolved
                  </p>
                  {alert.resolutionNotes && (
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 italic mt-0.5">
                      &ldquo;{alert.resolutionNotes}&rdquo;
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Drawer Action Footer */}
        {canManage &&
          alert.status !== "RESOLVED" &&
          (canManageAlert && !canManageAlert(alert) ? (
            <div className="p-4 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/50 flex items-center gap-2.5 text-xs text-zinc-500 dark:text-zinc-400 shrink-0">
              <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0" />
              <span>
                Read-Only: This alert is outside your designated district
                jurisdiction.
              </span>
            </div>
          ) : (
            <div className="p-4 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/50 flex items-center gap-2 shrink-0">
              {/* Acknowledge Action (ACK) */}
              {alert.status === "NEW" && (
                <button
                  type="button"
                  onClick={() => onAcknowledge(alert)}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Acknowledge</span>
                </button>
              )}

              {/* Set Maintenance Toggle Action (SmartBins only) */}
              {alert.sourceType !== "GATEWAY" && (
                <button
                  type="button"
                  onClick={() => onToggleMaintenance(alert)}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    alert.isUnderMaintenance
                      ? "bg-amber-100 hover:bg-amber-200 text-amber-900 dark:bg-amber-950/60 dark:hover:bg-amber-900/80 dark:text-amber-300 border border-amber-300 dark:border-amber-700"
                      : "bg-zinc-200 hover:bg-zinc-300 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-900 dark:text-white"
                  }`}
                >
                  <Wrench className="w-4 h-4" />
                  <span>
                    {alert.isUnderMaintenance
                      ? "In Maintenance"
                      : "Set Maintenance"}
                  </span>
                </button>
              )}

              {/* Resolve Action */}
              <button
                type="button"
                onClick={() => onOpenResolve(alert)}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Resolve</span>
              </button>
            </div>
          ))}
      </aside>
    </>
  );
}
