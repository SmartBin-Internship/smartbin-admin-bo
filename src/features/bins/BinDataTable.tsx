"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Copy,
  Check,
  Building2,
  MapPin,
  Battery,
  Clock,
  Radio,
  Trash2,
  Power,
  Layers,
  Eye,
  Pencil,
  CheckSquare,
  AlertTriangle,
  RotateCw,
  ExternalLink,
  CheckCircle2,
} from "lucide-react";
import { SmartBinRecord, BinStatusEnum } from "@/services/bin.service";
import BinActionMenu from "./BinActionMenu";
import { ViewMode } from "./BinFilterBar";
import {
  formatRelativeTime,
  getStatusBadgeStyle,
  getFillLevelColor,
  getBatteryIconStyle,
  deriveOperationalStatus,
} from "./binUtils";

interface BinDataTableProps {
  bins: SmartBinRecord[];
  loading: boolean;
  loadError?: string | null;
  onRetry?: () => void;
  viewMode: ViewMode;
  selectedBinIds: string[];
  onToggleSelectAll: () => void;
  onToggleSelectBin: (id: string) => void;
  onClearSelection: () => void;
  onBulkToggleMaintenance: () => void;
  onBulkDelete: () => void;
  onViewDetails: (bin: SmartBinRecord) => void;
  onEdit: (bin: SmartBinRecord) => void;
  onAssignOwner: (bin: SmartBinRecord) => void;
  onToggleMaintenance: (bin: SmartBinRecord) => void;
  onDelete: (bin: SmartBinRecord) => void;
  onRegisterClick: () => void;
  onLocateOnMap?: (bin: SmartBinRecord) => void;
}

