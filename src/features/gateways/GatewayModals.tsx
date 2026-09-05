"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  X,
  Radio,
  Trash2,
  AlertTriangle,
  Boxes,
  Search,
  Check,
} from "lucide-react";
import {
  GatewayRecord,
  CreateGatewayPayload,
  UpdateGatewayPayload,
} from "@/services/gateway.service";
import { SmartBinRecord } from "@/services/bin.service";

/* -------------------------------------------------------------------------- */
/*                        1. REGISTER / EDIT SIDE SHEET                      */
/* -------------------------------------------------------------------------- */

interface GatewayFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (
    payload: CreateGatewayPayload | UpdateGatewayPayload,
  ) => Promise<void>;
  initialData?: GatewayRecord | null;
  defaultDistrict?: string;
  submitting: boolean;
  error?: string | null;
}

export function GatewayFormModal(props: GatewayFormModalProps) {
  if (!props.isOpen) return null;
  return (
    <GatewayFormModalContent
      key={props.initialData?.id || "create-gateway"}
      {...props}
    />
  );
}

function GatewayFormModalContent({
  onClose,
  onSubmit,
  initialData,
  defaultDistrict,
  submitting,
  error,
}: GatewayFormModalProps) {
  const [name, setName] = useState(initialData?.name || "");
  const [eui, setEui] = useState(initialData?.eui || "");
  const [locationName, setLocationName] = useState(
    initialData?.locationName || "",
  );
  const [district, setDistrict] = useState(
    initialData?.district || defaultDistrict || "",
  );
  const [latitude, setLatitude] = useState<string>(
    initialData?.latitude !== null && initialData?.latitude !== undefined
      ? String(initialData.latitude)
      : "",
  );
  const [longitude, setLongitude] = useState<string>(
    initialData?.longitude !== null && initialData?.longitude !== undefined
      ? String(initialData.longitude)
      : "",
  );
  const [description, setDescription] = useState(
    initialData?.description || "",
  );
  const [isClosing, setIsClosing] = useState(false);

  const isEdit = Boolean(initialData);

  const handleClose = useCallback(() => {
    setIsClosing(true);
    setTimeout(() => {
      setIsClosing(false);
      onClose();
    }, 220);
  }, [onClose]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !eui.trim()) return;

    const payload: CreateGatewayPayload | UpdateGatewayPayload = isEdit
      ? {
          name: name.trim(),
          eui: eui.trim(),
          locationName: locationName.trim() ? locationName.trim() : null,
          district: district.trim() ? district.trim() : null,
          latitude: latitude.trim() ? parseFloat(latitude.trim()) : null,
          longitude: longitude.trim() ? parseFloat(longitude.trim()) : null,
          description: description.trim() ? description.trim() : null,
        }
      : {
          name: name.trim(),
          eui: eui.trim(),
          locationName: locationName.trim() || undefined,
          district: district.trim() || undefined,
          latitude: latitude.trim() ? parseFloat(latitude.trim()) : undefined,
          longitude: longitude.trim()
            ? parseFloat(longitude.trim())
            : undefined,
          description: description.trim() || undefined,
        };

    await onSubmit(payload);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden flex items-center justify-end p-3 sm:p-5 md:p-6 pointer-events-none">
      {/* Backdrop overlay (clean, sharp, NO blur so fleet page remains clear) */}
      <div
        onClick={handleClose}
        className={`pointer-events-auto fixed inset-0 bg-black/25 transition-opacity duration-200 ease-out ${
          isClosing ? "opacity-0" : "opacity-100"
        }`}
        aria-hidden="true"
      />

      {/* Floating Card Container (Matching Gateway Details Drawer UI) */}
      <aside
        className={`pointer-events-auto relative z-10 flex w-full max-w-md md:max-w-lg flex-col h-auto max-h-[82vh] rounded-3xl border border-zinc-200/90 dark:border-zinc-800/90 bg-white dark:bg-zinc-950 shadow-2xl shadow-zinc-950/30 dark:shadow-black/80 overflow-hidden transition-all duration-250 ease-out ${
          isClosing
            ? "translate-x-[115%] opacity-0"
            : "translate-x-0 opacity-100"
        }`}
        style={{
          animation: isClosing
            ? undefined
            : "sideSheetSlideIn 0.28s cubic-bezier(0.16, 1, 0.3, 1) forwards",
        }}
      >
        {/* Style tag for slide-in animation */}
        <style jsx global>{`
          @keyframes sideSheetSlideIn {
            from {
              transform: translateX(110%);
              opacity: 0;
            }
            to {
              transform: translateX(0);
              opacity: 1;
            }
          }
        `}</style>

        {/* Ambient Top Glow Line */}
        <div className="h-1.5 w-full bg-gradient-to-r from-blue-600 via-indigo-500 to-cyan-500 shrink-0" />

        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-100 px-4.5 py-3.5 dark:border-zinc-800/80 bg-white/80 dark:bg-zinc-950/80 backdrop-blur-md shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-blue-200/80 bg-blue-500/10 text-blue-600 dark:border-blue-800/50 dark:bg-blue-500/15 dark:text-blue-400 shadow-xs">
              <Radio className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded-full border border-blue-200/60 dark:border-blue-800/50">
                  {isEdit ? "Asset Configuration" : "Gateway Provisioning"}
                </span>
              </div>
              <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100 truncate mt-0.5">
                {isEdit ? "Edit Gateway" : "Register Gateway"}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 ml-2">
            <button
              type="button"
              onClick={handleClose}
              className="flex items-center gap-1 rounded-xl p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 transition-all cursor-pointer"
              title="Close panel (Esc)"
            >
              <span className="hidden sm:inline-block text-[10px] font-mono text-zinc-400 border border-zinc-200 dark:border-zinc-800 rounded px-1.5 py-0.5 bg-zinc-50 dark:bg-zinc-900">
                ESC
              </span>
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 space-y-4 overflow-y-auto p-4.5 text-xs min-h-0">
            {/* Error banner */}
            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-400 flex items-center gap-2.5">
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-500" />
                <span>{error}</span>
              </div>
            )}

            {/* Hardware Identity Group */}
            <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-4 space-y-3 dark:border-zinc-800/80 dark:bg-zinc-900/40">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                <Radio className="h-3.5 w-3.5 text-blue-500" />
                Hardware Identity
              </h3>

              <div>
                <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Gateway Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Central Station Hub #01"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-blue-500 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700/80 dark:bg-zinc-800/90 dark:text-zinc-100 dark:placeholder:text-zinc-500 shadow-2xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Gateway EUI / Identifier{" "}
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. AA555A0000000001 or MAC address"
                  value={eui}
                  onChange={(e) => setEui(e.target.value)}
                  className="h-9 w-full font-mono rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-blue-500 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700/80 dark:bg-zinc-800/90 dark:text-zinc-100 dark:placeholder:text-zinc-500 shadow-2xs tracking-wider"
                />
                <p className="text-[10px] text-zinc-400 dark:text-zinc-500 mt-1">
                  Unique 64-bit IEEE Extended Unique Identifier or hardware MAC
                  address.
                </p>
              </div>
            </div>

            {/* Deployment Location Group */}
            <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-4 space-y-3 dark:border-zinc-800/80 dark:bg-zinc-900/40">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                <Search className="h-3.5 w-3.5 text-blue-500" />
                Deployment Location
              </h3>

              <div>
                <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Location Name / Zone
                </label>
                <input
                  type="text"
                  placeholder="e.g. Daun Penh Riverside, Phnom Penh, KH"
                  value={locationName}
                  onChange={(e) => setLocationName(e.target.value)}
                  className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-blue-500 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700/80 dark:bg-zinc-800/90 dark:text-zinc-100 dark:placeholder:text-zinc-500 shadow-2xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  District / Municipality
                </label>
                <input
                  type="text"
                  placeholder="e.g. Daun Penh, Chamkar Mon, Toul Kork"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-blue-500 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700/80 dark:bg-zinc-800/90 dark:text-zinc-100 dark:placeholder:text-zinc-500 shadow-2xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                    Latitude (GPS)
                  </label>
                  <input
                    type="number"
                    step="any"
                    placeholder="e.g. 11.5564"
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs font-mono text-zinc-900 placeholder:text-zinc-400 focus:border-blue-500 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700/80 dark:bg-zinc-800/90 dark:text-zinc-100 dark:placeholder:text-zinc-500 shadow-2xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                    Longitude (GPS)
                  </label>
                  <input
                    type="number"
                    step="any"
                    placeholder="e.g. 104.9282"
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs font-mono text-zinc-900 placeholder:text-zinc-400 focus:border-blue-500 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700/80 dark:bg-zinc-800/90 dark:text-zinc-100 dark:placeholder:text-zinc-500 shadow-2xs"
                  />
                </div>
              </div>
            </div>

            {/* Description & Notes Group */}
            <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-4 space-y-2 dark:border-zinc-800/80 dark:bg-zinc-900/40">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Description & Notes
              </h3>
              <textarea
                rows={3}
                placeholder="Installation specs, cellular APN, antenna gain, rooftop notes..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-blue-500 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700/80 dark:bg-zinc-800/90 dark:text-zinc-100 dark:placeholder:text-zinc-500 shadow-2xs resize-none"
              />
            </div>
          </div>

          {/* Sticky Footer Actions */}
          <div className="border-t border-zinc-200/80 p-3.5 dark:border-zinc-800/80 bg-zinc-50/80 dark:bg-zinc-900/60 backdrop-blur-md shrink-0">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleClose}
                className="flex items-center justify-center rounded-xl border border-zinc-200 bg-white py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 hover:border-zinc-300 dark:border-zinc-700/80 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700 transition-all shadow-2xs cursor-pointer active:scale-[0.98]"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={submitting || !name.trim() || !eui.trim()}
                className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-500 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500 transition-all cursor-pointer active:scale-[0.98]"
              >
                {submitting && (
                  <div className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
                )}
                <span>{isEdit ? "Save Changes" : "Register Gateway"}</span>
              </button>
            </div>
          </div>
        </form>
      </aside>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                        2. ASSIGN BINS MODAL                               */
