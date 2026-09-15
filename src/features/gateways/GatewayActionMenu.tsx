"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import {
  MoreHorizontal,
  Eye,
  Pencil,
  Trash2,
  Boxes,
  Power,
  Copy,
  Check,
  MapPin,
} from "lucide-react";
import { GatewayRecord } from "@/services/gateway.service";

interface GatewayActionMenuProps {
  gateway: GatewayRecord;
  onViewDetails: (
    gateway: GatewayRecord,
    tab?: "overview" | "bins" | "specs",
  ) => void;
  onViewMap?: (gateway: GatewayRecord) => void;
  onEdit?: (gateway: GatewayRecord) => void;
  onManageBins?: (gateway: GatewayRecord) => void;
  onToggleStatus?: (gateway: GatewayRecord) => void;
  onDelete?: (gateway: GatewayRecord) => void;
  canManage?: boolean;
}

export default function GatewayActionMenu({
  gateway,
  onViewDetails,
  onViewMap,
  onEdit,
  onManageBins,
  onToggleStatus,
  onDelete,
  canManage = true,
}: GatewayActionMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [menuPosition, setMenuPosition] = useState<{
    top: number;
    left: number;
    placement: "bottom" | "top";
  }>({ top: 0, left: 0, placement: "bottom" });

  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const updatePosition = useCallback(() => {
    if (!buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    const menuWidth = 240;
    const menuHeight = 280; // approximate height of menu
    const margin = 6;

    // Determine vertical placement (above or below)
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < menuHeight && rect.top > menuHeight;
    const placement: "bottom" | "top" = openUp ? "top" : "bottom";

    // Compute top coordinate
    const top = openUp ? rect.top - margin : rect.bottom + margin;

    // Compute left coordinate (align to right edge of trigger button)
    let left = rect.right - menuWidth;

    // Ensure within viewport bounds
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
    if (gateway.eui) {
      navigator.clipboard.writeText(gateway.eui);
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

  const connectedCount =
    gateway.connectedBinsCount !== undefined
      ? gateway.connectedBinsCount
      : gateway.bins
        ? gateway.bins.length
        : 0;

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
        title="Gateway Actions"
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
            {/* Header with Gateway Info */}
            <div className="mb-1 rounded-lg bg-zinc-50/80 px-2.5 py-2 border border-zinc-100 dark:bg-zinc-800/50 dark:border-zinc-800/80">
              <div className="flex items-center justify-between gap-1.5 mb-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="relative flex h-2 w-2 shrink-0">
                    {gateway.isOnline && (
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    )}
                    <span
                      className={`relative inline-flex h-2 w-2 rounded-full ${
                        gateway.isOnline
                          ? "bg-emerald-500"
                          : "bg-zinc-400 dark:bg-zinc-600"
                      }`}
                    />
                  </span>
                  <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100 truncate">
                    {gateway.name}
                  </p>
                </div>
                <span
                  className={`shrink-0 text-[10px] font-semibold px-1.5 py-0.2 rounded ${
                    gateway.isOnline
                      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                      : "bg-zinc-200 text-zinc-600 dark:bg-zinc-700 dark:text-zinc-300"
                  }`}
                >
                  {gateway.isOnline ? "Online" : "Offline"}
                </span>
              </div>

              {/* EUI and Copy Action */}
              <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400 mt-1">
                <span className="font-mono text-[10px] tracking-tight bg-white dark:bg-zinc-900 px-1.5 py-0.5 rounded border border-zinc-200/60 dark:border-zinc-700/60 truncate max-w-[150px]">
                  {gateway.eui}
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

              {/* Extra context info (location / bins) */}
              {(gateway.locationName || connectedCount > 0) && (
                <div className="mt-1.5 flex items-center gap-2 text-[10px] text-zinc-500 dark:text-zinc-400 pt-1 border-t border-zinc-200/50 dark:border-zinc-700/40">
                  {gateway.locationName && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsOpen(false);
                        if (onViewMap) {
                          onViewMap(gateway);
                        } else {
                          onViewDetails(gateway, "specs");
                        }
                      }}
                      className="flex items-center gap-0.5 truncate max-w-[120px] text-left hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer transition-colors"
                      title={`View ${gateway.locationName} on map`}
                    >
                      <MapPin className="h-2.5 w-2.5 text-zinc-400 shrink-0" />
                      <span className="truncate">{gateway.locationName}</span>
                    </button>
                  )}
                  <span className="ml-auto font-medium text-zinc-600 dark:text-zinc-300">
                    {connectedCount} {connectedCount === 1 ? "bin" : "bins"}
                  </span>
                </div>
              )}
            </div>

            {/* Menu Items */}
            <div className="space-y-0.5">
              {/* View Details */}
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onViewDetails(gateway, "overview");
                }}
                className="group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-zinc-700 transition-all hover:bg-blue-50/80 hover:text-blue-700 dark:text-zinc-300 dark:hover:bg-blue-950/40 dark:hover:text-blue-300"
              >
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-blue-100/70 text-blue-600 transition-colors group-hover:bg-blue-600 group-hover:text-white dark:bg-blue-900/40 dark:text-blue-400 dark:group-hover:bg-blue-500 dark:group-hover:text-white">
                  <Eye className="h-3.5 w-3.5" />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="font-medium leading-tight">
                    View Details
                  </span>
                  <span className="text-[10px] text-zinc-400 dark:text-zinc-500 leading-tight">
                    Telemetry, signal & bins
                  </span>
                </div>
              </button>

              {/* Hardware & Map */}
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  if (onViewMap) {
                    onViewMap(gateway);
                  } else {
                    onViewDetails(gateway, "specs");
                  }
                }}
                className="group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-zinc-700 transition-all hover:bg-emerald-50/80 hover:text-emerald-700 dark:text-zinc-300 dark:hover:bg-emerald-950/40 dark:hover:text-emerald-300"
              >
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-emerald-100/70 text-emerald-600 transition-colors group-hover:bg-emerald-600 group-hover:text-white dark:bg-emerald-900/40 dark:text-emerald-400 dark:group-hover:bg-emerald-500 dark:group-hover:text-white">
                  <MapPin className="h-3.5 w-3.5" />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="font-medium leading-tight">
                    Hardware & Map
                  </span>
                  <span className="text-[10px] text-zinc-400 dark:text-zinc-500 leading-tight">
                    Site location & LoRa coverage
                  </span>
                </div>
              </button>

              {/* Edit Configuration */}
              {canManage && onEdit && (
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    onEdit(gateway);
                  }}
                  className="group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-zinc-700 transition-all hover:bg-indigo-50/80 hover:text-indigo-700 dark:text-zinc-300 dark:hover:bg-indigo-950/40 dark:hover:text-indigo-300"
                >
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-indigo-100/70 text-indigo-600 transition-colors group-hover:bg-indigo-600 group-hover:text-white dark:bg-indigo-900/40 dark:text-indigo-400 dark:group-hover:bg-indigo-500 dark:group-hover:text-white">
                    <Pencil className="h-3.5 w-3.5" />
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="font-medium leading-tight">
                      Edit Configuration
                    </span>
                    <span className="text-[10px] text-zinc-400 dark:text-zinc-500 leading-tight">
                      Name, location & coordinates
                    </span>
                  </div>
                </button>
              )}

              {/* Assign / Link Bins */}
              {canManage && onManageBins && (
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    onManageBins(gateway);
                  }}
                  className="group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-zinc-700 transition-all hover:bg-violet-50/80 hover:text-violet-700 dark:text-zinc-300 dark:hover:bg-violet-950/40 dark:hover:text-violet-300"
                >
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-violet-100/70 text-violet-600 transition-colors group-hover:bg-violet-600 group-hover:text-white dark:bg-violet-900/40 dark:text-violet-400 dark:group-hover:bg-violet-500 dark:group-hover:text-white">
                    <Boxes className="h-3.5 w-3.5" />
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="font-medium leading-tight">
                      Manage Bins
                    </span>
                    <span className="text-[10px] text-zinc-400 dark:text-zinc-500 leading-tight">
                      Link or unlink smart bins
                    </span>
                  </div>
                </button>
              )}

              {/* Toggle Status */}
              {canManage && onToggleStatus && (
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    onToggleStatus(gateway);
                  }}
                  className={`group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-all ${
                    gateway.isOnline
                      ? "text-amber-700 hover:bg-amber-50 hover:text-amber-800 dark:text-amber-400 dark:hover:bg-amber-950/40 dark:hover:text-amber-300"
                      : "text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800 dark:text-emerald-400 dark:hover:bg-emerald-950/40 dark:hover:text-emerald-300"
                  }`}
                >
                  <div
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md transition-colors ${
                      gateway.isOnline
                        ? "bg-amber-100/70 text-amber-600 group-hover:bg-amber-600 group-hover:text-white dark:bg-amber-900/40 dark:text-amber-400"
                        : "bg-emerald-100/70 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white dark:bg-emerald-900/40 dark:text-emerald-400"
                    }`}
                  >
                    <Power className="h-3.5 w-3.5" />
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="font-medium leading-tight">
                      {gateway.isOnline ? "Simulate Offline" : "Set Online"}
                    </span>
                    <span className="text-[10px] text-zinc-400 dark:text-zinc-500 leading-tight">
                      {gateway.isOnline
                        ? "Force gateway offline status"
                        : "Mark gateway as connected"}
                    </span>
                  </div>
                </button>
              )}
            </div>

            {/* Danger Zone */}
            {canManage && onDelete && (
              <div className="mt-1 pt-1 border-t border-zinc-100 dark:border-zinc-800/80">
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    onDelete(gateway);
                  }}
                  className="group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-rose-600 transition-all hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                >
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-rose-100/70 text-rose-600 transition-colors group-hover:bg-rose-600 group-hover:text-white dark:bg-rose-900/40 dark:text-rose-400 dark:group-hover:bg-rose-500 dark:group-hover:text-white">
                    <Trash2 className="h-3.5 w-3.5" />
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="font-medium leading-tight">
                      Delete Gateway
                    </span>
                    <span className="text-[10px] text-rose-400/80 dark:text-rose-400/60 leading-tight">
                      Permanently remove gateway
                    </span>
                  </div>
                </button>
              </div>
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}
