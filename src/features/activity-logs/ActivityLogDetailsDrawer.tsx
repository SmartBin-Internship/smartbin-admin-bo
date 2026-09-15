"use client";

import React, { useState, useEffect } from "react";
import {
  X,
  User,
  Layers,
  MapPin,
  Clock,
  Globe,
  Monitor,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Check,
  Code2,
} from "lucide-react";
import { ActivityLogRecord } from "@/services/activity-log.service";
import { ACTION_CONFIG, RESOURCE_CONFIG } from "./types";

interface ActivityLogDetailsDrawerProps {
  log: ActivityLogRecord | null;
  onClose: () => void;
}

export default function ActivityLogDetailsDrawer({
  log,
  onClose,
}: ActivityLogDetailsDrawerProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Close drawer on Escape key press
  useEffect(() => {
    if (!log) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [log, onClose]);

  // Lock background scrolling while drawer is active
  useEffect(() => {
    if (!log) return;
    const originalBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const mainScrollContainer = document.querySelector(
      "main.overflow-y-auto",
    ) as HTMLElement | null;
    const originalMainOverflow = mainScrollContainer
      ? mainScrollContainer.style.overflow
      : "";
    if (mainScrollContainer) {
      mainScrollContainer.style.overflow = "hidden";
    }

    return () => {
      document.body.style.overflow = originalBodyOverflow;
      if (mainScrollContainer) {
        mainScrollContainer.style.overflow = originalMainOverflow;
      }
    };
  }, [log]);

  if (!log) return null;

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const actionConfig = ACTION_CONFIG[log.action] || {
    label: log.action,
    badgeClass:
      "bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300",
  };

  const resourceConfig = RESOURCE_CONFIG[log.resource.toLowerCase()] || {
    label: log.resource,
    badgeClass:
      "bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300",
  };

  const dateObj = new Date(log.createdAt);
  const formattedDate = !isNaN(dateObj.getTime())
    ? dateObj.toLocaleString([], {
        weekday: "short",
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
    : log.createdAt;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-zinc-950/40 backdrop-blur-xs transition-opacity animate-in fade-in"
        onClick={onClose}
        onWheel={(e) => e.stopPropagation()}
      />

      {/* Drawer Container */}
      <div
        className="fixed inset-y-0 right-0 z-50 flex w-full max-w-xl flex-col bg-white dark:bg-zinc-950 shadow-2xl border-l border-slate-200 dark:border-zinc-800 animate-in slide-in-from-right duration-200"
        onWheel={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-zinc-800 px-6 py-4">
          <div className="flex items-center gap-3">
            <div
              className={`p-2 rounded-xl ${
                log.status === "SUCCESS"
                  ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400"
                  : "bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400"
              }`}
            >
              {log.status === "SUCCESS" ? (
                <CheckCircle2 className="w-5 h-5" />
              ) : (
                <AlertTriangle className="w-5 h-5" />
              )}
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Activity Audit Record
              </h2>
              <p className="text-xs text-slate-400 font-mono">ID: {log.id}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-zinc-900 dark:hover:text-zinc-200 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
            <span className="sr-only">Close</span>
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-6 py-5 space-y-6">
          {/* Status & Action Highlight Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 dark:bg-zinc-900/60 border border-slate-200 dark:border-zinc-800">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                Operation Executed
              </span>
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold border ${actionConfig.badgeClass}`}
                >
                  {actionConfig.label}
                </span>
                <span
                  className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium ${resourceConfig.badgeClass}`}
                >
                  {resourceConfig.label}
                </span>
              </div>
            </div>

            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                Status
              </span>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider ${
                  log.status === "SUCCESS"
                    ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400"
                    : "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400"
                }`}
              >
                {log.status === "SUCCESS" ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5" />
                )}
                {log.status}
              </span>
            </div>
          </div>

          {/* Timestamp details */}
          <div className="space-y-1.5">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" /> Timestamp
            </span>
            <div className="p-3 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-800 dark:text-zinc-200">
                {formattedDate}
              </span>
              <span className="font-mono text-slate-400 text-[11px]">
                {log.createdAt}
              </span>
            </div>
          </div>

          {/* Actor Profile Section */}
          <div className="space-y-2">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <User className="w-3.5 h-3.5" /> Actor / User Context
            </span>
            <div className="p-4 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-zinc-400">
                  User Name:
                </span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {log.userName || "System / Automated"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-zinc-400">
                  User Email:
                </span>
                <span className="font-medium text-slate-800 dark:text-zinc-200">
                  {log.userEmail || "N/A"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-zinc-400">
                  User Role:
                </span>
                <span className="inline-flex items-center px-2 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 font-semibold text-slate-700 dark:text-zinc-300">
                  {log.userRole || "UNKNOWN"}
                </span>
              </div>
              {log.userId && (
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-zinc-800">
                  <span className="text-slate-500 dark:text-zinc-400">
                    User UUID:
                  </span>
                  <div className="flex items-center gap-1.5 font-mono text-[11px] text-slate-700 dark:text-zinc-300">
                    <span>{log.userId}</span>
                    <button
                      type="button"
                      onClick={() => handleCopy(log.userId!, "userId")}
                      className="text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 cursor-pointer"
                      title="Copy User ID"
                    >
                      {copiedKey === "userId" ? (
                        <Check className="w-3 h-3 text-emerald-600" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Target Resource Section */}
          <div className="space-y-2">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" /> Target Resource Details
            </span>
            <div className="p-4 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-zinc-400">
                  Resource Type:
                </span>
                <span className="font-semibold text-slate-900 dark:text-white uppercase font-mono text-[11px]">
                  {log.resource}
                </span>
              </div>
              {log.resourceId && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-zinc-400">
                    Resource ID:
                  </span>
                  <div className="flex items-center gap-1.5 font-mono text-[11px] text-slate-800 dark:text-zinc-200 bg-slate-50 dark:bg-zinc-950 px-2 py-0.5 rounded border border-slate-200 dark:border-zinc-800">
                    <span>{log.resourceId}</span>
                    <button
                      type="button"
                      onClick={() => handleCopy(log.resourceId!, "resourceId")}
                      className="text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 cursor-pointer"
                      title="Copy Resource ID"
                    >
                      {copiedKey === "resourceId" ? (
                        <Check className="w-3 h-3 text-emerald-600" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                    </button>
                  </div>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-zinc-400">
                  District:
                </span>
                <span className="flex items-center gap-1 font-medium text-slate-800 dark:text-zinc-200">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  {log.district || "Global / Not district scoped"}
                </span>
              </div>
              {log.details && (
                <div className="pt-2 border-t border-slate-100 dark:border-zinc-800">
                  <span className="text-slate-500 dark:text-zinc-400 block mb-1">
                    Details:
                  </span>
                  <p className="text-slate-800 dark:text-zinc-200 leading-relaxed font-sans bg-slate-50 dark:bg-zinc-950 p-2.5 rounded-lg border border-slate-200 dark:border-zinc-800">
                    {log.details}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Error Message Section (If Failed) */}
          {log.errorMessage && (
            <div className="space-y-2">
              <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" /> Failure Details
              </span>
              <div className="p-4 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 rounded-xl text-xs text-rose-800 dark:text-rose-300 space-y-1">
                <span className="font-bold block">Error Exception:</span>
                <p className="font-mono text-[11px] break-words whitespace-pre-wrap">
                  {log.errorMessage}
                </p>
              </div>
            </div>
          )}

          {/* Network Context */}
          <div className="space-y-2">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5" /> Client Network & Device
            </span>
            <div className="p-4 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-zinc-400 flex items-center gap-1">
                  <Globe className="w-3 h-3 text-slate-400" /> IP Address:
                </span>
                <span className="font-mono font-medium text-slate-800 dark:text-zinc-200">
                  {log.ipAddress || "Internal / Not captured"}
                </span>
              </div>
              <div className="pt-2 border-t border-slate-100 dark:border-zinc-800">
                <span className="text-slate-500 dark:text-zinc-400 flex items-center gap-1 mb-1">
                  <Monitor className="w-3 h-3 text-slate-400" /> User Agent:
                </span>
                <p className="font-mono text-[11px] text-slate-600 dark:text-zinc-400 break-all bg-slate-50 dark:bg-zinc-950 p-2 rounded border border-slate-200 dark:border-zinc-800">
                  {log.userAgent || "N/A"}
                </p>
              </div>
            </div>
          </div>

          {/* JSON Metadata Viewer */}
          {log.metadata && Object.keys(log.metadata).length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Code2 className="w-3.5 h-3.5" /> Operation Metadata (JSONB)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(
                      JSON.stringify(log.metadata, null, 2),
                      "metadata",
                    )
                  }
                  className="flex items-center gap-1 text-[11px] text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  {copiedKey === "metadata" ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-600" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" /> Copy JSON
                    </>
                  )}
                </button>
              </div>
              <pre className="p-3 bg-slate-900 text-slate-100 rounded-xl text-[11px] font-mono overflow-x-auto max-h-60 border border-slate-800">
                {JSON.stringify(log.metadata, null, 2)}
              </pre>
            </div>
          )}
        </div>

        {/* Drawer Footer */}
        <div className="border-t border-slate-200 dark:border-zinc-800 p-4 bg-slate-50 dark:bg-zinc-950 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-850 text-slate-700 dark:text-zinc-300 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
          >
            Close Details
          </button>
        </div>
      </div>
    </>
  );
}