/* -------------------------------------------------------------------------- */

interface AssignBinsModalProps {
  isOpen: boolean;
  gateway: GatewayRecord | null;
  allBins: SmartBinRecord[];
  onClose: () => void;
  onAssign: (gatewayId: string, binIds: string[]) => Promise<void>;
  submitting: boolean;
  error?: string | null;
}

export function AssignBinsModal(props: AssignBinsModalProps) {
  if (!props.isOpen || !props.gateway) return null;
  return (
    <AssignBinsModalContent
      key={props.gateway.id}
      {...props}
      gateway={props.gateway}
    />
  );
}

function AssignBinsModalContent({
  gateway,
  allBins,
  onClose,
  onAssign,
  submitting,
  error,
}: AssignBinsModalProps & { gateway: GatewayRecord }) {
  const [selectedBinIds, setSelectedBinIds] = useState<string[]>(
    () => gateway.bins?.map((b) => b.id) || [],
  );
  const [search, setSearch] = useState("");

  const filteredBins = allBins.filter(
    (bin) =>
      bin.name.toLowerCase().includes(search.toLowerCase()) ||
      bin.deviceEui.toLowerCase().includes(search.toLowerCase()) ||
      (bin.locationName &&
        bin.locationName.toLowerCase().includes(search.toLowerCase())),
  );

  const toggleBin = (binId: string) => {
    setSelectedBinIds((prev) =>
      prev.includes(binId)
        ? prev.filter((id) => id !== binId)
        : [...prev, binId],
    );
  };

  const handleSelectAll = () => {
    setSelectedBinIds(filteredBins.map((b) => b.id));
  };

  const handleDeselectAll = () => {
    setSelectedBinIds([]);
  };

  const handleSubmit = async () => {
    await onAssign(gateway.id, selectedBinIds);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/35 animate-in fade-in duration-200">
      <div className="w-full max-w-lg rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-950 flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-100 pb-4 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-500/10 text-purple-600 dark:bg-purple-500/15 dark:text-purple-400">
              <Boxes className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                Assign SmartBins
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Link bins to{" "}
                <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                  {gateway.name}
                </span>{" "}
                ({gateway.eui})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Error notification */}
        {error && (
          <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-400 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Search & Bulk Select Controls */}
        <div className="mt-4 space-y-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              placeholder="Filter bins by name or EUI..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-8.5 w-full rounded-lg border border-zinc-200 bg-zinc-50/50 pl-8.5 pr-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-blue-500 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500"
            />
          </div>

          <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400 px-1">
            <span>
              {selectedBinIds.length} of {allBins.length} bins selected
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSelectAll}
                className="text-[11px] font-semibold text-blue-600 hover:underline dark:text-blue-400"
              >
                Select Filtered
              </button>
              <span>•</span>
              <button
                type="button"
                onClick={handleDeselectAll}
                className="text-[11px] font-semibold text-zinc-500 hover:underline dark:text-zinc-400"
              >
                Clear All
              </button>
            </div>
          </div>
        </div>

        {/* Bins List */}
        <div className="mt-3 flex-1 overflow-y-auto space-y-1.5 pr-1 max-h-72 border border-zinc-100 rounded-xl p-2 bg-zinc-50/40 dark:border-zinc-800 dark:bg-zinc-900/30">
          {filteredBins.length === 0 ? (
            <div className="p-8 text-center text-xs text-zinc-400">
              No smart bins matching search criteria.
            </div>
          ) : (
            filteredBins.map((bin) => {
              const isSelected = selectedBinIds.includes(bin.id);

              return (
                <div
                  key={bin.id}
                  onClick={() => toggleBin(bin.id)}
                  className={`flex items-center justify-between p-2.5 rounded-lg border text-xs cursor-pointer transition-all ${
                    isSelected
                      ? "border-blue-500/80 bg-blue-50/70 dark:border-blue-500/60 dark:bg-blue-950/40"
                      : "border-zinc-200 bg-white hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800/60"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`flex h-4 w-4 items-center justify-center rounded border transition-colors ${
                        isSelected
                          ? "border-blue-600 bg-blue-600 text-white"
                          : "border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800"
                      }`}
                    >
                      {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                    </div>
                    <div>
                      <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                        {bin.name}
                      </span>
                      <span className="font-mono text-[10px] text-zinc-400 block">
                        {bin.deviceEui}{" "}
                        {bin.locationName ? `• ${bin.locationName}` : ""}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2.5 pt-4 mt-3 border-t border-zinc-100 dark:border-zinc-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-500 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            {submitting && (
              <div className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
            )}
            <span>Save Bin Assignments ({selectedBinIds.length})</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                        3. DELETE MODAL                                    */
/* -------------------------------------------------------------------------- */

interface DeleteGatewayModalProps {
  isOpen: boolean;
  gateway: GatewayRecord | null;
  onClose: () => void;
  onConfirm: (gatewayId: string) => Promise<void>;
  submitting: boolean;
}

export function DeleteGatewayModal({
  isOpen,
  gateway,
  onClose,
  onConfirm,
  submitting,
}: DeleteGatewayModalProps) {
  if (!isOpen || !gateway) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/35 animate-in fade-in duration-200">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-950">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
          <Trash2 className="h-6 w-6" />
        </div>

        <h3 className="mt-4 text-base font-bold text-zinc-900 dark:text-zinc-100">
          Delete Gateway Unit?
        </h3>
        <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
          Are you sure you want to delete{" "}
          <span className="font-semibold text-zinc-900 dark:text-zinc-100">
            {gateway.name}
          </span>{" "}
          (<span className="font-mono">{gateway.eui}</span>)?
        </p>

        <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            This will soft-delete the gateway and automatically unassign all
            currently linked SmartBins.
          </span>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onConfirm(gateway.id)}
            disabled={submitting}
            className="flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-rose-500 disabled:opacity-50 dark:bg-rose-600 dark:hover:bg-rose-500"
          >
            {submitting && (
              <div className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
            )}
            <span>Delete Gateway</span>
          </button>
        </div>
      </div>
    </div>
  );
}
