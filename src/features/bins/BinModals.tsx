"use client";

import React from "react";
import {
  X,
  Loader2,
  AlertTriangle,
  Building2,
  MapPin,
  Battery,
  Radio,
  Clock,
  Layers,
  Power,
  Trash2,
  UserCheck,
  CheckCircle2,
} from "lucide-react";
import {
  SmartBinRecord,
  BinStatusEnum,
  CreateBinPayload,
  UpdateBinPayload,
} from "@/services/bin.service";
import { OwnerRecord } from "@/services/owner.service";
import { formatRelativeTime, getStatusBadgeStyle } from "./binUtils";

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
  return (
    <>
      {/* ------------------------------------------------------------------ */}
      {/* 1. REGISTER NEW BIN MODAL */}
      {/* ------------------------------------------------------------------ */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-xl rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-950">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-4 dark:border-zinc-800/80">
              <div className="flex items-center gap-2">
                <div className="rounded-xl bg-blue-500/10 p-2 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400">
                  <Layers className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-zinc-900 dark:text-zinc-50">
                    Register New Smart Bin
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Provision new LoRaWAN hardware bin telemetry sensor node.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseCreate}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
                {formError}
              </div>
            )}

            <form onSubmit={onCreateSubmit} className="mt-4 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Bin Name / Title <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Bin-HallA-01"
                    value={createFormData.name}
                    onChange={(e) =>
                      setCreateFormData((prev) => ({ ...prev, name: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-900 outline-none focus:border-blue-600 focus:bg-white dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-blue-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Device EUI (Hardware Serial) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 70B3D57ED0001234"
                    value={createFormData.deviceEui}
                    onChange={(e) =>
                      setCreateFormData((prev) => ({ ...prev, deviceEui: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-mono font-medium text-zinc-900 outline-none focus:border-blue-600 focus:bg-white dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-blue-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Assign B2B Owner <span className="text-rose-500">*</span>
                  </label>
                  <select
                    required
                    value={createFormData.ownerId}
                    onChange={(e) =>
                      setCreateFormData((prev) => ({ ...prev, ownerId: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-900 outline-none focus:border-blue-600 focus:bg-white dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-blue-400"
                  >
                    <option value="" disabled>
                      Select an Owner
                    </option>
                    {owners.map((owner) => (
                      <option key={owner.id} value={owner.id}>
                        {owner.name} ({owner.email})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Location / Zone Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Building A - 2nd Floor"
                    value={createFormData.locationName || ""}
                    onChange={(e) =>
                      setCreateFormData((prev) => ({ ...prev, locationName: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-900 outline-none focus:border-blue-600 focus:bg-white dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-blue-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Bin Depth (cm)
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={500}
                    value={createFormData.binDepthCm}
                    onChange={(e) =>
                      setCreateFormData((prev) => ({
                        ...prev,
                        binDepthCm: Number(e.target.value),
                      }))
                    }
                    className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-900 outline-none focus:border-blue-600 focus:bg-white dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-blue-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Warning / Critical Thresholds (%)
                  </label>
                  <div className="mt-1 flex items-center gap-2">
                    <input
                      type="number"
                      placeholder="Warn %"
                      value={createFormData.warningThreshold}
                      onChange={(e) =>
                        setCreateFormData((prev) => ({
                          ...prev,
                          warningThreshold: Number(e.target.value),
                        }))
                      }
                      className="w-1/2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-900 outline-none focus:border-blue-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                    <input
                      type="number"
                      placeholder="Crit %"
                      value={createFormData.criticalThreshold}
                      onChange={(e) =>
                        setCreateFormData((prev) => ({
                          ...prev,
                          criticalThreshold: Number(e.target.value),
                        }))
                      }
                      className="w-1/2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-900 outline-none focus:border-blue-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-100 dark:border-zinc-800/80">
                <button
                  type="button"
                  onClick={onCloseCreate}
                  className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white shadow-md hover:bg-blue-700 disabled:opacity-50"
                >
                  {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Register Bin</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* 2. EDIT BIN CONFIGURATION MODAL */}
      {/* ------------------------------------------------------------------ */}
      {isEditOpen && selectedBin && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-xl rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-950">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-4 dark:border-zinc-800/80">
              <div>
                <h3 className="text-lg font-bold text-zinc-900 dark:text-zinc-50">
                  Edit Bin Configuration
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 font-mono">
                  EUI: {selectedBin.deviceEui}
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseEdit}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
                {formError}
              </div>
            )}

            <form onSubmit={onEditSubmit} className="mt-4 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Bin Name
                  </label>
                  <input
                    type="text"
                    required
                    value={editFormData.name || ""}
                    onChange={(e) =>
                      setEditFormData((prev) => ({ ...prev, name: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-900 outline-none focus:border-blue-600 focus:bg-white dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Location Name
                  </label>
                  <input
                    type="text"
                    value={editFormData.locationName || ""}
                    onChange={(e) =>
                      setEditFormData((prev) => ({ ...prev, locationName: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-900 outline-none focus:border-blue-600 focus:bg-white dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Bin Depth (cm)
                  </label>
                  <input
                    type="number"
                    value={editFormData.binDepthCm || 100}
                    onChange={(e) =>
                      setEditFormData((prev) => ({
                        ...prev,
                        binDepthCm: Number(e.target.value),
                      }))
                    }
                    className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-900 outline-none focus:border-blue-600 focus:bg-white dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Warning Threshold (%)
                  </label>
                  <input
                    type="number"
                    value={editFormData.warningThreshold || 80}
                    onChange={(e) =>
                      setEditFormData((prev) => ({
                        ...prev,
                        warningThreshold: Number(e.target.value),
                      }))
                    }
                    className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-900 outline-none focus:border-blue-600 focus:bg-white dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-100 dark:border-zinc-800/80">
                <button
                  type="button"
                  onClick={onCloseEdit}
                  className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white shadow-md hover:bg-blue-700 disabled:opacity-50"
                >
                  {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* 3. VIEW BIN DETAILS MODAL */}
      {/* ------------------------------------------------------------------ */}
      {isViewOpen && selectedBin && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-lg rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-950">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-4 dark:border-zinc-800/80">
              <div>
                <h3 className="text-lg font-bold text-zinc-900 dark:text-zinc-50">
                  {selectedBin.name}
                </h3>
                <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
                  Device EUI: {selectedBin.deviceEui}
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseView}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-zinc-100 bg-zinc-50 p-3 dark:border-zinc-800/60 dark:bg-zinc-900">
                  <span className="text-[10px] font-semibold uppercase text-zinc-400">
                    Status
                  </span>
                  <div className="mt-1">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-semibold ${
                        getStatusBadgeStyle(selectedBin.status?.status || BinStatusEnum.OFFLINE).className
                      }`}
                    >
                      {getStatusBadgeStyle(selectedBin.status?.status || BinStatusEnum.OFFLINE).label}
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-zinc-100 bg-zinc-50 p-3 dark:border-zinc-800/60 dark:bg-zinc-900">
                  <span className="text-[10px] font-semibold uppercase text-zinc-400">
                    Fill Level
                  </span>
                  <p className="mt-1 text-lg font-bold text-zinc-900 dark:text-zinc-100">
                    {selectedBin.status?.fillLevelPct != null
                      ? `${selectedBin.status.fillLevelPct}%`
                      : "N/A"}
                  </p>
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-zinc-100 bg-zinc-50 p-4 dark:border-zinc-800/60 dark:bg-zinc-900">
                <div className="flex items-center justify-between">
                  <span className="text-zinc-500 dark:text-zinc-400">Location:</span>
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {selectedBin.locationName || "Unassigned"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-zinc-500 dark:text-zinc-400">B2B Owner:</span>
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {selectedBin.owner?.name || "Unassigned"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-zinc-500 dark:text-zinc-400">Battery Telemetry:</span>
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {selectedBin.status?.batteryPct != null
                      ? `${selectedBin.status.batteryPct}%`
                      : "N/A (No telemetry)"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-zinc-500 dark:text-zinc-400">Bin Depth:</span>
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {selectedBin.binDepthCm} cm
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-zinc-500 dark:text-zinc-400">Last Telemetry Ping:</span>
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {formatRelativeTime(selectedBin.status?.recordedAt)}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={onCloseView}
                className="rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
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
                Select a new organization or B2B owner account to assign control of{" "}
                <strong className="text-zinc-900 dark:text-zinc-100">{selectedBin.name}</strong>.
              </p>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Target Owner
                </label>
                <select
                  value={targetOwnerId}
                  onChange={(e) => setTargetOwnerId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-semibold text-zinc-900 outline-none focus:border-amber-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  <option value="" disabled>
                    Select Owner
                  </option>
                  {owners.map((owner) => (
                    <option key={owner.id} value={owner.id}>
                      {owner.name} ({owner.email})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-100 dark:border-zinc-800/80">
                <button
                  type="button"
                  onClick={onCloseAssign}
                  className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-md hover:bg-amber-700 disabled:opacity-50"
                >
                  {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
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
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={onStatusSubmit} className="mt-4 space-y-4">
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Change operational status state for{" "}
                <strong className="text-zinc-900 dark:text-zinc-100">{selectedBin.name}</strong>.
              </p>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Status Mode
                </label>
                <select
                  value={targetStatus}
                  onChange={(e) => setTargetStatus(e.target.value as BinStatusEnum)}
                  className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-semibold text-zinc-900 outline-none focus:border-blue-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  <option value={BinStatusEnum.AVAILABLE}>Available (Online Normal)</option>
                  <option value={BinStatusEnum.WARNING}>Warning (Attention)</option>
                  <option value={BinStatusEnum.FULL}>Critical (Full Bin)</option>
                  <option value={BinStatusEnum.MAINTENANCE}>Maintenance Mode</option>
                  <option value={BinStatusEnum.OFFLINE}>Offline</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-100 dark:border-zinc-800/80">
                <button
                  type="button"
                  onClick={onCloseStatus}
                  className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-md hover:bg-blue-700 disabled:opacity-50"
                >
                  {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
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
              <strong className="text-zinc-900 dark:text-zinc-100">{selectedBin.name}</strong> (EUI:{" "}
              <span className="font-mono">{selectedBin.deviceEui}</span>)?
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
              <strong className="text-zinc-900 dark:text-zinc-100">{selectedCount}</strong> selected smart
              bin records from system database?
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
