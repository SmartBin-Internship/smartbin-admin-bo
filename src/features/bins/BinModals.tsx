"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import {
  X,
  Loader2,
  AlertTriangle,
  Power,
  Trash2,
  UserCheck,
  Copy,
  Check,
  MapPin,
} from "lucide-react";
import {
  SmartBinRecord,
  BinStatusEnum,
  CreateBinPayload,
  UpdateBinPayload,
  BatchCreateBinPayload,
  BatchCreateBinResult,
} from "@/services/bin.service";
import { OwnerRecord } from "@/services/owner.service";
import { formatRelativeTime, getStatusBadgeStyle } from "./binUtils";
import RegisterBinModal from "./RegisterBinModal";
import EditBinModal from "./EditBinModal";
import OwnerSelectCombobox from "./OwnerSelectCombobox";

const BinLocationPreviewMap = dynamic(
  () => import("@/components/map/BinLocationPreviewMap"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[180px] w-full items-center justify-center rounded-xl border border-zinc-200 bg-zinc-100 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900">
        <Loader2 className="h-4 w-4 animate-spin text-blue-500 mr-2" />
        Loading location map...
      </div>
    ),
  },
);

interface BinModalsProps {
  // Modal Visibility
  isCreateOpen: boolean;
  isEditOpen: boolean;
  isViewOpen: boolean;
  isAssignOpen: boolean;
  isStatusOpen: boolean;
  isDeleteOpen: boolean;
  isBulkDeleteOpen: boolean;

  // Selected Target Bin
  selectedBin: SmartBinRecord | null;
  selectedCount?: number;

  // Close handlers
  onCloseCreate: () => void;
  onCloseEdit: () => void;
  onCloseView: () => void;
  onCloseAssign: () => void;
  onCloseStatus: () => void;
  onCloseDelete: () => void;
  onCloseBulkDelete: () => void;

  // Form State & Handlers
  createFormData: CreateBinPayload;
  setCreateFormData: React.Dispatch<React.SetStateAction<CreateBinPayload>>;
  onCreateSubmit: (e: React.FormEvent) => void;
  onCreateBatchSubmit?: (
    payload: BatchCreateBinPayload,
    onProgress: (current: number, total: number) => void,
  ) => Promise<BatchCreateBinResult | void>;

  editFormData: UpdateBinPayload;
  setEditFormData: React.Dispatch<React.SetStateAction<UpdateBinPayload>>;
  onEditSubmit: (e: React.FormEvent) => void;

  targetOwnerId: string;
  setTargetOwnerId: (id: string) => void;
  onAssignSubmit: (e: React.FormEvent) => void;

  targetStatus: BinStatusEnum;
  setTargetStatus: (status: BinStatusEnum) => void;
  onStatusSubmit: (e: React.FormEvent) => void;

  onConfirmDelete: () => void;
  onConfirmBulkDelete: () => void;

  // Data & Status
  owners: OwnerRecord[];
  submitting: boolean;
  formError: string | null;
}

