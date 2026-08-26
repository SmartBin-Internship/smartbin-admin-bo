"use client";

import React, { useState, useEffect, useMemo } from "react";
import { X, AlertTriangle, CheckCircle2, Trash2 } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertItem,
  AlertSeverity,
  CreateAlertPayload,
} from "@/services/alert.service";
import { SmartBinRecord, fetchBinsApi } from "@/services/bin.service";

// ---------------------------------------------------------
// 1. CREATE INCIDENT / REPORT SMARTBIN ALERT MODAL
// ---------------------------------------------------------

interface CreateIncidentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (payload: CreateAlertPayload) => void;
  submitting?: boolean;
  error?: string | null;
}

const SMARTBIN_INCIDENT_TYPES = [
  {
    id: "DAMAGE_REPORTED",
    label: "Physical Damage / Vandalism",
    defaultSeverity: "CRITICAL" as AlertSeverity,
    description:
      "Bin body broken, lid destroyed, or physical vandalism detected.",
  },
  {
    id: "SENSOR_FAULT",
    label: "Ultrasonic Sensor Fault / Tilt",
    defaultSeverity: "CRITICAL" as AlertSeverity,
    description:
      "Sensor unresponsive, bad readings, or abnormal tilt detected.",
  },
  {
    id: "BIN_FULL",
    label: "Bin Overflow / Spill Warning",
    defaultSeverity: "CRITICAL" as AlertSeverity,
    description: "Trash overflowing or fill level capacity exceeded.",
  },
  {
    id: "BATTERY_LOW",
    label: "Battery Depletion Warning",
    defaultSeverity: "WARNING" as AlertSeverity,
    description: "Internal LiPo battery power dropped below safe threshold.",
  },
  {
    id: "LID_JAMMED",
    label: "Lid Jammed / Tamper Triggered",
    defaultSeverity: "WARNING" as AlertSeverity,
    description: "Opening mechanism blocked or anti-tamper switch active.",
  },
  {
    id: "MANUAL_MAINTENANCE",
    label: "General Maintenance Inspection",
    defaultSeverity: "INFO" as AlertSeverity,
    description: "Scheduled servicing, cleaning, or routine hardware checkup.",
  },
];

