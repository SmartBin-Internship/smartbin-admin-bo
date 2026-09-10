"use client";

import React, { useState } from "react";
import {
  FileText,
  MapPin,
  CheckCircle2,
  AlertTriangle,
  Eye,
  Copy,
  Check,
  User,
  Radio,
  Trash2,
  Shield,
  Layers,
  Wrench,
} from "lucide-react";
import { ActivityLogRecord } from "@/services/activity-log.service";
import { ACTION_CONFIG, RESOURCE_CONFIG } from "./types";

interface ActivityLogDataTableProps {
  logs: ActivityLogRecord[];
  loading: boolean;
  selectedLogId?: string | null;
  onSelectLog: (log: ActivityLogRecord) => void;
  onClearFilters?: () => void;
}

function formatLogTimestamp(dateStr?: string | null): {
  formatted: string;
  relative: string;
} {
  if (!dateStr) return { formatted: "Unknown", relative: "" };
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return { formatted: dateStr, relative: "" };

  const diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
  let relative = "just now";
  if (diffSec >= 60 && diffSec < 3600) {
    relative = `${Math.floor(diffSec / 60)}m ago`;
  } else if (diffSec >= 3600 && diffSec < 86400) {
    relative = `${Math.floor(diffSec / 3600)}h ago`;
  } else if (diffSec >= 86400 && diffSec < 604800) {
    relative = `${Math.floor(diffSec / 86400)}d ago`;
  } else if (diffSec >= 604800) {
    relative = d.toLocaleDateString([], { month: "short", day: "numeric" });
  }

  const formatted = d.toLocaleString([], {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  return { formatted, relative };
}

function getResourceIcon(resource: string) {
  switch (resource.toLowerCase()) {
    case "bins":
      return <Trash2 className="w-3.5 h-3.5" />;
    case "gateways":
      return <Radio className="w-3.5 h-3.5" />;
    case "alerts":
      return <AlertTriangle className="w-3.5 h-3.5" />;
    case "maintenance_requests":
      return <Wrench className="w-3.5 h-3.5" />;
    case "users":
      return <User className="w-3.5 h-3.5" />;
    case "auth":
      return <Shield className="w-3.5 h-3.5" />;
    default:
      return <Layers className="w-3.5 h-3.5" />;
  }
}

export default function ActivityLogDataTable({
  logs,
  loading,
  selectedLogId,
  onSelectLog,
  onClearFilters,
}: ActivityLogDataTableProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopyId = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    navigator.clipboard.writeText(id);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  if (loading) {
    return (
      <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-xs p-12 text-center">
        <div className="inline-flex h-9 w-9 animate-spin items-center justify-center rounded-full border-2 border-blue-600 border-t-transparent text-blue-600 dark:border-blue-400 dark:border-t-transparent" />
        <p className="mt-3 text-xs font-medium text-slate-500 dark:text-zinc-400">
          Loading system audit logs...
        </p>
      </div>
    );
  }

  const safeLogs = Array.isArray(logs) ? logs : [];

  if (safeLogs.length === 0) {
    return (
      <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-xs p-12 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-zinc-900 dark:text-zinc-500">
          <FileText className="h-6 w-6" />
        </div>
        <h3 className="mt-3 text-sm font-bold text-slate-900 dark:text-zinc-100">
          No Activity Logs Found
        </h3>
        <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500 dark:text-zinc-400">
          No audit records matched your current query, status, or date filters.
        </p>
        {onClearFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="mt-4 inline-flex items-center px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 dark:bg-blue-950/50 dark:text-blue-400 dark:hover:bg-blue-900/50 transition-colors cursor-pointer"
          >
            Clear Search & Filters
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-xs">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 dark:bg-zinc-900/50 border-b border-slate-200 dark:border-zinc-800 text-[11px] text-slate-400 dark:text-zinc-400 uppercase tracking-wider font-semibold select-none">
            <tr>
              <th className="py-3.5 px-5 font-semibold">Timestamp</th>
              <th className="py-3.5 px-5 font-semibold">Actor / User</th>
              <th className="py-3.5 px-4 font-semibold">Action</th>
              <th className="py-3.5 px-4 font-semibold">Resource</th>
              <th className="py-3.5 px-4 font-semibold">Target ID</th>
              <th className="py-3.5 px-4 font-semibold">District Area</th>
              <th className="py-3.5 px-4 font-semibold">Status</th>
              <th className="py-3.5 px-4 font-semibold">Details</th>
              <th className="py-3.5 pr-5 text-right font-semibold">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/60 font-normal">
            {safeLogs.map((log) => {
              const { formatted, relative } = formatLogTimestamp(log.createdAt);
              const isSelected = selectedLogId === log.id;
              const actionConfig = ACTION_CONFIG[log.action] || {
                label: log.action,
                badgeClass:
                  "bg-slate-100 text-slate-700 border-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700",
              };
              const resourceConfig = RESOURCE_CONFIG[
                log.resource.toLowerCase()
              ] || {
                label: log.resource,
                badgeClass:
                  "bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300",
              };

              return (
                <tr
                  key={log.id}
                  onClick={() => onSelectLog(log)}
                  className={`group transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-blue-50/60 dark:bg-blue-950/25"
                      : "hover:bg-slate-50/80 dark:hover:bg-zinc-900/40"
                  }`}
                >
                  {/* Timestamp */}
                  <td className="py-3.5 px-5 whitespace-nowrap">
                    <div className="font-semibold text-slate-900 dark:text-white">
                      {formatted}
                    </div>
                    <div className="text-[10px] text-slate-400 dark:text-zinc-500">
                      {relative}
                    </div>
                  </td>

                  {/* Actor / User */}
                  <td className="py-3.5 px-5">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 flex items-center justify-center font-bold text-[10px] shrink-0 border border-slate-200 dark:border-zinc-700">
                        {log.userName ? (
                          log.userName.charAt(0).toUpperCase()
                        ) : (
                          <User className="w-3.5 h-3.5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 dark:text-white truncate max-w-[140px]">
                          {log.userName || "System / Automated"}
                        </div>
                        <div className="text-[10px] text-slate-400 dark:text-zinc-500 truncate max-w-[140px]">
                          {log.userEmail ||
                            (log.userRole
                              ? `Role: ${log.userRole}`
                              : "No email")}
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* Action Badge */}
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border ${actionConfig.badgeClass}`}
                    >
                      {actionConfig.label}
                    </span>
                  </td>

                  {/* Resource Badge */}
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium ${resourceConfig.badgeClass}`}
                    >
                      {getResourceIcon(log.resource)}
                      <span>{resourceConfig.label}</span>
                    </span>
                  </td>

                  {/* Target / Resource ID */}
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    {log.resourceId ? (
                      <div className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-700 dark:text-zinc-300 bg-slate-100 dark:bg-zinc-900 px-2 py-0.5 rounded">
                        <span
                          className="truncate max-w-[100px]"
                          title={log.resourceId}
                        >
                          {log.resourceId}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => handleCopyId(e, log.resourceId!)}
                          className="text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 cursor-pointer"
                          title="Copy resource ID"
                        >
                          {copiedId === log.resourceId ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                      </div>
                    ) : (
                      <span className="text-slate-400 dark:text-zinc-600 text-xs">
                        —
                      </span>
                    )}
                  </td>

                  {/* District Area */}
                  <td className="py-3.5 px-4 text-slate-600 dark:text-zinc-400 whitespace-nowrap">
                    {log.district ? (
                      <span className="flex items-center gap-1 text-[11px]">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate max-w-[120px]">
                          {log.district}
                        </span>
                      </span>
                    ) : (
                      <span className="text-slate-400 dark:text-zinc-600 text-xs">
                        Global / N/A
                      </span>
                    )}
                  </td>

                  {/* Status */}
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                        log.status === "SUCCESS"
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400"
                          : "bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400"
                      }`}
                    >
                      {log.status === "SUCCESS" ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : (
                        <AlertTriangle className="w-3 h-3" />
                      )}
                      {log.status}
                    </span>
                  </td>

                  {/* Details Summary */}
                  <td className="py-3.5 px-4 text-slate-600 dark:text-zinc-400 max-w-[200px]">
                    <p
                      className="truncate text-xs"
                      title={log.details || log.errorMessage || ""}
                    >
                      {log.details || log.errorMessage || "Operation completed"}
                    </p>
                  </td>

                  {/* View Action Button */}
                  <td className="py-3.5 pr-5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectLog(log);
                      }}
                      className="inline-flex items-center gap-1 text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-900 transition-colors cursor-pointer"
                      title="Inspect activity log"
                    >
                      <Eye className="w-4 h-4" />
                      <span className="sr-only">View</span>
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