export default function BinModals({
  isCreateOpen,
  isEditOpen,
  isViewOpen,
  isAssignOpen,
  isStatusOpen,
  isDeleteOpen,
  isBulkDeleteOpen,
  selectedBin,
  selectedCount = 0,
  onCloseCreate,
  onCloseEdit,
  onCloseView,
  onCloseAssign,
  onCloseStatus,
  onCloseDelete,
  onCloseBulkDelete,
  createFormData,
  setCreateFormData,
  onCreateSubmit,
  onCreateBatchSubmit,
  editFormData,
  setEditFormData,
  onEditSubmit,
  targetOwnerId,
  setTargetOwnerId,
  onAssignSubmit,
  targetStatus,
  setTargetStatus,
  onStatusSubmit,
  onConfirmDelete,
  onConfirmBulkDelete,
  owners,
  submitting,
  formError,
}: BinModalsProps) {
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const handleCopy = (text: string, fieldId: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldId);
    setTimeout(() => setCopiedField(null), 2000);
  };

  return (
    <>
      {/* ------------------------------------------------------------------ */}
      {/* 1. REGISTER NEW BIN MODAL */}
      {/* ------------------------------------------------------------------ */}
      <RegisterBinModal
        isOpen={isCreateOpen}
        onClose={onCloseCreate}
        createFormData={createFormData}
        setCreateFormData={setCreateFormData}
        onSubmitSingle={onCreateSubmit}
        onSubmitBatch={onCreateBatchSubmit}
        owners={owners}
        submitting={submitting}
        formError={formError}
      />

      {/* ------------------------------------------------------------------ */}
      {/* 2. EDIT BIN CONFIGURATION MODAL */}
      {/* ------------------------------------------------------------------ */}
      <EditBinModal
        isOpen={isEditOpen}
        onClose={onCloseEdit}
        selectedBin={selectedBin}
        editFormData={editFormData}
        setEditFormData={setEditFormData}
        onSubmit={onEditSubmit}
        submitting={submitting}
        formError={formError}
      />

      {/* ------------------------------------------------------------------ */}
      {/* 3. VIEW BIN DETAILS MODAL */}
      {/* ------------------------------------------------------------------ */}
      {isViewOpen && selectedBin && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-3 sm:p-4 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="relative flex max-h-[90vh] w-full max-w-lg md:max-w-xl flex-col rounded-2xl border border-zinc-200 bg-white shadow-2xl transition-all dark:border-zinc-800 dark:bg-zinc-950 overflow-hidden">
            {/* Modal Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-zinc-100 px-4 py-3 dark:border-zinc-800/80">
              <div>
                <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
                  {selectedBin.name}
                </h3>
                <div className="flex items-center gap-1.5 text-xs font-mono text-zinc-500 dark:text-zinc-400 mt-0.5">
                  <span>Device EUI: {selectedBin.deviceEui}</span>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(selectedBin.deviceEui, "view-eui")
                    }
                    className="rounded p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 transition-colors"
                    title="Copy Device EUI"
                  >
                    {copiedField === "view-eui" ? (
                      <Check className="h-3 w-3 text-emerald-500" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseView}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Scrollable Modal Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
              {/* Top Status & Fill Level Cards */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-zinc-100 bg-zinc-50 p-2.5 dark:border-zinc-800/60 dark:bg-zinc-900">
                  <span className="text-[10px] font-semibold uppercase text-zinc-400">
                    Telemetry Status
                  </span>
                  <div className="mt-1">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-semibold ${
                        getStatusBadgeStyle(
                          selectedBin.status?.status || BinStatusEnum.OFFLINE,
                        ).className
                      }`}
                    >
                      {
                        getStatusBadgeStyle(
                          selectedBin.status?.status || BinStatusEnum.OFFLINE,
                        ).label
                      }
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-zinc-100 bg-zinc-50 p-2.5 dark:border-zinc-800/60 dark:bg-zinc-900">
                  <span className="text-[10px] font-semibold uppercase text-zinc-400">
                    Fill Level
                  </span>
                  <p className="mt-1 text-base font-bold text-zinc-900 dark:text-zinc-100">
                    {selectedBin.status?.fillLevelPct != null
                      ? `${selectedBin.status.fillLevelPct}%`
                      : "N/A"}
                  </p>
                </div>
              </div>

              {/* Physical Location Map & Pin Section */}
              <div className="rounded-xl border border-zinc-100 bg-zinc-50/70 p-3 dark:border-zinc-800/60 dark:bg-zinc-900/60 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                      Physical Placement & Map Location
                    </span>
                  </div>
                  {selectedBin.latitude && selectedBin.longitude ? (
                    <span className="font-mono text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded-md">
                      {Number(selectedBin.latitude).toFixed(4)},{" "}
                      {Number(selectedBin.longitude).toFixed(4)}
                    </span>
                  ) : (
                    <span className="text-[10px] text-zinc-400">
                      No coordinates
                    </span>
                  )}
                </div>

                {/* Location String Display */}
                <div className="rounded-lg bg-white p-2 border border-zinc-200/80 dark:bg-zinc-900 dark:border-zinc-800">
                  <span className="text-[9px] uppercase font-bold text-zinc-400 block">
                    Assigned Location:
                  </span>
                  <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 truncate">
                    {selectedBin.locationName || "Unassigned Location"}
                  </p>
                </div>

                {/* Interactive Map Pin or Empty State */}
                {selectedBin.latitude && selectedBin.longitude ? (
                  <BinLocationPreviewMap
                    latitude={Number(selectedBin.latitude)}
                    longitude={Number(selectedBin.longitude)}
                    binName={selectedBin.name}
                    locationName={selectedBin.locationName}
                    fillLevelPct={selectedBin.status?.fillLevelPct}
                    height="175px"
                  />
                ) : (
                  <div className="rounded-lg border border-dashed border-zinc-200 bg-white p-3 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                    <MapPin className="h-4 w-4 mx-auto mb-1 text-zinc-400 opacity-60" />
                    <p className="font-medium text-zinc-700 dark:text-zinc-300">
                      No GPS coordinates mapped for this bin.
                    </p>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      You can drop a pin by choosing <strong>Edit</strong> in
                      the Actions Menu.
                    </p>
                  </div>
                )}
              </div>

              {/* Hardware & Association Specifications Card */}
              <div className="space-y-1.5 rounded-xl border border-zinc-100 bg-zinc-50/70 p-3 dark:border-zinc-800/60 dark:bg-zinc-900/60">
                <div className="flex items-center justify-between py-0.5">
                  <span className="text-zinc-500 dark:text-zinc-400">
                    Bin ID:
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[11px] font-semibold text-zinc-900 dark:text-zinc-100 select-all">
                      {selectedBin.id}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(selectedBin.id, "view-id")}
                      className="rounded p-0.5 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 transition-colors"
                      title="Copy Bin ID"
                    >
                      {copiedField === "view-id" ? (
                        <Check className="h-3 w-3 text-emerald-500" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between py-0.5">
                  <span className="text-zinc-500 dark:text-zinc-400">
                    Associated Gateway:
                  </span>
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {selectedBin.gateway ? (
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            selectedBin.gateway.isOnline
                              ? "bg-emerald-500"
                              : "bg-zinc-400"
                          }`}
                        />
                        <span>{selectedBin.gateway.name}</span>
                        <span className="text-[10px] text-zinc-400 font-mono">
                          ({selectedBin.gateway.eui})
                        </span>
                      </span>
                    ) : (
                      <span className="text-zinc-400 font-normal">
                        Unassigned
                      </span>
                    )}
                  </span>
                </div>

                <div className="flex items-center justify-between py-0.5">
                  <span className="text-zinc-500 dark:text-zinc-400">
                    B2B Owner:
                  </span>
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {selectedBin.owner?.name || "Unassigned"}
                  </span>
                </div>

                <div className="flex items-center justify-between py-0.5">
                  <span className="text-zinc-500 dark:text-zinc-400">
                    Battery Telemetry:
                  </span>
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {selectedBin.status?.batteryPct != null
                      ? `${selectedBin.status.batteryPct}%`
                      : "N/A (No telemetry)"}
                  </span>
                </div>

                <div className="flex items-center justify-between py-0.5">
                  <span className="text-zinc-500 dark:text-zinc-400">
                    Bin Depth:
                  </span>
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {selectedBin.binDepthCm} cm
                  </span>
                </div>

                <div className="flex items-center justify-between py-0.5">
                  <span className="text-zinc-500 dark:text-zinc-400">
                    Thresholds:
                  </span>
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    Warning: {selectedBin.warningThreshold}% • Critical:{" "}
                    {selectedBin.criticalThreshold}%
                  </span>
                </div>

                <div className="flex items-center justify-between py-0.5">
                  <span className="text-zinc-500 dark:text-zinc-400">
                    Last Ping:
                  </span>
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {formatRelativeTime(selectedBin.status?.recordedAt)}
                  </span>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex shrink-0 justify-end border-t border-zinc-100 bg-zinc-50/70 px-4 py-2.5 dark:border-zinc-800/80 dark:bg-zinc-900/40">
              <button
                type="button"
                onClick={onCloseView}
                className="rounded-xl bg-zinc-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* 4. ASSIGN OWNER MODAL */}
      {/* ------------------------------------------------------------------ */}
      {isAssignOpen && selectedBin && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-950">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-4 dark:border-zinc-800/80">
              <div className="flex items-center gap-2">
                <UserCheck className="h-5 w-5 text-amber-500" />
                <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
                  Assign Owner
                </h3>
              </div>
              <button
                type="button"
                onClick={onCloseAssign}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={onAssignSubmit} className="mt-4 space-y-4">
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Select a new organization or B2B owner account to assign control
                of{" "}
                <strong className="text-zinc-900 dark:text-zinc-100">
                  {selectedBin.name}
                </strong>
                .
              </p>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Target Owner
                </label>
                <OwnerSelectCombobox
                  owners={owners}
                  selectedOwnerId={targetOwnerId || ""}
                  onSelect={(id) => setTargetOwnerId(id)}
                  placeholder="Search and select target owner..."
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-100 dark:border-zinc-800/80">
                <button
                  type="button"
                  onClick={onCloseAssign}
                  className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-md hover:bg-amber-700 disabled:opacity-50"
                >
                  {submitting && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  <span>Assign Owner</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* 5. OPERATIONAL STATUS / MAINTENANCE MODAL */}
      {/* ------------------------------------------------------------------ */}
      {isStatusOpen && selectedBin && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-950">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-4 dark:border-zinc-800/80">
              <div className="flex items-center gap-2">
                <Power className="h-5 w-5 text-blue-500" />
                <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
                  Update Operational Status
                </h3>
              </div>
              <button
                type="button"
                onClick={onCloseStatus}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={onStatusSubmit} className="mt-4 space-y-4">
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Change operational status state for{" "}
                <strong className="text-zinc-900 dark:text-zinc-100">
                  {selectedBin.name}
                </strong>
                .
              </p>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Status Mode
                </label>
                <select
                  value={targetStatus}
                  onChange={(e) =>
                    setTargetStatus(e.target.value as BinStatusEnum)
                  }
                  className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-900 outline-none transition-all focus:border-blue-500 focus:ring-1 focus:ring-blue-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-blue-400 dark:focus:ring-blue-400"
                >
                  <option
                    value={BinStatusEnum.AVAILABLE}
                    className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                  >
                    Available (Online Normal)
                  </option>
                  <option
                    value={BinStatusEnum.WARNING}
                    className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                  >
                    Warning (Attention)
                  </option>
                  <option
                    value={BinStatusEnum.FULL}
                    className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                  >
                    Critical (Full Bin)
                  </option>
                  <option
                    value={BinStatusEnum.MAINTENANCE}
                    className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                  >
                    Maintenance Mode
                  </option>
                  <option
                    value={BinStatusEnum.OFFLINE}
                    className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                  >
                    Offline
                  </option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-100 dark:border-zinc-800/80">
                <button
                  type="button"
                  onClick={onCloseStatus}
                  className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-md hover:bg-blue-700 disabled:opacity-50"
                >
                  {submitting && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  <span>Update Status</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* 6. SINGLE DELETE BIN MODAL */}
      {/* ------------------------------------------------------------------ */}
      {isDeleteOpen && selectedBin && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-6 shadow-2xl dark:border-rose-900/60 dark:bg-zinc-950">
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-rose-100 p-3 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
                  Delete Smart Bin?
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  This operation cannot be undone.
                </p>
              </div>
            </div>

            <p className="mt-4 text-xs text-zinc-600 dark:text-zinc-300">
              Are you sure you want to permanently delete{" "}
              <strong className="text-zinc-900 dark:text-zinc-100">
                {selectedBin.name}
              </strong>{" "}
              (EUI: <span className="font-mono">{selectedBin.deviceEui}</span>)?
            </p>

            <div className="mt-6 flex items-center justify-end gap-3 border-t border-zinc-100 pt-4 dark:border-zinc-800/80">
              <button
                type="button"
                onClick={onCloseDelete}
                className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onConfirmDelete}
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-md hover:bg-rose-700 disabled:opacity-50"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Delete Permanently</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* 7. BULK DELETE MODAL */}
      {/* ------------------------------------------------------------------ */}
      {isBulkDeleteOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-6 shadow-2xl dark:border-rose-900/60 dark:bg-zinc-950">
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-rose-100 p-3 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                <Trash2 className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
                  Bulk Delete {selectedCount} Bins?
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Permanent batch removal action.
                </p>
              </div>
            </div>

            <p className="mt-4 text-xs text-zinc-600 dark:text-zinc-300">
              Are you sure you want to delete all{" "}
              <strong className="text-zinc-900 dark:text-zinc-100">
                {selectedCount}
              </strong>{" "}
              selected smart bin records from system database?
            </p>

            <div className="mt-6 flex items-center justify-end gap-3 border-t border-zinc-100 pt-4 dark:border-zinc-800/80">
              <button
                type="button"
                onClick={onCloseBulkDelete}
                className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onConfirmBulkDelete}
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-md hover:bg-rose-700 disabled:opacity-50"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Confirm Bulk Delete</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
