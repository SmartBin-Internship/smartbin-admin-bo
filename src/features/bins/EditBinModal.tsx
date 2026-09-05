"use client";

import React, { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import {
  X,
  Loader2,
  AlertCircle,
  MapPin,
  SlidersHorizontal,
  Compass,
  ChevronDown,
  ChevronUp,
  Edit3,
  Sparkles,
  Layers,
  Cpu,
} from "lucide-react";
import { SmartBinRecord, UpdateBinPayload } from "@/services/bin.service";
import type { PinnedLocationDetails } from "@/components/map/LocationPickerMap";

const LocationPickerMap = dynamic(
  () => import("@/components/map/LocationPickerMap"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[200px] w-full items-center justify-center rounded-lg border border-zinc-200 bg-zinc-100 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900">
        <Loader2 className="h-4 w-4 animate-spin text-blue-500 mr-2" />
        Loading interactive map...
      </div>
    ),
  },
);

interface EditBinModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedBin: SmartBinRecord | null;
  editFormData: UpdateBinPayload;
  setEditFormData: React.Dispatch<React.SetStateAction<UpdateBinPayload>>;
  onSubmit: (e: React.FormEvent) => void;
  submitting: boolean;
  formError: string | null;
}

export default function EditBinModal(props: EditBinModalProps) {
  if (!props.isOpen || !props.selectedBin) return null;
  return <EditBinModalContent {...props} />;
}

