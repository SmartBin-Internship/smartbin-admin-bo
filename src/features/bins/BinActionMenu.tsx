"use client";

import React, { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  MoreHorizontal,
  Eye,
  Pencil,
  UserCheck,
  Power,
  Trash2,
  MapPin,
} from "lucide-react";
import { SmartBinRecord, BinStatusEnum } from "@/services/bin.service";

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
  const menuRef = useRef<HTMLDivElement>(null);

  const isMaintenance = bin.status?.status === BinStatusEnum.MAINTENANCE;

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div className="relative inline-block text-left" ref={menuRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 shadow-xs hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 transition-all focus:outline-hidden focus:ring-2 focus:ring-blue-500"
        title="More Actions"
        aria-expanded={isOpen}
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>

      {isOpen && (
        <div className="absolute right-0 z-50 mt-1 w-52 origin-top-right rounded-xl border border-zinc-200 bg-white py-1.5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900 animate-in fade-in zoom-in-95 duration-100">
          <div className="px-3 py-1.5 border-b border-zinc-100 dark:border-zinc-800/80">
            <p className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">
              Bin Actions
            </p>
            <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
              {bin.name}
            </p>
          </div>

          <div className="py-1">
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
              className="flex w-full items-center gap-2.5 px-3 py-2 text-xs font-semibold text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/40 transition-colors"
            >
              <MapPin className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
              <span>View on Dashboard Map</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onViewDetails(bin);
              }}
              className="flex w-full items-center gap-2.5 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white transition-colors"
            >
              <Eye className="h-4 w-4 text-zinc-500 shrink-0" />
              <span>View Details</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onEdit(bin);
              }}
              className="flex w-full items-center gap-2.5 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white transition-colors"
            >
              <Pencil className="h-4 w-4 text-zinc-500 shrink-0" />
              <span>Edit Configuration</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onAssignOwner(bin);
              }}
              className="flex w-full items-center gap-2.5 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white transition-colors"
            >
              <UserCheck className="h-4 w-4 text-zinc-500 shrink-0" />
              <span>Assign Owner</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onToggleMaintenance(bin);
              }}
              className="flex w-full items-center gap-2.5 px-3 py-2 text-xs font-medium text-amber-700 hover:bg-amber-50 hover:text-amber-900 dark:text-amber-400 dark:hover:bg-amber-950/40 transition-colors"
            >
              <Power className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>
                {isMaintenance ? "Exit Maintenance" : "Toggle Maintenance Mode"}
              </span>
            </button>
          </div>

          <div className="border-t border-zinc-100 pt-1 dark:border-zinc-800/80">
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onDelete(bin);
              }}
              className="flex w-full items-center gap-2.5 px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/40 transition-colors"
            >
              <Trash2 className="h-4 w-4 text-rose-500 shrink-0" />
              <span>Delete Bin</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