export default function BinDataTable({
  bins,
  loading,
  loadError,
  onRetry,
  viewMode,
  selectedBinIds,
  onToggleSelectAll,
  onToggleSelectBin,
  onClearSelection,
  onBulkToggleMaintenance,
  onBulkDelete,
  onViewDetails,
  onEdit,
  onAssignOwner,
  onToggleMaintenance,
  onDelete,
  onRegisterClick,
  onLocateOnMap,
}: BinDataTableProps) {
  const router = useRouter();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isSelectionMode, setIsSelectionMode] = useState(false);

  const handleLocateOnMap = (bin: SmartBinRecord) => {
    if (onLocateOnMap) {
      onLocateOnMap(bin);
    } else {
      router.push(`/dashboard?binId=${bin.id}`);
    }
  };

  const showCheckboxes = isSelectionMode || selectedBinIds.length > 0;

  const isAllSelected =
    bins.length > 0 && bins.every((bin) => selectedBinIds.includes(bin.id));
  const isSomeSelected =
    bins.some((bin) => selectedBinIds.includes(bin.id)) && !isAllSelected;

  const selectedBins = bins.filter((bin) => selectedBinIds.includes(bin.id));
  const allSelectedInMaintenance =
    selectedBins.length > 0 &&
    selectedBins.every(
      (bin) =>
        deriveOperationalStatus(bin) === BinStatusEnum.MAINTENANCE ||
        bin.status?.status === BinStatusEnum.MAINTENANCE,
    );

  const handleCopyEui = (eui: string, id: string) => {
    navigator.clipboard.writeText(eui);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-zinc-200 bg-white p-12 text-center shadow-xs dark:border-zinc-800 dark:bg-zinc-950">
        <div className="h-9 w-9 animate-spin rounded-full border-4 border-blue-600 border-t-transparent dark:border-blue-400 dark:border-t-transparent" />
        <p className="mt-4 text-sm font-medium text-zinc-600 dark:text-zinc-400">
          Loading SmartBin telemetry & device inventory...
        </p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-rose-50/50 py-16 px-4 text-center shadow-xs dark:border-rose-900/50 dark:bg-rose-950/20">
        <div className="rounded-full bg-rose-100 p-4 text-rose-600 dark:bg-rose-950 dark:text-rose-400">
          <AlertTriangle className="h-8 w-8" />
        </div>
        <h3 className="mt-4 text-base font-semibold text-zinc-900 dark:text-zinc-100">
          Failed to Load Smart Bins Data
        </h3>
        <p className="mt-1 max-w-sm text-xs text-zinc-600 dark:text-zinc-400">
          {loadError}
        </p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-zinc-800 active:scale-95 transition-all dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200 cursor-pointer"
          >
            <RotateCw className="h-3.5 w-3.5" />
            Retry Loading
          </button>
        )}
      </div>
    );
  }

  if (bins.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-300 bg-white py-16 px-4 text-center shadow-xs dark:border-zinc-800 dark:bg-zinc-950">
        <div className="rounded-full bg-zinc-100 p-4 text-zinc-400 dark:bg-zinc-900 dark:text-zinc-500">
          <Layers className="h-8 w-8" />
        </div>
        <h3 className="mt-4 text-base font-semibold text-zinc-900 dark:text-zinc-100">
          No Smart Bins Found
        </h3>
        <p className="mt-1 max-w-sm text-xs text-zinc-500 dark:text-zinc-400">
          No records match your active search or dropdown criteria. Try
          resetting filters or register a new bin.
        </p>
        <button
          type="button"
          onClick={onRegisterClick}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-700 active:scale-95 transition-all"
        >
          + Register New Bin
        </button>
      </div>
    );
  }

  return (
    <div className="relative space-y-0">
      {/* TABLE VIEW (Default) */}
      {viewMode === "table" ? (
        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xs dark:border-zinc-800 dark:bg-zinc-950">
          {/* Top Selection Header Bar (Modern Contextual Toolbar) */}
          <div
            className={`flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 border-b transition-colors duration-200 ${
              showCheckboxes
                ? "bg-blue-50/60 dark:bg-blue-950/30 border-blue-200/80 dark:border-blue-800/50"
                : "bg-white dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800"
            }`}
          >
            <div className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
              {showCheckboxes ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-bold text-blue-700 dark:bg-blue-900/60 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/60">
                  {selectedBinIds.length} of {bins.length} bins selected
                </span>
              ) : (
                <>
                  Showing{" "}
                  <strong className="text-zinc-900 dark:text-zinc-100">
                    1–{bins.length}
                  </strong>{" "}
                  of{" "}
                  <strong className="text-zinc-900 dark:text-zinc-100">
                    {bins.length}
                  </strong>{" "}
                  bins
                </>
              )}
            </div>

            {/* Selection Action Buttons */}
            <div className="flex items-center gap-1.5">
              {showCheckboxes ? (
                <>
                  {/* Bulk Actions (Only visible when 1 or more items selected) */}
                  {selectedBinIds.length > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={onBulkToggleMaintenance}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-all duration-150 active:scale-95 shadow-2xs cursor-pointer ${
                          allSelectedInMaintenance
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-900/50"
                            : "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300 dark:hover:bg-amber-900/50"
                        }`}
                        title={
                          allSelectedInMaintenance
                            ? "Restore selected smart bins to operational status based on live fill telemetry"
                            : "Place selected smart bins into maintenance mode"
                        }
                      >
                        {allSelectedInMaintenance ? (
                          <CheckCircle2 className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Power className="h-3 w-3 text-amber-600 dark:text-amber-400" />
                        )}
                        <span>
                          {allSelectedInMaintenance
                            ? `Restore to Operational (${selectedBinIds.length})`
                            : `Set Maintenance (${selectedBinIds.length})`}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={onBulkDelete}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500 hover:bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white transition-all duration-150 active:scale-95 shadow-2xs cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Remove ({selectedBinIds.length})</span>
                      </button>
                    </>
                  )}

                  {/* Select All / Deselect All Button */}
                  <button
                    type="button"
                    onClick={onToggleSelectAll}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50 dark:border-blue-800 dark:bg-zinc-900 dark:text-blue-300 dark:hover:bg-blue-950/50 transition-all duration-150 active:scale-95 shadow-2xs cursor-pointer"
                  >
                    <CheckSquare className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                    <span>{isAllSelected ? "Deselect All" : "Select All"}</span>
                  </button>

                  {/* Cancel / Exit Selection Mode Button */}
                  <button
                    type="button"
                    onClick={() => {
                      onClearSelection();
                      setIsSelectionMode(false);
                    }}
                    className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 transition-all duration-150 active:scale-95 shadow-2xs cursor-pointer"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsSelectionMode(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 transition-all duration-150 active:scale-95 shadow-2xs cursor-pointer"
                >
                  <CheckSquare className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  <span>Select</span>
                </button>
              )}
            </div>
          </div>

          <div className="w-full overflow-x-auto scrollbar-thin">
            <table className="w-full text-left text-xs border-collapse">
              {/* Header */}
              <thead className="border-b border-zinc-200 bg-zinc-50/90 text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/90 dark:text-zinc-400">
                <tr>
                  {/* Select All Checkbox */}
                  {showCheckboxes && (
                    <th scope="col" className="w-9 px-3.5 py-2.5">
                      <input
                        type="checkbox"
                        checked={isAllSelected}
                        ref={(input) => {
                          if (input) input.indeterminate = isSomeSelected;
                        }}
                        onChange={onToggleSelectAll}
                        className="h-3.5 w-3.5 rounded border-zinc-300 text-blue-600 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-900 dark:checked:bg-blue-600 cursor-pointer transition-transform duration-150 active:scale-90"
                        aria-label="Select all rows"
                      />
                    </th>
                  )}
                  <th scope="col" className="px-3.5 py-2.5 font-bold">
                    Serial / Device EUI
                  </th>
                  <th scope="col" className="px-3.5 py-2.5 font-bold">
                    Location & Zone
                  </th>
                  <th scope="col" className="px-3.5 py-2.5 font-bold">
                    Gateway
                  </th>
                  <th scope="col" className="px-3.5 py-2.5 font-bold">
                    Owner Name
                  </th>
                  <th
                    scope="col"
                    className="px-3.5 py-2.5 font-bold min-w-[120px]"
                  >
                    Fill Level
                  </th>
                  <th scope="col" className="px-3.5 py-2.5 font-bold">
                    Status
                  </th>
                  <th scope="col" className="px-3.5 py-2.5 font-bold">
                    Battery
                  </th>
                  <th
                    scope="col"
                    className="px-3.5 py-2.5 font-bold whitespace-nowrap"
                  >
                    Last Heartbeat
                  </th>
                  <th
                    scope="col"
                    className="w-24 px-3.5 py-2.5 text-right font-bold"
                  >
                    Actions
                  </th>
                </tr>
              </thead>

              {/* Table Body */}
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/60">
                {bins.map((bin) => {
                  const isSelected = selectedBinIds.includes(bin.id);
                  const fillPct = bin.status?.fillLevelPct;
                  const statusInfo = getStatusBadgeStyle(
                    deriveOperationalStatus(bin),
                  );
                  const fillInfo = getFillLevelColor(fillPct ?? 0);
                  const batteryPct = bin.status?.batteryPct;
                  const batteryInfo = getBatteryIconStyle(batteryPct);

                  return (
                    <tr
                      key={bin.id}
                      onClick={(e) => {
                        if (
                          showCheckboxes &&
                          !(e.target as HTMLElement).closest("button, input, a")
                        ) {
                          onToggleSelectBin(bin.id);
                        }
                      }}
                      className={`group transition-colors duration-150 ${
                        showCheckboxes ? "cursor-pointer" : ""
                      } ${
                        isSelected
                          ? "bg-blue-50/40 hover:bg-blue-50/70 dark:bg-blue-950/20 dark:hover:bg-blue-950/30"
                          : "hover:bg-zinc-50/80 dark:hover:bg-zinc-900/40"
                      }`}
                    >
                      {/* Checkbox */}
                      {showCheckboxes && (
                        <td className="px-3.5 py-2.5">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => onToggleSelectBin(bin.id)}
                            className="h-3.5 w-3.5 rounded border-zinc-300 text-blue-600 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-900 cursor-pointer transition-transform duration-150 active:scale-90"
                            aria-label={`Select bin ${bin.name}`}
                          />
                        </td>
                      )}

                      {/* Serial / Device EUI with Compact Icon Badge */}
                      <td className="px-3.5 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50/80 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400 font-bold text-xs shrink-0 border border-blue-200/50 dark:border-blue-800/50 shadow-2xs">
                            <Radio className="h-3.5 w-3.5" />
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="font-bold text-xs text-zinc-900 dark:text-zinc-50 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate">
                              {bin.name}
                            </span>
                            <div className="flex items-center gap-1 text-zinc-500 dark:text-zinc-400">
                              <span className="font-mono text-[11px] text-zinc-600 dark:text-zinc-400 truncate">
                                {bin.deviceEui}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopyEui(bin.deviceEui, bin.id)
                                }
                                className="rounded p-0.5 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 transition-colors shrink-0"
                                title="Copy EUI to clipboard"
                              >
                                {copiedId === bin.id ? (
                                  <Check className="h-2.5 w-2.5 text-emerald-500" />
                                ) : (
                                  <Copy className="h-2.5 w-2.5" />
                                )}
                              </button>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Location & Zone */}
                      <td className="px-3.5 py-2.5 max-w-[210px]">
                        <div className="flex flex-col min-w-0">
                          <div className="flex items-center gap-1.5 text-zinc-900 dark:text-zinc-100 font-medium text-xs truncate">
                            <MapPin className="h-3 w-3 text-zinc-400 shrink-0" />
                            <span className="truncate">
                              {bin.locationName || "Unassigned Location"}
                            </span>
                          </div>
                          {bin.latitude != null &&
                          bin.longitude != null &&
                          !isNaN(Number(bin.latitude)) &&
                          !isNaN(Number(bin.longitude)) ? (
                            <div className="flex items-center gap-1.5 mt-1 pl-4.5">
                              <span className="text-[10px] text-zinc-400 dark:text-zinc-500 font-mono truncate">
                                GPS: {Number(bin.latitude).toFixed(3)},{" "}
                                {Number(bin.longitude).toFixed(3)}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleLocateOnMap(bin);
                                }}
                                title="Locate on Dashboard Map"
                                className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-400 dark:hover:bg-blue-900/60 transition cursor-pointer"
                              >
                                <span>Locate</span>
                                <ExternalLink className="h-2.5 w-2.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1 mt-1 pl-4.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onEdit(bin);
                                }}
                                title="Click to pin GPS coordinates for this bin"
                                className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-600 hover:text-amber-700 dark:text-amber-400 dark:hover:text-amber-300 hover:underline cursor-pointer"
                              >
                                <span>⚠️ Unmapped · Drop Pin</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Gateway */}
                      <td className="px-3.5 py-2.5 max-w-[170px]">
                        {bin.gateway ? (
                          <div
                            className="flex flex-col min-w-0"
                            title={`Gateway EUI: ${bin.gateway.eui}`}
                          >
                            <div className="flex items-center gap-1.5 font-medium text-xs text-zinc-900 dark:text-zinc-100 truncate">
                              <span
                                className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                                  bin.gateway.isOnline
                                    ? "bg-emerald-500"
                                    : "bg-zinc-400 dark:bg-zinc-600"
                                }`}
                              />
                              <span className="truncate">
                                {bin.gateway.name}
                              </span>
                            </div>
                            <span className="font-mono text-[10px] text-zinc-400 dark:text-zinc-500 truncate pl-3">
                              {bin.gateway.eui}
                            </span>
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 dark:bg-zinc-800/80 border border-zinc-200/60 dark:border-zinc-700/60 px-2 py-0.5 text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
                            <span className="h-1 w-1 rounded-full bg-zinc-400" />
                            Unassigned
                          </span>
                        )}
                      </td>

                      {/* Owner Name */}
                      <td className="px-3.5 py-2.5 max-w-[160px]">
                        {bin.owner ? (
                          <div className="flex items-center gap-1 text-zinc-800 dark:text-zinc-200 font-medium text-xs truncate">
                            <Building2 className="h-3 w-3 text-zinc-400 shrink-0" />
                            <span className="truncate">{bin.owner.name}</span>
                          </div>
                        ) : (
                          <span className="inline-flex rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                            Unassigned
                          </span>
                        )}
                      </td>

                      {/* Fill Level */}
                      <td className="px-3.5 py-2.5 min-w-[120px]">
                        <div className="space-y-0.5">
                          <div className="flex items-center justify-between text-xs">
                            <span
                              className={`font-bold ${fillPct != null ? fillInfo.textClass : "text-zinc-400 font-medium"}`}
                            >
                              {fillPct != null ? `${fillPct}%` : "N/A"}
                            </span>
                            <span className="text-[9px] text-zinc-400">
                              {fillPct != null
                                ? fillPct >= bin.criticalThreshold
                                  ? "Critical"
                                  : fillPct >= bin.warningThreshold
                                    ? "Warning"
                                    : "Normal"
                                : "No Telemetry"}
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                fillPct != null
                                  ? fillInfo.barClass
                                  : "bg-zinc-300 dark:bg-zinc-700"
                              }`}
                              style={{
                                width:
                                  fillPct != null
                                    ? `${Math.min(100, Math.max(0, fillPct))}%`
                                    : "0%",
                              }}
                            />
                          </div>
                        </div>
                      </td>

                      {/* Status Badge */}
                      <td className="px-3.5 py-2.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${statusInfo.className}`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${statusInfo.dotColor}`}
                          />
                          {statusInfo.label}
                        </span>
                      </td>

                      {/* Battery */}
                      <td className="px-3.5 py-2.5 whitespace-nowrap">
                        <div className="flex items-center gap-1 text-zinc-700 dark:text-zinc-300">
                          <Battery
                            className={`h-3.5 w-3.5 ${batteryInfo.colorClass}`}
                          />
                          <span
                            className={`font-mono text-xs ${batteryInfo.colorClass}`}
                          >
                            {batteryPct != null ? `${batteryPct}%` : "N/A"}
                          </span>
                        </div>
                      </td>

                      {/* Last Heartbeat */}
                      <td className="px-3.5 py-2.5 text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                        <div className="flex items-center gap-1 text-[11px]">
                          <Clock className="h-3 w-3 text-zinc-400 shrink-0" />
                          <span>
                            {formatRelativeTime(bin.status?.recordedAt)}
                          </span>
                        </div>
                      </td>

                      {/* Actions Column */}
                      <td className="px-3.5 py-2.5 text-right">
                        <div className="flex items-center justify-end gap-0.5">
                          <button
                            type="button"
                            onClick={() => onViewDetails(bin)}
                            className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-blue-600 dark:hover:bg-zinc-800 dark:hover:text-blue-400 transition-all active:scale-90 cursor-pointer"
                            title="View Details"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEdit(bin)}
                            className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-amber-600 dark:hover:bg-zinc-800 dark:hover:text-amber-400 transition-all active:scale-90 cursor-pointer"
                            title="Edit Bin"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(bin)}
                            className="rounded-md p-1 text-zinc-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 transition-all active:scale-90 cursor-pointer"
                            title="Delete Bin"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>

                          <BinActionMenu
                            bin={bin}
                            onViewDetails={onViewDetails}
                            onEdit={onEdit}
                            onAssignOwner={onAssignOwner}
                            onToggleMaintenance={onToggleMaintenance}
                            onDelete={onDelete}
                            onLocateOnMap={handleLocateOnMap}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* CARD GRID VIEW (Alternate View) */
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {bins.map((bin) => {
            const isSelected = selectedBinIds.includes(bin.id);
            const fillPct = bin.status?.fillLevelPct;
            const statusInfo = getStatusBadgeStyle(
              deriveOperationalStatus(bin),
            );
            const fillInfo = getFillLevelColor(fillPct ?? 0);
            const batteryPct = bin.status?.batteryPct;
            const batteryInfo = getBatteryIconStyle(batteryPct);

            return (
              <div
                key={bin.id}
                className={`relative flex flex-col justify-between rounded-2xl border p-4 transition-all duration-200 ${
                  isSelected
                    ? "border-blue-500 bg-blue-50/30 dark:border-blue-500 dark:bg-blue-950/20 shadow-md"
                    : "border-zinc-200 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-zinc-700"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      {showCheckboxes && (
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => onToggleSelectBin(bin.id)}
                          className="mt-1 h-4 w-4 rounded-md border-zinc-300 text-blue-600 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-900 cursor-pointer transition-transform duration-150 active:scale-90"
                        />
                      )}
                      <div>
                        <h4 className="font-bold text-zinc-900 dark:text-zinc-50">
                          {bin.name}
                        </h4>
                        <div className="flex items-center gap-1 text-xs text-zinc-500 font-mono">
                          <span>{bin.deviceEui}</span>
                          <button
                            type="button"
                            onClick={() => handleCopyEui(bin.deviceEui, bin.id)}
                            className="p-0.5 hover:text-zinc-900 dark:hover:text-white"
                          >
                            {copiedId === bin.id ? (
                              <Check className="h-3 w-3 text-emerald-500" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${statusInfo.className}`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${statusInfo.dotColor}`}
                      />
                      {statusInfo.label}
                    </span>
                  </div>

                  <div className="mt-3 space-y-1.5 text-xs text-zinc-600 dark:text-zinc-400">
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <MapPin className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
                        <span className="truncate">
                          {bin.locationName || "Unassigned Location"}
                        </span>
                      </div>
                      {bin.latitude != null &&
                      bin.longitude != null &&
                      !isNaN(Number(bin.latitude)) &&
                      !isNaN(Number(bin.longitude)) ? (
                        <button
                          type="button"
                          onClick={() => handleLocateOnMap(bin)}
                          title="Locate on Dashboard Map"
                          className="shrink-0 text-[10px] font-semibold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-0.5 bg-blue-50 dark:bg-blue-950/60 px-1.5 py-0.5 rounded cursor-pointer"
                        >
                          <span>Locate</span>
                          <ExternalLink className="h-2.5 w-2.5" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onEdit(bin)}
                          title="Click to drop pin"
                          className="shrink-0 text-[10px] font-semibold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                        >
                          Drop Pin
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Radio className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
                      <span className="truncate">
                        Gateway:{" "}
                        <strong className="text-zinc-800 dark:text-zinc-200">
                          {bin.gateway ? bin.gateway.name : "Unassigned"}
                        </strong>
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Building2 className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
                      <span className="truncate">
                        Owner: {bin.owner?.name || "Unassigned"}
                      </span>
                    </div>
                  </div>

                  {/* Fill Level */}
                  <div className="mt-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-zinc-500">Fill level</span>
                      <span
                        className={
                          fillPct != null ? fillInfo.textClass : "text-zinc-400"
                        }
                      >
                        {fillPct != null ? `${fillPct}%` : "N/A"}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          fillPct != null
                            ? fillInfo.barClass
                            : "bg-zinc-300 dark:bg-zinc-700"
                        }`}
                        style={{
                          width:
                            fillPct != null
                              ? `${Math.min(100, Math.max(0, fillPct))}%`
                              : "0%",
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* Footer buttons */}
                <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-3 dark:border-zinc-800/80 text-xs">
                  <div className="flex items-center gap-1 text-zinc-500">
                    <Battery className={`h-4 w-4 ${batteryInfo.colorClass}`} />
                    <span>{batteryPct != null ? `${batteryPct}%` : "N/A"}</span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleLocateOnMap(bin)}
                      className="rounded-lg p-1.5 text-blue-600 hover:bg-blue-50 hover:text-blue-700 dark:text-blue-400 dark:hover:bg-blue-950/40 transition-all active:scale-90 cursor-pointer"
                      title="View on Dashboard Map"
                    >
                      <MapPin className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onViewDetails(bin)}
                      className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-white transition-all active:scale-90"
                      title="View Details"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onEdit(bin)}
                      className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-white transition-all active:scale-90"
                      title="Edit"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(bin)}
                      className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-all active:scale-90"
                      title="Delete Bin"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
