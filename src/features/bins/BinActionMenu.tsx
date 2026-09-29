"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  MoreHorizontal,
  Eye,
  Pencil,
  UserCheck,
  Power,
  Trash2,
  MapPin,
  Copy,
  Check,
} from "lucide-react";
import { SmartBinRecord, BinStatusEnum } from "@/services/bin.service";
import {
  deriveOperationalStatus,
  getStatusBadgeStyle,
  getFillLevelColor,
} from "./binUtils";

interface BinActionMenuProps {
  bin: SmartBinRecord;
  onViewDetails: (bin: SmartBinRecord) => void;
  onEdit: (bin: SmartBinRecord) => void;
  onAssignOwner: (bin: SmartBinRecord) => void;
  onToggleMaintenance: (bin: SmartBinRecord) => void;
  onDelete: (bin: SmartBinRecord) => void;
  onLocateOnMap?: (bin: SmartBinRecord) => void;
}

export default function BinActionMenu({
  bin,
  onViewDetails,
  onEdit,
  onAssignOwner,
  onToggleMaintenance,
  onDelete,
  onLocateOnMap,
}: BinActionMenuProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [menuPosition, setMenuPosition] = useState<{
    top: number;
    left: number;
    placement: "bottom" | "top";
  }>({ top: 0, left: 0, placement: "bottom" });

  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const opStatus = deriveOperationalStatus(bin);
  const isMaintenance =
    opStatus === BinStatusEnum.MAINTENANCE ||
    bin.status?.status === BinStatusEnum.MAINTENANCE;
  const statusInfo = getStatusBadgeStyle(opStatus);
  const fillPct = bin.status?.fillLevelPct;
  const fillInfo = getFillLevelColor(fillPct ?? 0);

  const updatePosition = useCallback(() => {
    if (!buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    const menuWidth = 240;
    const menuHeight = 310;
    const margin = 6;

    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < menuHeight && rect.top > menuHeight;
    const placement: "bottom" | "top" = openUp ? "top" : "bottom";

    const top = openUp ? rect.top - margin : rect.bottom + margin;

    let left = rect.right - menuWidth;
    if (left < 10) left = 10;
    if (left + menuWidth > window.innerWidth - 10) {
      left = window.innerWidth - menuWidth - 10;
    }

    setMenuPosition({ top, left, placement });
  }, []);

  const handleOpen = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isOpen) {
      updatePosition();
      setIsOpen(true);
    } else {
      setIsOpen(false);
    }
  };

  const handleCopyEui = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (bin.deviceEui) {
      navigator.clipboard.writeText(bin.deviceEui);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };

  useEffect(() => {
    if (!isOpen) return;

    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (
        menuRef.current &&
        !menuRef.current.contains(target) &&
        buttonRef.current &&
        !buttonRef.current.contains(target)
      ) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    function handleScrollOrResize() {
      setIsOpen(false);
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("resize", handleScrollOrResize);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, [isOpen]);

  const hasLocation =
    bin.latitude != null &&
    bin.longitude != null &&
    !isNaN(Number(bin.latitude)) &&
    !isNaN(Number(bin.longitude));

  return (
    <div className="relative inline-block text-left">
      <button
        ref={buttonRef}
        type="button"
        onClick={handleOpen}
        className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-all duration-150 focus:outline-hidden ${
          isOpen
            ? "border-blue-500 bg-blue-50/80 text-blue-600 shadow-xs ring-2 ring-blue-500/20 dark:border-blue-500 dark:bg-blue-950/40 dark:text-blue-400"
            : "border-zinc-200 bg-white text-zinc-600 shadow-xs hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:border-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
        }`}
        title="Bin Actions"
        aria-expanded={isOpen}
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>

      {isOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "fixed",
              top: `${menuPosition.top}px`,
              left: `${menuPosition.left}px`,
              transform:
                menuPosition.placement === "top" ? "translateY(-100%)" : "none",
            }}
            className="z-9999 w-60 rounded-xl border border-zinc-200/90 bg-white/95 p-1.5 shadow-2xl backdrop-blur-md dark:border-zinc-800/90 dark:bg-zinc-900/95 animate-in fade-in zoom-in-95 duration-150 select-none"
          >
            {/* Header with Bin Status & EUI */}
            <div className="mb-1 rounded-lg bg-zinc-50/80 px-2.5 py-2 border border-zinc-100 dark:bg-zinc-800/50 dark:border-zinc-800/80">
              <div className="flex items-center justify-between gap-1.5 mb-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="relative flex h-2 w-2 shrink-0">
                    {opStatus === BinStatusEnum.AVAILABLE && (
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    )}
                    <span
                      className={`relative inline-flex h-2 w-2 rounded-full ${statusInfo.dotColor}`}
                    />
                  </span>
                  <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100 truncate">
                    {bin.name}
                  </p>
                </div>
                <span
                  className={`shrink-0 text-[10px] font-semibold px-1.5 py-0.2 rounded ${statusInfo.className}`}
                >
                  {statusInfo.label}
                </span>
              </div>

              {/* EUI and Copy Action */}
              <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400 mt-1">
                <span className="font-mono text-[10px] tracking-tight bg-white dark:bg-zinc-900 px-1.5 py-0.5 rounded border border-zinc-200/60 dark:border-zinc-700/60 truncate max-w-[150px]">
                  {bin.deviceEui}
                </span>
                <button
                  type="button"
                  onClick={handleCopyEui}
                  className="inline-flex items-center gap-1 text-[10px] font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 transition-colors cursor-pointer"
                  title="Copy EUI to clipboard"
                >
                  {copied ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-500" />
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                        Copied
                      </span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              {/* Context Summary: Location & Fill Level */}
              <div className="mt-1.5 flex items-center justify-between gap-1 text-[10px] text-zinc-500 dark:text-zinc-400 pt-1 border-t border-zinc-200/50 dark:border-zinc-700/40">
                <div className="flex items-center gap-1 truncate max-w-[130px]">
                  <MapPin className="h-2.5 w-2.5 text-zinc-400 shrink-0" />
                  <span className="truncate">
                    {bin.locationName || "Unassigned"}
                  </span>
                </div>
                <span
                  className={`font-semibold shrink-0 ${
                    fillPct != null ? fillInfo.textClass : "text-zinc-400"
                  }`}
                >
                  {fillPct != null ? `${fillPct}% fill` : "No Telemetry"}
                </span>
              </div>
            </div>

            {/* Menu Items */}
            <div className="space-y-0.5">
              {/* View Details */}
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onViewDetails(bin);
                }}
                className="group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-zinc-700 transition-all hover:bg-blue-50/80 hover:text-blue-700 dark:text-zinc-300 dark:hover:bg-blue-950/40 dark:hover:text-blue-300 cursor-pointer"
              >
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-blue-100/70 text-blue-600 transition-colors group-hover:bg-blue-600 group-hover:text-white dark:bg-blue-900/40 dark:text-blue-400 dark:group-hover:bg-blue-500 dark:group-hover:text-white">
                  <Eye className="h-3.5 w-3.5" />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="font-medium leading-tight">
                    View Details
                  </span>
                  <span className="text-[10px] text-zinc-400 dark:text-zinc-500 leading-tight">
                    Telemetry, fill history & status
                  </span>
                </div>
              </button>

              {/* View / Locate on Map */}
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  if (onLocateOnMap) {
                    onLocateOnMap(bin);
                  } else {
                    router.push(`/dashboard?binId=${bin.id}`);
                  }
                }}
                className="group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-zinc-700 transition-all hover:bg-emerald-50/80 hover:text-emerald-700 dark:text-zinc-300 dark:hover:bg-emerald-950/40 dark:hover:text-emerald-300 cursor-pointer"
              >
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-emerald-100/70 text-emerald-600 transition-colors group-hover:bg-emerald-600 group-hover:text-white dark:bg-emerald-900/40 dark:text-emerald-400 dark:group-hover:bg-emerald-500 dark:group-hover:text-white">
                  <MapPin className="h-3.5 w-3.5" />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="font-medium leading-tight">
                    Locate on Map
                  </span>
                  <span className="text-[10px] text-zinc-400 dark:text-zinc-500 leading-tight">
                    {hasLocation
                      ? "Pin location & coordinates"
                      : "Pin location on map"}
                  </span>
                </div>
              </button>

              {/* Edit Configuration */}
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onEdit(bin);
                }}
                className="group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-zinc-700 transition-all hover:bg-indigo-50/80 hover:text-indigo-700 dark:text-zinc-300 dark:hover:bg-indigo-950/40 dark:hover:text-indigo-300 cursor-pointer"
              >
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-indigo-100/70 text-indigo-600 transition-colors group-hover:bg-indigo-600 group-hover:text-white dark:bg-indigo-900/40 dark:text-indigo-400 dark:group-hover:bg-indigo-500 dark:group-hover:text-white">
                  <Pencil className="h-3.5 w-3.5" />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="font-medium leading-tight">
                    Edit Configuration
                  </span>
                  <span className="text-[10px] text-zinc-400 dark:text-zinc-500 leading-tight">
                    Thresholds, depth & specs
                  </span>
                </div>
              </button>

              {/* Assign Owner */}
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onAssignOwner(bin);
                }}
                className="group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-zinc-700 transition-all hover:bg-violet-50/80 hover:text-violet-700 dark:text-zinc-300 dark:hover:bg-violet-950/40 dark:hover:text-violet-300 cursor-pointer"
              >
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-violet-100/70 text-violet-600 transition-colors group-hover:bg-violet-600 group-hover:text-white dark:bg-violet-900/40 dark:text-violet-400 dark:group-hover:bg-violet-500 dark:group-hover:text-white">
                  <UserCheck className="h-3.5 w-3.5" />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="font-medium leading-tight">
                    Assign Owner
                  </span>
                  <span className="text-[10px] text-zinc-400 dark:text-zinc-500 leading-tight">
                    Update owner & organization
                  </span>
                </div>
              </button>

              {/* Maintenance Toggle */}
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onToggleMaintenance(bin);
                }}
                className={`group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-all cursor-pointer ${
                  isMaintenance
                    ? "text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800 dark:text-emerald-400 dark:hover:bg-emerald-950/40 dark:hover:text-emerald-300"
                    : "text-amber-700 hover:bg-amber-50 hover:text-amber-800 dark:text-amber-400 dark:hover:bg-amber-950/40 dark:hover:text-amber-300"
                }`}
              >
                <div
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md transition-colors ${
                    isMaintenance
                      ? "bg-emerald-100/70 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white dark:bg-emerald-900/40 dark:text-emerald-400"
                      : "bg-amber-100/70 text-amber-600 group-hover:bg-amber-600 group-hover:text-white dark:bg-amber-900/40 dark:text-amber-400"
                  }`}
                >
                  <Power className="h-3.5 w-3.5" />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="font-medium leading-tight">
                    {isMaintenance ? "Exit Maintenance" : "Maintenance Mode"}
                  </span>
                  <span className="text-[10px] text-zinc-400 dark:text-zinc-500 leading-tight">
                    {isMaintenance
                      ? "Restore normal telemetry & alerts"
                      : "Pause telemetry alerts for repairs"}
                  </span>
                </div>
              </button>
            </div>

            {/* Danger Zone */}
            <div className="mt-1 pt-1 border-t border-zinc-100 dark:border-zinc-800/80">
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onDelete(bin);
                }}
                className="group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-rose-600 transition-all hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-300 cursor-pointer"
              >
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-rose-100/70 text-rose-600 transition-colors group-hover:bg-rose-600 group-hover:text-white dark:bg-rose-900/40 dark:text-rose-400 dark:group-hover:bg-rose-500 dark:group-hover:text-white">
                  <Trash2 className="h-3.5 w-3.5" />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="font-medium leading-tight">Delete Bin</span>
                  <span className="text-[10px] text-rose-400/80 dark:text-rose-400/60 leading-tight">
                    Permanently remove smart bin
                  </span>
                </div>
              </button>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