function EditBinModalContent({
  isOpen,
  onClose,
  selectedBin,
  editFormData,
  setEditFormData,
  onSubmit,
  submitting,
  formError,
}: EditBinModalProps) {
  // Structured Location Placement states
  const [zone, setZone] = useState("");
  const [building, setBuilding] = useState("");
  const [floor, setFloor] = useState("");
  const [landmark, setLandmark] = useState("");
  const [isManualLocation, setIsManualLocation] = useState(false);
  const [showLiveMap, setShowLiveMap] = useState(true);
  const [pinnedDetails, setPinnedDetails] =
    useState<PinnedLocationDetails | null>(null);

  // Track open state & bin selection to reset/initialize structured location on open
  const [prevModalKey, setPrevModalKey] = useState<string | null>(null);
  const currentModalKey = isOpen && selectedBin ? selectedBin.id : null;

  if (currentModalKey !== prevModalKey) {
    setPrevModalKey(currentModalKey);
    if (currentModalKey && selectedBin) {
      setPinnedDetails(null);
      setShowLiveMap(true);

      const rawLoc = selectedBin.locationName || "";

      // Check if rawLoc is formatted with " • " separator
      if (rawLoc.includes("•")) {
        const parts = rawLoc.split("•").map((p) => p.trim());
        const parsedZone = parts[0] || "";
        let parsedBuilding = "";
        let parsedFloor = "";
        let parsedLandmark = "";

        if (parts.length > 1) {
          const middle = parts[1];
          if (middle.includes("-")) {
            const mParts = middle.split("-").map((p) => p.trim());
            parsedBuilding = mParts[0] || "";
            parsedFloor = mParts[1] || "";
          } else {
            parsedBuilding = middle;
          }
        }

        if (parts.length > 2) {
          parsedLandmark = parts[2]
            .replace(/^\(/, "")
            .replace(/\)$/, "")
            .trim();
        }

        setZone(parsedZone);
        setBuilding(parsedBuilding);
        setFloor(parsedFloor);
        setLandmark(parsedLandmark);
        setIsManualLocation(false);
      } else if (rawLoc) {
        // Simple unstructured string: put in building as default or start in manual mode
        setZone("");
        setBuilding(rawLoc);
        setFloor("");
        setLandmark("");
        setIsManualLocation(false);
      } else {
        setZone("");
        setBuilding("");
        setFloor("");
        setLandmark("");
        setIsManualLocation(false);
      }
    }
  }

  // Synchronize structured location with editFormData.locationName
  useEffect(() => {
    if (isManualLocation) return;
    const parts: string[] = [];
    if (zone.trim()) parts.push(zone.trim());

    const bldParts: string[] = [];
    if (building.trim()) bldParts.push(building.trim());
    if (floor.trim()) bldParts.push(floor.trim());
    if (bldParts.length > 0) parts.push(bldParts.join(" - "));

    if (landmark.trim()) parts.push(`(${landmark.trim()})`);

    const composed = parts.join(" • ");
    setEditFormData((prev) => ({
      ...prev,
      locationName: composed,
    }));
  }, [zone, building, floor, landmark, isManualLocation, setEditFormData]);

  // Apply reverse-geocoded location data to inputs
  const handleApplyPinnedAddress = (details: PinnedLocationDetails) => {
    if (details.district) {
      setZone(details.district);
    } else if (details.city) {
      setZone(details.city);
    }
    if (details.landmarkName) {
      setLandmark(details.landmarkName);
    } else if (details.street) {
      setLandmark(details.street);
    }
  };

  const warnVal = Number(editFormData.warningThreshold ?? 80);
  const critVal = Number(editFormData.criticalThreshold ?? 90);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 p-3 sm:p-4 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="relative flex max-h-[90vh] w-full max-w-xl md:max-w-2xl flex-col rounded-2xl border border-zinc-200/90 bg-white shadow-2xl transition-all dark:border-zinc-800 dark:bg-zinc-950 overflow-hidden">
        {/* Modal Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-zinc-100 px-4 py-3 dark:border-zinc-800/80">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500/20 to-indigo-500/20 text-blue-600 dark:text-blue-400 ring-1 ring-blue-500/30">
              <Layers className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                Edit Bin Configuration
              </h3>
              <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-zinc-500 dark:text-zinc-400 font-mono">
                <span>
                  EUI:{" "}
                  <strong className="text-zinc-700 dark:text-zinc-300">
                    {selectedBin?.deviceEui}
                  </strong>
                </span>
                <span>•</span>
                <span>
                  Name:{" "}
                  <strong className="text-zinc-700 dark:text-zinc-300">
                    {selectedBin?.name}
                  </strong>
                </span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-1 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form
          onSubmit={onSubmit}
          className="flex flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {/* Error Banner */}
            {formError && (
              <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50/90 p-2.5 text-xs text-rose-800 shadow-2xs dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 animate-in fade-in duration-150">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
                <div className="flex-1">
                  <span className="font-semibold">Notice: </span>
                  <span>{formError}</span>
                </div>
              </div>
            )}

            {/* SECTION 1: HARDWARE & BASIC DETAILS */}
            <div className="rounded-xl border border-zinc-100 bg-zinc-50/60 p-3 dark:border-zinc-800/60 dark:bg-zinc-900/40 space-y-2">
              <div className="flex items-center gap-1.5 border-b border-zinc-200/50 pb-2 dark:border-zinc-800/60">
                <Cpu className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                  Basic Telemetry Info
                </h4>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
                    Bin Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editFormData.name || ""}
                    onChange={(e) =>
                      setEditFormData((prev) => ({
                        ...prev,
                        name: e.target.value,
                      }))
                    }
                    className="mt-0.5 w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-900 outline-none focus:border-blue-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
                    Device EUI (16 HEX)
                  </label>
                  <input
                    type="text"
                    disabled
                    value={selectedBin?.deviceEui || ""}
                    className="mt-0.5 w-full rounded-lg border border-zinc-200 bg-zinc-100 px-2.5 py-1.5 text-xs font-mono font-semibold text-zinc-500 dark:border-zinc-800 dark:bg-zinc-800 dark:text-zinc-400 cursor-not-allowed"
                  />
                </div>
              </div>
            </div>

            {/* SECTION 2: LOCATION & PHYSICAL PLACEMENT (With Live Interactive Map & Reverse Geocoding) */}
            <div className="rounded-xl border border-zinc-100 bg-zinc-50/60 p-3 dark:border-zinc-800/60 dark:bg-zinc-900/40 space-y-2.5">
              <div className="flex items-center justify-between border-b border-zinc-200/50 pb-2 dark:border-zinc-800/60">
                <div className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                    Location & Physical Placement
                  </h4>
                </div>

                <div className="flex items-center gap-1.5">
                  {/* Status Badge of coordinates */}
                  {editFormData.latitude && editFormData.longitude ? (
                    <span className="flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      Pinned ({Number(editFormData.latitude).toFixed(4)},{" "}
                      {Number(editFormData.longitude).toFixed(4)})
                    </span>
                  ) : (
                    <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                      No coordinates
                    </span>
                  )}

                  {/* Toggle Map Button */}
                  <button
                    type="button"
                    onClick={() => setShowLiveMap((prev) => !prev)}
                    className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 transition-colors"
                  >
                    <Compass className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                    <span>{showLiveMap ? "Hide Map" : "Live Map"}</span>
                    {showLiveMap ? (
                      <ChevronUp className="h-2.5 w-2.5 text-zinc-400" />
                    ) : (
                      <ChevronDown className="h-2.5 w-2.5 text-zinc-400" />
                    )}
                  </button>
                </div>
              </div>

              {/* Structured Tier Inputs (Campus, Building, Floor, Landmark) */}
              {!isManualLocation ? (
                <div className="space-y-2">
                  {/* Pinned Address Banner if pin placed */}
                  {pinnedDetails?.fullAddress && (
                    <div className="flex items-center justify-between gap-1.5 rounded-lg bg-emerald-50/80 p-2 border border-emerald-200/80 text-xs dark:bg-emerald-950/40 dark:border-emerald-900/60 animate-in fade-in duration-150">
                      <div className="flex items-start gap-1.5 min-w-0 mr-1.5">
                        <MapPin className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <span className="text-[9px] uppercase font-bold tracking-wider text-emerald-700 dark:text-emerald-300 block">
                            Address from Map Pin:
                          </span>
                          <p className="text-xs font-semibold text-emerald-950 dark:text-emerald-100 truncate">
                            {pinnedDetails.fullAddress}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleApplyPinnedAddress(pinnedDetails)}
                        className="shrink-0 inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white shadow-2xs hover:bg-emerald-700 transition-colors"
                        title="Copy pinned district and landmark into input fields"
                      >
                        <Sparkles className="h-2.5 w-2.5" />
                        <span>Apply to Inputs</span>
                      </button>
                    </div>
                  )}

                  <div className="grid gap-2 sm:grid-cols-2">
                    {/* Zone / Campus / District */}
                    <div>
                      <div className="flex items-center justify-between">
                        <label className="block text-[10px] font-semibold text-zinc-600 dark:text-zinc-400">
                          Zone / Campus / District
                        </label>
                        {pinnedDetails?.district &&
                          zone !== pinnedDetails.district && (
                            <button
                              type="button"
                              onClick={() => setZone(pinnedDetails.district!)}
                              className="inline-flex items-center gap-0.5 text-[9px] font-bold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 transition-colors"
                              title="Click to fill zone with pinned district"
                            >
                              <Sparkles className="h-2.5 w-2.5" />
                              <span>Use: {pinnedDetails.district}</span>
                            </button>
                          )}
                      </div>
                      <input
                        type="text"
                        placeholder="e.g. Toul Kork, Daun Penh Campus"
                        value={zone}
                        onChange={(e) => setZone(e.target.value)}
                        className="mt-0.5 w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-blue-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                      />
                    </div>

                    {/* Building / Block */}
                    <div>
                      <label className="block text-[10px] font-semibold text-zinc-600 dark:text-zinc-400">
                        Building / Block / Hall
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Building A, Science Wing"
                        value={building}
                        onChange={(e) => setBuilding(e.target.value)}
                        className="mt-0.5 w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-blue-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                      />
                    </div>

                    {/* Floor / Level */}
                    <div>
                      <label className="block text-[10px] font-semibold text-zinc-600 dark:text-zinc-400">
                        Floor / Level
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 2nd Floor (L2), Ground Floor"
                        value={floor}
                        onChange={(e) => setFloor(e.target.value)}
                        className="mt-0.5 w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-blue-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                      />
                    </div>

                    {/* Landmark / Micro-Spot */}
                    <div>
                      <div className="flex items-center justify-between">
                        <label className="block text-[10px] font-semibold text-zinc-600 dark:text-zinc-400">
                          Specific Landmark / Hint
                        </label>
                        {(pinnedDetails?.landmarkName ||
                          pinnedDetails?.street) &&
                          landmark !==
                            (pinnedDetails.landmarkName ||
                              pinnedDetails.street) && (
                            <button
                              type="button"
                              onClick={() =>
                                setLandmark(
                                  pinnedDetails.landmarkName ||
                                    pinnedDetails.street!,
                                )
                              }
                              className="inline-flex items-center gap-0.5 text-[9px] font-bold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 truncate max-w-[160px] transition-colors"
                              title="Click to fill landmark with pinned street or place"
                            >
                              <Sparkles className="h-2.5 w-2.5 shrink-0" />
                              <span className="truncate">
                                Use:{" "}
                                {pinnedDetails.landmarkName ||
                                  pinnedDetails.street}
                              </span>
                            </button>
                          )}
                      </div>
                      <input
                        type="text"
                        placeholder="e.g. Beside Elevator B, West Restroom"
                        value={landmark}
                        onChange={(e) => setLandmark(e.target.value)}
                        className="mt-0.5 w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-blue-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                      />
                    </div>
                  </div>

                  {/* Formatted Preview Bar & Manual Mode Toggle */}
                  <div className="flex items-center justify-between gap-2 rounded-lg bg-white p-2 border border-zinc-200/80 dark:bg-zinc-900 dark:border-zinc-800">
                    <div className="flex-1 min-w-0">
                      <span className="block text-[9px] uppercase font-bold tracking-wider text-zinc-400">
                        Standardized Location Preview:
                      </span>
                      <p className="text-xs font-medium text-zinc-800 dark:text-zinc-200 truncate">
                        {editFormData.locationName ? (
                          editFormData.locationName
                        ) : (
                          <span className="italic text-zinc-400">
                            (Fill fields above or pin map to see standardized
                            label)
                          </span>
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsManualLocation(true)}
                      className="shrink-0 inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[10px] font-semibold text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/50 transition-colors"
                      title="Switch to single free-text input"
                    >
                      <Edit3 className="h-3 w-3" />
                      <span>Custom Text</span>
                    </button>
                  </div>
                </div>
              ) : (
                /* Raw manual text mode */
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-[10px] font-semibold text-zinc-600 dark:text-zinc-400">
                      Custom Location String
                    </label>
                    <button
                      type="button"
                      onClick={() => setIsManualLocation(false)}
                      className="text-[10px] font-semibold text-blue-600 hover:underline dark:text-blue-400"
                    >
                      Use Structured Fields
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="e.g. Building A - 2nd Floor, Room 204"
                    value={editFormData.locationName || ""}
                    onChange={(e) =>
                      setEditFormData((prev) => ({
                        ...prev,
                        locationName: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-blue-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                  />
                </div>
              )}

              {/* Live Interactive Map */}
              {showLiveMap && (
                <div className="space-y-2 pt-1 border-t border-zinc-200/50 dark:border-zinc-800/60 animate-in fade-in duration-200">
                  <LocationPickerMap
                    latitude={
                      editFormData.latitude !== undefined &&
                      editFormData.latitude !== null
                        ? Number(editFormData.latitude)
                        : undefined
                    }
                    longitude={
                      editFormData.longitude !== undefined &&
                      editFormData.longitude !== null
                        ? Number(editFormData.longitude)
                        : undefined
                    }
                    onChange={(details) => {
                      setPinnedDetails(details);
                      setEditFormData((prev) => ({
                        ...prev,
                        latitude: details.latitude,
                        longitude: details.longitude,
                      }));
                      // Auto-fill Zone if currently empty
                      if (!zone.trim() && (details.district || details.city)) {
                        setZone(details.district || details.city || "");
                      }
                      // Auto-fill Landmark if currently empty
                      if (
                        !landmark.trim() &&
                        (details.landmarkName || details.street)
                      ) {
                        setLandmark(
                          details.landmarkName || details.street || "",
                        );
                      }
                    }}
                    onApplyAddress={handleApplyPinnedAddress}
                    onClear={() => {
                      setPinnedDetails(null);
                      setEditFormData((prev) => ({
                        ...prev,
                        latitude: undefined,
                        longitude: undefined,
                      }));
                    }}
                    height="195px"
                  />

                  {/* Manual Coordinates Overrides */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <div className="flex items-center justify-between">
                        <label className="text-[10px] font-semibold text-zinc-600 dark:text-zinc-400">
                          Latitude
                        </label>
                        <span className="text-[9px] text-zinc-400 font-mono">
                          DD
                        </span>
                      </div>
                      <input
                        type="number"
                        step="any"
                        placeholder="11.556400"
                        value={
                          editFormData.latitude !== undefined &&
                          editFormData.latitude !== null
                            ? editFormData.latitude
                            : ""
                        }
                        onChange={(e) => {
                          const val =
                            e.target.value === ""
                              ? undefined
                              : parseFloat(e.target.value);
                          setEditFormData((prev) => ({
                            ...prev,
                            latitude: val,
                          }));
                        }}
                        className="mt-0.5 w-full rounded-lg border border-zinc-200 bg-white px-2 py-1 text-xs font-mono text-zinc-900 outline-none focus:border-blue-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between">
                        <label className="text-[10px] font-semibold text-zinc-600 dark:text-zinc-400">
                          Longitude
                        </label>
                        <span className="text-[9px] text-zinc-400 font-mono">
                          DD
                        </span>
                      </div>
                      <input
                        type="number"
                        step="any"
                        placeholder="104.928200"
                        value={
                          editFormData.longitude !== undefined &&
                          editFormData.longitude !== null
                            ? editFormData.longitude
                            : ""
                        }
                        onChange={(e) => {
                          const val =
                            e.target.value === ""
                              ? undefined
                              : parseFloat(e.target.value);
                          setEditFormData((prev) => ({
                            ...prev,
                            longitude: val,
                          }));
                        }}
                        className="mt-0.5 w-full rounded-lg border border-zinc-200 bg-white px-2 py-1 text-xs font-mono text-zinc-900 outline-none focus:border-blue-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* SECTION 3: CALIBRATION & THRESHOLDS */}
            <div className="rounded-xl border border-zinc-100 bg-zinc-50/60 p-3 dark:border-zinc-800/60 dark:bg-zinc-900/40 space-y-2">
              <div className="flex items-center gap-1.5">
                <SlidersHorizontal className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                  Calibration & Thresholds
                </h4>
              </div>

              <div className="grid gap-2 grid-cols-3">
                <div>
                  <label className="block text-[10px] font-semibold text-zinc-600 dark:text-zinc-400">
                    Depth (cm)
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={500}
                    value={editFormData.binDepthCm || 100}
                    onChange={(e) =>
                      setEditFormData((prev) => ({
                        ...prev,
                        binDepthCm: Number(e.target.value),
                      }))
                    }
                    className="mt-0.5 w-full rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-xs font-medium text-zinc-900 outline-none focus:border-blue-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-semibold text-zinc-600 dark:text-zinc-400">
                    Warning (%)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={99}
                    value={editFormData.warningThreshold || 80}
                    onChange={(e) =>
                      setEditFormData((prev) => ({
                        ...prev,
                        warningThreshold: Number(e.target.value),
                      }))
                    }
                    className="mt-0.5 w-full rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-xs font-medium text-zinc-900 outline-none focus:border-blue-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-semibold text-zinc-600 dark:text-zinc-400">
                    Critical (%)
                  </label>
                  <input
                    type="number"
                    min={2}
                    max={100}
                    value={editFormData.criticalThreshold || 90}
                    onChange={(e) =>
                      setEditFormData((prev) => ({
                        ...prev,
                        criticalThreshold: Number(e.target.value),
                      }))
                    }
                    className="mt-0.5 w-full rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-xs font-medium text-zinc-900 outline-none focus:border-blue-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                </div>
              </div>

              {/* Threshold Preview Bar */}
              <div className="rounded-lg border border-zinc-200/60 bg-white p-1.5 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="flex items-center justify-between text-[10px] text-zinc-500 dark:text-zinc-400 mb-1">
                  <span>Threshold Preview:</span>
                  <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                    &lt;{warnVal}% Warn | &ge;{critVal}% Crit
                  </span>
                </div>
                <div className="relative flex h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                  <div
                    style={{ width: `${Math.min(100, Math.max(0, warnVal))}%` }}
                    className="h-full bg-emerald-500"
                  />
                  <div
                    style={{
                      width: `${Math.min(100 - warnVal, Math.max(0, critVal - warnVal))}%`,
                    }}
                    className="h-full bg-amber-500"
                  />
                  <div
                    style={{ width: `${Math.max(0, 100 - critVal)}%` }}
                    className="h-full bg-rose-500"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Modal Footer */}
          <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-zinc-100 bg-zinc-50/70 px-4 py-3 dark:border-zinc-800/80 dark:bg-zinc-900/40">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-zinc-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition-all hover:bg-blue-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>Save Changes</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