export function CreateIncidentModal({
  isOpen,
  onClose,
  onCreate,
  submitting = false,
  error = null,
}: CreateIncidentModalProps) {
  const [severity, setSeverity] = useState<AlertSeverity>("CRITICAL");
  const [incidentType, setIncidentType] = useState<string>("DAMAGE_REPORTED");

  // Device lists & selection
  const [bins, setBins] = useState<SmartBinRecord[]>([]);
  const [selectedBinId, setSelectedBinId] = useState<string>("");
  const [message, setMessage] = useState("");

  const handleClose = () => {
    setSelectedBinId("");
    setIncidentType("DAMAGE_REPORTED");
    setSeverity("CRITICAL");
    setMessage("");
    onClose();
  };

  // Load bins when modal opens
  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    fetchBinsApi()
      .then((binData) => {
        if (!isMounted) return;
        const list = Array.isArray(binData) ? binData : [];
        setBins(list);
        if (list.length > 0) {
          setSelectedBinId((prev) => prev || list[0].id);
        }
      })
      .catch((err) => {
        console.error("Failed to load bins for alert modal", err);
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen]);

  const handleTypeChange = (typeId: string) => {
    setIncidentType(typeId);
    const found = SMARTBIN_INCIDENT_TYPES.find((t) => t.id === typeId);
    if (found) {
      setSeverity(found.defaultSeverity);
    }
  };

  const selectedBin = useMemo(
    () => bins.find((b) => b.id === selectedBinId),
    [bins, selectedBinId],
  );

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;

    const selectedTypeObj = SMARTBIN_INCIDENT_TYPES.find(
      (t) => t.id === incidentType,
    );

    onCreate({
      binId: selectedBinId || undefined,
      type: incidentType,
      message: message.trim(),
      severity,
      sourceType: "SMARTBIN",
      source: selectedBin ? selectedBin.name : "SmartBin Device",
      subSource: selectedBin ? selectedBin.deviceEui : undefined,
      title: selectedTypeObj ? selectedTypeObj.label : "SmartBin Incident",
      description: message.trim(),
      locationName: selectedBin?.locationName || undefined,
      latitude: selectedBin?.latitude ?? undefined,
      longitude: selectedBin?.longitude ?? undefined,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-zinc-950/50 backdrop-blur-xs transition-opacity"
        onClick={handleClose}
      />

      <div className="relative w-full max-w-lg bg-white dark:bg-zinc-950 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden z-10 flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between p-6 pb-4 border-b border-zinc-100 dark:border-zinc-800">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-zinc-900 dark:text-white">
                Report SmartBin Incident
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Log a manual maintenance ticket or hardware fault for a SmartBin
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="p-6 space-y-4 overflow-y-auto flex-1"
        >
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          {/* 1. SELECT TARGET SMARTBIN */}
          <div className="space-y-3 p-3.5 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/40">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Trash2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <label className="text-xs font-bold text-zinc-900 dark:text-white">
                  Target SmartBin *
                </label>
              </div>
            </div>

            {bins.length > 0 ? (
              <Select
                value={selectedBinId}
                onValueChange={(val) => setSelectedBinId(val)}
              >
                <SelectTrigger className="w-full h-10 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-semibold text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500">
                  <SelectValue placeholder="-- Select a SmartBin Device --" />
                </SelectTrigger>
                <SelectContent className="max-h-60">
                  {bins.map((bin) => (
                    <SelectItem key={bin.id} value={bin.id}>
                      <div className="flex items-center justify-between w-full gap-3">
                        <span className="font-semibold text-zinc-900 dark:text-white">
                          {bin.name}
                        </span>
                        <span className="font-mono text-[10px] bg-zinc-200 dark:bg-zinc-800 px-1.5 py-0.5 rounded text-zinc-700 dark:text-zinc-300">
                          {bin.deviceEui}
                        </span>
                        {bin.locationName && (
                          <span className="text-[11px] text-zinc-400 max-w-[130px] truncate">
                            📍 {bin.locationName}
                          </span>
                        )}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <div className="text-xs text-amber-600 dark:text-amber-400">
                No registered bins found.
              </div>
            )}

            {/* Auto-filled Bin Preview */}
            {selectedBin && (
              <div className="grid grid-cols-2 gap-2 pt-1 text-[11px] animate-in fade-in duration-200">
                <div className="p-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                  <span className="text-zinc-400 block text-[10px] uppercase font-bold">
                    Sensor Device EUI
                  </span>
                  <span className="font-mono font-semibold text-zinc-800 dark:text-zinc-200 truncate block">
                    {selectedBin.deviceEui}
                  </span>
                </div>
                <div className="p-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                  <span className="text-zinc-400 block text-[10px] uppercase font-bold">
                    Assigned Location
                  </span>
                  <span className="font-semibold text-zinc-800 dark:text-zinc-200 truncate block">
                    {selectedBin.locationName || "No location assigned"}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* 2. INCIDENT TYPE & SEVERITY */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider mb-1.5">
                Incident Fault Type *
              </label>
              <Select
                value={incidentType}
                onValueChange={(val) => handleTypeChange(val)}
              >
                <SelectTrigger className="w-full h-10 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-xs font-semibold text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SMARTBIN_INCIDENT_TYPES.map((type) => (
                    <SelectItem key={type.id} value={type.id}>
                      <span className="font-semibold text-zinc-900 dark:text-white">
                        {type.label}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider mb-1.5">
                Severity Level *
              </label>
              <Select
                value={severity}
                onValueChange={(val) => setSeverity(val as AlertSeverity)}
              >
                <SelectTrigger className="w-full h-10 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-xs font-semibold text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CRITICAL">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-rose-500 shadow-xs" />
                      <span className="font-semibold text-rose-600 dark:text-rose-400">
                        CRITICAL
                      </span>
                      <span className="text-[11px] text-zinc-400 font-normal">
                        (High Priority)
                      </span>
                    </div>
                  </SelectItem>
                  <SelectItem value="WARNING">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-amber-500 shadow-xs" />
                      <span className="font-semibold text-amber-600 dark:text-amber-400">
                        WARNING
                      </span>
                      <span className="text-[11px] text-zinc-400 font-normal">
                        (Moderate)
                      </span>
                    </div>
                  </SelectItem>
                  <SelectItem value="INFO">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-blue-500 shadow-xs" />
                      <span className="font-semibold text-blue-600 dark:text-blue-400">
                        INFO
                      </span>
                      <span className="text-[11px] text-zinc-400 font-normal">
                        (Notice)
                      </span>
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* 3. MESSAGE / OBSERVATION DETAILS */}
          <div>
            <label className="block text-[11px] font-bold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider mb-1.5">
              Incident Message & Diagnostic Notes *
            </label>
            <textarea
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="e.g. Broken pedal latch observed by cleaning crew. Ultrasonic sensor housing displaced..."
              rows={4}
              className="w-full p-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-xs text-zinc-900 dark:text-white placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Buttons */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={
                submitting ||
                !message.trim() ||
                (!selectedBinId && bins.length > 0)
              }
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all disabled:opacity-50 cursor-pointer shadow-xs"
            >
              {submitting ? "Submitting..." : "Submit SmartBin Incident"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ---------------------------------------------------------
// 3. RESOLVE ALERT MODAL
// ---------------------------------------------------------

interface ResolveAlertModalProps {
  isOpen: boolean;
  alert: AlertItem | null;
  onClose: () => void;
  onResolve: (alertId: string, notes: string) => void;
  submitting?: boolean;
}

export function ResolveAlertModal({
  isOpen,
  alert,
  onClose,
  onResolve,
  submitting = false,
}: ResolveAlertModalProps) {
  const [notes, setNotes] = useState("");

  if (!isOpen || !alert) return null;

  const handleClose = () => {
    setNotes("");
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onResolve(
      alert.id,
      notes.trim() || "Resolved and verified by system operations",
    );
    setNotes("");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-zinc-950/50 backdrop-blur-xs transition-opacity"
        onClick={handleClose}
      />

      <div className="relative w-full max-w-md bg-white dark:bg-zinc-950 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden z-10 animate-in fade-in zoom-in-95 duration-150 p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-bold text-zinc-900 dark:text-white">
              Mark Alert as Resolved
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate max-w-[260px]">
              {alert.title}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider mb-1.5">
              Resolution Notes (Optional)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Gateway antenna replaced, MQTT connection restored, telemetry nominal..."
              rows={3}
              className="w-full p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-xs text-zinc-900 dark:text-white placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all disabled:opacity-50 cursor-pointer shadow-xs"
            >
              {submitting ? "Resolving..." : "Confirm Resolved"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ---------------------------------------------------------
// 4. DISMISS / DELETE ALERT MODAL
// ---------------------------------------------------------

interface DeleteAlertModalProps {
  isOpen: boolean;
  alert: AlertItem | null;
  onClose: () => void;
  onConfirm: (alertId: string) => void;
  submitting?: boolean;
}

export function DeleteAlertModal({
  isOpen,
  alert,
  onClose,
  onConfirm,
  submitting = false,
}: DeleteAlertModalProps) {
  if (!isOpen || !alert) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-zinc-950/50 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      <div className="relative w-full max-w-md bg-white dark:bg-zinc-950 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden z-10 animate-in fade-in zoom-in-95 duration-150 p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-bold text-zinc-900 dark:text-white">
              Dismiss / Delete Alert
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Are you sure you want to dismiss this incident?
            </p>
          </div>
        </div>

        <p className="text-xs text-zinc-600 dark:text-zinc-300 bg-zinc-50 dark:bg-zinc-900 p-3 rounded-xl border border-zinc-100 dark:border-zinc-800">
          <span className="font-bold text-zinc-900 dark:text-white">
            {alert.title}
          </span>{" "}
          ({alert.source})
        </p>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => onConfirm(alert.id)}
            className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition-all disabled:opacity-50 cursor-pointer shadow-xs"
          >
            {submitting ? "Dismissing..." : "Dismiss Alert"}
          </button>
        </div>
      </div>
    </div>
  );
}
