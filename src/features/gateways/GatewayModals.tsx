"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import dynamic from "next/dynamic";
import {
  X,
  Radio,
  Trash2,
  AlertTriangle,
  Boxes,
  Search,
  Check,
  MapPin,
  Sparkles,
  Shield,
  Edit3,
  Loader2,
} from "lucide-react";
import {
  GatewayRecord,
  CreateGatewayPayload,
  UpdateGatewayPayload,
} from "@/services/gateway.service";
import { SmartBinRecord } from "@/services/bin.service";
import type { PinnedLocationDetails } from "@/components/map/LocationPickerMap";
import { DistrictSelectDropdown } from "@/components/forms/DistrictSelectDropdown";
import { isMatchingDistrict, matchKnownDistrict } from "@/utils/district.utils";
import { getStoredUser, isSubAdminRole } from "@/services/auth.service";

// Canonical Phnom Penh district coordinates for centering map on selection
const DISTRICT_COORDS: Record<string, [number, number]> = {
  "Daun Penh": [11.5722, 104.9238],
  "Chamkar Mon": [11.5435, 104.9281],
  "Toul Kork": [11.5768, 104.8966],
  "7 Makara": [11.5621, 104.9155],
  "Sen Sok": [11.5898, 104.8687],
  Meanchey: [11.5284, 104.9123],
  "Chroy Changvar": [11.6025, 104.9351],
  "Boeung Keng Kang": [11.5512, 104.9211],
  "Por Senchey": [11.5482, 104.8354],
  Dangkao: [11.4851, 104.8652],
  "Russey Keo": [11.6152, 104.9085],
  "Chbar Ampov": [11.5289, 104.9542],
  "Prek Pnov": [11.6582, 104.8465],
  Kamboul: [11.5268, 104.7654],
};

const LocationPickerMap = dynamic(
  () => import("@/components/map/LocationPickerMap"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[200px] w-full items-center justify-center rounded-xl border border-zinc-200 bg-zinc-100 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900">
        <Loader2 className="h-4 w-4 animate-spin text-blue-500 mr-2" />
        Loading interactive map...
      </div>
    ),
  },
);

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
  const isEdit = Boolean(initialData);

  // Current user & district jurisdiction
  const currentUser = getStoredUser();
  const isSubAdmin = isSubAdminRole(currentUser?.role);
  const userDistrict = isSubAdmin ? currentUser?.district?.trim() || "" : "";

  // Parse structured location on initialization
  const initialParsed = useMemo(() => {
    const rawLoc = initialData?.locationName || "";
    if (rawLoc.includes("•")) {
      const parts = rawLoc.split("•").map((p) => p.trim());
      const pZone = parts[0] || "";
      let pBuilding = "";
      let pFloor = "";
      let pLandmark = "";

      if (parts.length > 1) {
        const middle = parts[1];
        if (middle.includes("-")) {
          const mParts = middle.split("-").map((p) => p.trim());
          pBuilding = mParts[0] || "";
          pFloor = mParts[1] || "";
        } else {
          pBuilding = middle;
        }
      }

      if (parts.length > 2) {
        pLandmark = parts[2].replace(/^\(/, "").replace(/\)$/, "").trim();
      }

      return {
        zone: pZone,
        building: pBuilding,
        floor: pFloor,
        landmark: pLandmark,
        isManual: false,
      };
    } else if (rawLoc) {
      return {
        zone: "",
        building: rawLoc,
        floor: "",
        landmark: "",
        isManual: false,
      };
    }
    return {
      zone: "",
      building: "",
      floor: "",
      landmark: "",
      isManual: false,
    };
  }, [initialData?.locationName]);

  const [name, setName] = useState(initialData?.name || "");
  const [eui, setEui] = useState(initialData?.eui || "");
  const [description, setDescription] = useState(
    initialData?.description || "",
  );

  const initialDistrictVal = isSubAdmin
    ? userDistrict
    : initialData?.district ||
      matchKnownDistrict(initialData?.locationName) ||
      defaultDistrict ||
      "";

  const [district, setDistrict] = useState<string>(initialDistrictVal);

  // Structured placement states
  const [zone, setZone] = useState(initialParsed.zone);
  const [building, setBuilding] = useState(initialParsed.building);
  const [floor, setFloor] = useState(initialParsed.floor);
  const [landmark, setLandmark] = useState(initialParsed.landmark);
  const [isManualLocation, setIsManualLocation] = useState(
    initialParsed.isManual,
  );
  const [customLocation, setCustomLocation] = useState(
    initialData?.locationName || "",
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

  const [pinnedDetails, setPinnedDetails] =
    useState<PinnedLocationDetails | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [isClosing, setIsClosing] = useState(false);

  // Detect whether pinned location is outside Sub-Admin's assigned district or user lacks assigned district
  const isOutOfJurisdiction = useMemo(() => {
    if (!isSubAdmin) return false;
    if (!userDistrict) return true; // Sub-Admin without assigned district has no valid jurisdiction
    if (!pinnedDetails) return false;
    if (!pinnedDetails.district && !pinnedDetails.fullAddress) return false;
    return !isMatchingDistrict(
      userDistrict,
      pinnedDetails.district,
      pinnedDetails.fullAddress,
    );
  }, [isSubAdmin, userDistrict, pinnedDetails]);

  // Derived location string from structured fields
  const composedLocation = useMemo(() => {
    const parts: string[] = [];
    if (zone.trim()) parts.push(zone.trim());

    const bldParts: string[] = [];
    if (building.trim()) bldParts.push(building.trim());
    if (floor.trim()) bldParts.push(floor.trim());
    if (bldParts.length > 0) parts.push(bldParts.join(" - "));

    if (landmark.trim()) parts.push(`(${landmark.trim()})`);

    return parts.join(" • ");
  }, [zone, building, floor, landmark]);

  const locationName = isManualLocation ? customLocation : composedLocation;

  // Center map on selected district coordinates
  const mapDefaultCenter: [number, number] = useMemo(() => {
    if (district && DISTRICT_COORDS[district]) {
      return DISTRICT_COORDS[district];
    }
    if (userDistrict && DISTRICT_COORDS[userDistrict]) {
      return DISTRICT_COORDS[userDistrict];
    }
    return [11.5564, 104.9282];
  }, [district, userDistrict]);

  // Apply reverse-geocoded location data to inputs (Autofill block page fields)
  const handleApplyPinnedAddress = (details: PinnedLocationDetails) => {
    if (isOutOfJurisdiction) return;
    if (details.district) {
      setZone(details.district);
      const matched = matchKnownDistrict(details.district);
      if (matched && !isSubAdmin) {
        setDistrict(matched);
      }
    } else if (details.city) {
      setZone(details.city);
    }

    // Autofill Building / Block / Hall
    const bldCandidate =
      details.building ||
      (details.landmarkName && details.landmarkName !== details.street
        ? details.landmarkName
        : "");
    if (bldCandidate) {
      setBuilding(bldCandidate);
    }

    if (details.landmarkName && details.landmarkName !== bldCandidate) {
      setLandmark(details.landmarkName);
    } else if (details.street) {
      setLandmark(details.street);
    }
  };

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

    if (isSubAdmin && !userDistrict) {
      setLocalError(
        "Sub-Administrator does not have an assigned district jurisdiction",
      );
      return;
    }

    if (isSubAdmin && isOutOfJurisdiction) {
      setLocalError(
        `Cannot ${isEdit ? "update" : "register"} gateway: Pinned location is outside your assigned district jurisdiction (${userDistrict}).`,
      );
      return;
    }
    setLocalError(null);

    const finalDistrict = isSubAdmin
      ? userDistrict
      : district.trim()
        ? district.trim()
        : null;

    const finalLocation = locationName.trim() ? locationName.trim() : null;

    const parsedLat =
      latitude.trim() !== "" ? parseFloat(latitude.trim()) : null;
    const finalLat = parsedLat !== null && !isNaN(parsedLat) ? parsedLat : null;

    const parsedLng =
      longitude.trim() !== "" ? parseFloat(longitude.trim()) : null;
    const finalLng = parsedLng !== null && !isNaN(parsedLng) ? parsedLng : null;

    const payload: CreateGatewayPayload | UpdateGatewayPayload = isEdit
      ? {
          name: name.trim(),
          eui: eui.trim().toUpperCase(),
          locationName: finalLocation,
          district: finalDistrict,
          latitude: finalLat,
          longitude: finalLng,
          description: description.trim() ? description.trim() : null,
        }
      : {
          name: name.trim(),
          eui: eui.trim().toUpperCase(),
          locationName: finalLocation,
          district: finalDistrict,
          latitude: finalLat ?? undefined,
          longitude: finalLng ?? undefined,
          description: description.trim() || undefined,
        };

    await onSubmit(payload);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden flex items-center justify-end p-3 sm:p-5 md:p-6 pointer-events-none">
      {/* Backdrop overlay (clean, sharp, NO blur so fleet page remains clear) */}
      <div
        onClick={handleClose}
        className={`pointer-events-auto fixed inset-0 bg-black/30 transition-opacity duration-200 ease-out ${
          isClosing ? "opacity-0" : "opacity-100"
        }`}
        aria-hidden="true"
      />

      {/* Floating Card Container (Spacious layout matching Bin modals) */}
      <aside
        className={`pointer-events-auto relative z-10 flex w-full max-w-xl md:max-w-2xl flex-col h-auto max-h-[90vh] rounded-3xl border border-zinc-200/90 dark:border-zinc-800/90 bg-white dark:bg-zinc-950 shadow-2xl shadow-zinc-950/30 dark:shadow-black/80 overflow-hidden transition-all duration-250 ease-out ${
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
        {/* Keyframe style for slide-in animation */}
        <style>{`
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
                {isSubAdmin && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-purple-200/60 bg-purple-50 px-2 py-0.5 text-[10px] font-semibold text-purple-700 dark:border-purple-800/50 dark:bg-purple-950/40 dark:text-purple-300">
                    <Shield className="h-2.5 w-2.5" />
                    <span>{userDistrict} Jurisdiction</span>
                  </span>
                )}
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
            {(error || localError) && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-400 flex items-center gap-2.5">
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-500" />
                <span>{localError || error}</span>
              </div>
            )}

            {/* Hardware Identity Group */}
            <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-4 space-y-3 dark:border-zinc-800/80 dark:bg-zinc-900/40">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                <Radio className="h-3.5 w-3.5 text-blue-500" />
                Hardware Identity
              </h3>

              <div className="grid gap-3 sm:grid-cols-2">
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
                    placeholder="e.g. AA555A0000000001"
                    value={eui}
                    onChange={(e) =>
                      setEui(e.target.value.replace(/\s+/g, "").toUpperCase())
                    }
                    className="h-9 w-full font-mono rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-blue-500 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700/80 dark:bg-zinc-800/90 dark:text-zinc-100 dark:placeholder:text-zinc-500 shadow-2xs tracking-wider"
                  />
                </div>
              </div>
            </div>

            {/* Municipal District Jurisdiction Group */}
            <div className="rounded-2xl border border-blue-100/90 bg-blue-50/40 p-4 space-y-2 dark:border-blue-900/40 dark:bg-blue-950/20">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Shield className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                    Municipal District Jurisdiction{" "}
                    <span className="text-rose-500">*</span>
                  </label>
                </div>
                {pinnedDetails?.district &&
                  district !== matchKnownDistrict(pinnedDetails.district) &&
                  !isSubAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        const m = matchKnownDistrict(pinnedDetails.district);
                        if (m) {
                          setDistrict(m);
                        } else if (pinnedDetails.district) {
                          setDistrict(pinnedDetails.district);
                        }
                      }}
                      className="inline-flex items-center gap-0.5 text-[9px] font-bold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 transition-colors cursor-pointer"
                      title="Auto-fill district from map pin"
                    >
                      <Sparkles className="h-2.5 w-2.5" />
                      <span>Use Pin: {pinnedDetails.district}</span>
                    </button>
                  )}
              </div>

              <DistrictSelectDropdown
                value={district}
                onChange={(val) => {
                  setDistrict(val);
                }}
                isSubAdmin={isSubAdmin}
                subAdminDistrict={userDistrict}
              />

              <p className="text-[10px] text-zinc-400 dark:text-zinc-500">
                Required for Sub-Admin district routing, alert filtering, and
                telemetry counts.
              </p>
            </div>

            {/* Deployment Location & Structured Zone Group */}
            <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-4 space-y-3 dark:border-zinc-800/80 dark:bg-zinc-900/40">
              <div className="flex items-center justify-between">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-blue-500" />
                  Deployment Location & Zone Placement
                </h3>
                <span className="text-[10px] text-zinc-400 dark:text-zinc-500">
                  {isManualLocation ? "Free-text Mode" : "Structured Mode"}
                </span>
              </div>

              {/* Reverse-geocoded banner from Map Pin */}
              {pinnedDetails && (
                <div
                  className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 animate-in fade-in duration-200 ${
                    isOutOfJurisdiction
                      ? "border-rose-300 bg-rose-50/95 text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
                      : "border-emerald-200/80 bg-emerald-50/70 text-emerald-950 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-100"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                        isOutOfJurisdiction
                          ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                          : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                      }`}
                    >
                      {isOutOfJurisdiction ? (
                        <AlertTriangle className="h-3.5 w-3.5" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider block ${
                          isOutOfJurisdiction
                            ? "text-rose-700 dark:text-rose-300"
                            : "text-emerald-700 dark:text-emerald-300"
                        }`}
                      >
                        {isOutOfJurisdiction
                          ? `Pinned Location (Outside ${userDistrict})`
                          : "Pinned Location (Reverse-Geocoded)"}
                      </span>
                      <p className="text-xs font-semibold truncate">
                        {pinnedDetails.fullAddress}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-[10px] text-emerald-700 dark:text-emerald-300">
                        {pinnedDetails.district && (
                          <span className="bg-emerald-100/70 dark:bg-emerald-900/40 px-1.5 py-0.5 rounded font-medium">
                            District: {pinnedDetails.district}
                          </span>
                        )}
                        {(pinnedDetails.building ||
                          (pinnedDetails.landmarkName &&
                            pinnedDetails.landmarkName !==
                              pinnedDetails.street)) && (
                          <span className="bg-emerald-100/70 dark:bg-emerald-900/40 px-1.5 py-0.5 rounded font-medium">
                            Block/Building:{" "}
                            {pinnedDetails.building ||
                              pinnedDetails.landmarkName}
                          </span>
                        )}
                        {pinnedDetails.street && (
                          <span className="bg-emerald-100/70 dark:bg-emerald-900/40 px-1.5 py-0.5 rounded font-medium">
                            Street: {pinnedDetails.street}
                          </span>
                        )}
                      </div>
                      {isOutOfJurisdiction && (
                        <p className="text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                          Pinned location is outside your assigned district (
                          {userDistrict}). Address cannot be filled.
                        </p>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      !isOutOfJurisdiction &&
                      handleApplyPinnedAddress(pinnedDetails)
                    }
                    disabled={isOutOfJurisdiction}
                    className={`shrink-0 inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-semibold transition-colors ${
                      isOutOfJurisdiction
                        ? "bg-rose-200 text-rose-700 border border-rose-300 cursor-not-allowed dark:bg-rose-950/80 dark:text-rose-300 dark:border-rose-800"
                        : "bg-emerald-600 text-white shadow-2xs hover:bg-emerald-700 cursor-pointer"
                    }`}
                    title={
                      isOutOfJurisdiction
                        ? `Cannot fill address: Pinned location is outside your assigned district jurisdiction (${userDistrict})`
                        : "Copy pinned district and landmark into input fields"
                    }
                  >
                    {isOutOfJurisdiction ? (
                      <>
                        <AlertTriangle className="h-2.5 w-2.5" />
                        <span>{"Can't Fill Address"}</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-2.5 w-2.5" />
                        <span>Apply to Inputs</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              {!isManualLocation ? (
                <div className="space-y-3">
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {/* Zone / Campus / Area */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-[10px] font-semibold text-zinc-600 dark:text-zinc-400">
                          Zone / Campus / Area
                        </label>
                        {pinnedDetails?.district &&
                          zone !== pinnedDetails.district &&
                          !isOutOfJurisdiction && (
                            <button
                              type="button"
                              onClick={() => {
                                setZone(pinnedDetails.district!);
                                const m = matchKnownDistrict(
                                  pinnedDetails.district,
                                );
                                if (m && !isSubAdmin && !district)
                                  setDistrict(m);
                              }}
                              className="inline-flex items-center gap-0.5 text-[9px] font-bold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 transition-colors cursor-pointer"
                              title="Click to fill zone with pinned district"
                            >
                              <Sparkles className="h-2.5 w-2.5" />
                              <span>Use: {pinnedDetails.district}</span>
                            </button>
                          )}
                      </div>
                      <input
                        type="text"
                        placeholder="e.g. North Campus, Sector 1"
                        value={zone}
                        onChange={(e) => {
                          setZone(e.target.value);
                          if (!district && !isSubAdmin) {
                            const m = matchKnownDistrict(e.target.value);
                            if (m) setDistrict(m);
                          }
                        }}
                        className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700/80 dark:bg-zinc-800/90 dark:text-zinc-100 dark:placeholder:text-zinc-500 shadow-2xs"
                      />
                    </div>

                    {/* Building / Block / Hall */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-[10px] font-semibold text-zinc-600 dark:text-zinc-400">
                          Building / Block / Hall
                        </label>
                        {(pinnedDetails?.building ||
                          (pinnedDetails?.landmarkName &&
                            pinnedDetails.landmarkName !==
                              pinnedDetails.street)) &&
                          building !==
                            (pinnedDetails.building ||
                              pinnedDetails.landmarkName) &&
                          !isOutOfJurisdiction && (
                            <button
                              type="button"
                              onClick={() =>
                                setBuilding(
                                  pinnedDetails.building ||
                                    pinnedDetails.landmarkName ||
                                    "",
                                )
                              }
                              className="inline-flex items-center gap-0.5 text-[9px] font-bold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 truncate max-w-[160px] transition-colors cursor-pointer"
                              title="Click to fill building or block from map pin"
                            >
                              <Sparkles className="h-2.5 w-2.5 shrink-0" />
                              <span className="truncate">
                                Use:{" "}
                                {pinnedDetails.building ||
                                  pinnedDetails.landmarkName}
                              </span>
                            </button>
                          )}
                      </div>
                      <input
                        type="text"
                        placeholder="e.g. Building A, Science Wing"
                        value={building}
                        onChange={(e) => setBuilding(e.target.value)}
                        className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700/80 dark:bg-zinc-800/90 dark:text-zinc-100 dark:placeholder:text-zinc-500 shadow-2xs"
                      />
                    </div>

                    {/* Floor / Level */}
                    <div>
                      <label className="block text-[10px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                        Floor / Level
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Rooftop, 2nd Floor (L2)"
                        value={floor}
                        onChange={(e) => setFloor(e.target.value)}
                        className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700/80 dark:bg-zinc-800/90 dark:text-zinc-100 dark:placeholder:text-zinc-500 shadow-2xs"
                      />
                    </div>

                    {/* Specific Landmark / Hint */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-[10px] font-semibold text-zinc-600 dark:text-zinc-400">
                          Specific Landmark / Hint
                        </label>
                        {(pinnedDetails?.landmarkName ||
                          pinnedDetails?.street) &&
                          landmark !==
                            (pinnedDetails.landmarkName ||
                              pinnedDetails.street) &&
                          !isOutOfJurisdiction && (
                            <button
                              type="button"
                              onClick={() =>
                                setLandmark(
                                  pinnedDetails.landmarkName ||
                                    pinnedDetails.street!,
                                )
                              }
                              className="inline-flex items-center gap-0.5 text-[9px] font-bold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 truncate max-w-[160px] transition-colors cursor-pointer"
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
                        placeholder="e.g. Near Rooftop Antenna Mast"
                        value={landmark}
                        onChange={(e) => setLandmark(e.target.value)}
                        className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700/80 dark:bg-zinc-800/90 dark:text-zinc-100 dark:placeholder:text-zinc-500 shadow-2xs"
                      />
                    </div>
                  </div>

                  {/* Formatted Preview Bar & Manual Mode Toggle */}
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-white p-2.5 border border-zinc-200/80 dark:bg-zinc-800/90 dark:border-zinc-700/70 shadow-2xs">
                    <div className="flex-1 min-w-0">
                      <span className="block text-[9px] uppercase font-bold tracking-wider text-zinc-400 dark:text-zinc-500">
                        Standardized Location Preview:
                      </span>
                      <p className="text-xs font-medium text-zinc-800 dark:text-zinc-200 truncate mt-0.5">
                        {locationName ? (
                          locationName
                        ) : (
                          <span className="italic text-zinc-400 dark:text-zinc-500">
                            (Fill fields above or pin map to see standardized
                            label)
                          </span>
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomLocation(composedLocation || locationName);
                        setIsManualLocation(true);
                      }}
                      className="shrink-0 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/50 transition-colors cursor-pointer"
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
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[10px] font-semibold text-zinc-600 dark:text-zinc-400">
                      Custom Location String
                    </label>
                    <button
                      type="button"
                      onClick={() => setIsManualLocation(false)}
                      className="text-[10px] font-semibold text-blue-600 hover:underline dark:text-blue-400 cursor-pointer"
                    >
                      Use Structured Fields
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="e.g. Building A - 2nd Floor, Room 204"
                    value={customLocation}
                    onChange={(e) => setCustomLocation(e.target.value)}
                    className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700/80 dark:bg-zinc-800/90 dark:text-zinc-100 dark:placeholder:text-zinc-500 shadow-2xs"
                  />
                </div>
              )}

              {/* Live Interactive Map */}
              <div className="space-y-2.5 pt-2 border-t border-zinc-200/60 dark:border-zinc-800/60">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 flex items-center gap-1">
                    <MapPin className="h-3 w-3 text-emerald-500" />
                    Interactive Map Pinning
                  </span>
                  <span className="text-[9px] text-zinc-400 dark:text-zinc-500">
                    Click map to pin deployment site
                  </span>
                </div>

                <LocationPickerMap
                  latitude={latitude ? parseFloat(latitude) : undefined}
                  longitude={longitude ? parseFloat(longitude) : undefined}
                  defaultCenter={mapDefaultCenter}
                  restrictedDistrict={isSubAdmin ? userDistrict : undefined}
                  onChange={(details) => {
                    setPinnedDetails(details);
                    setLatitude(String(details.latitude));
                    setLongitude(String(details.longitude));
                    const outOfRange = Boolean(
                      isSubAdmin &&
                      userDistrict &&
                      (details.district || details.fullAddress) &&
                      !isMatchingDistrict(
                        userDistrict,
                        details.district,
                        details.fullAddress,
                      ),
                    );
                    if (outOfRange) {
                      return;
                    }
                    if (details.district) {
                      if (!zone.trim()) {
                        setZone(details.district);
                      }
                      const matched = matchKnownDistrict(details.district);
                      if (matched && !isSubAdmin && !district) {
                        setDistrict(matched);
                      }
                    } else if (!zone.trim() && details.city) {
                      setZone(details.city);
                    }

                    // Autofill building / block if field is currently empty
                    const bldCandidate =
                      details.building ||
                      (details.landmarkName &&
                      details.landmarkName !== details.street
                        ? details.landmarkName
                        : "");
                    if (!building.trim() && bldCandidate) {
                      setBuilding(bldCandidate);
                    }

                    if (
                      !landmark.trim() &&
                      (details.landmarkName || details.street)
                    ) {
                      setLandmark(details.landmarkName || details.street || "");
                    }
                  }}
                  onApplyAddress={handleApplyPinnedAddress}
                  onClear={() => {
                    setPinnedDetails(null);
                    setLatitude("");
                    setLongitude("");
                  }}
                  height="195px"
                />

                {/* Manual GPS Coordinates Overrides */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[10px] font-semibold text-zinc-600 dark:text-zinc-400">
                        Latitude (GPS)
                      </label>
                      <span className="text-[9px] text-zinc-400 font-mono">
                        DD
                      </span>
                    </div>
                    <input
                      type="number"
                      step="any"
                      placeholder="11.556400"
                      value={latitude}
                      onChange={(e) => setLatitude(e.target.value)}
                      className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs font-mono text-zinc-900 placeholder:text-zinc-400 focus:border-blue-500 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700/80 dark:bg-zinc-800/90 dark:text-zinc-100 dark:placeholder:text-zinc-500 shadow-2xs"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[10px] font-semibold text-zinc-600 dark:text-zinc-400">
                        Longitude (GPS)
                      </label>
                      <span className="text-[9px] text-zinc-400 font-mono">
                        DD
                      </span>
                    </div>
                    <input
                      type="number"
                      step="any"
                      placeholder="104.928200"
                      value={longitude}
                      onChange={(e) => setLongitude(e.target.value)}
                      className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs font-mono text-zinc-900 placeholder:text-zinc-400 focus:border-blue-500 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-700/80 dark:bg-zinc-800/90 dark:text-zinc-100 dark:placeholder:text-zinc-500 shadow-2xs"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Description & Notes Group */}
            <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-4 space-y-2 dark:border-zinc-800/80 dark:bg-zinc-900/40">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Description & Notes
              </h3>
              <textarea
                rows={2}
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
                disabled={
                  submitting ||
                  !name.trim() ||
                  !eui.trim() ||
                  isOutOfJurisdiction
                }
                title={
                  isSubAdmin && !userDistrict
                    ? "Sub-Administrator does not have an assigned district jurisdiction"
                    : isOutOfJurisdiction
                      ? `Cannot submit: Pinned location is outside your assigned district jurisdiction (${userDistrict})`
                      : undefined
                }
                className={`flex items-center justify-center gap-2 rounded-xl py-2 text-xs font-semibold shadow-xs transition-all ${
                  isOutOfJurisdiction
                    ? "bg-rose-600/80 text-white cursor-not-allowed opacity-80"
                    : "bg-blue-600 text-white hover:bg-blue-500 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500 cursor-pointer active:scale-[0.98]"
                }`}
              >
                {submitting && (
                  <div className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
                )}
                <span>
                  {isSubAdmin && !userDistrict
                    ? "No District Assigned"
                    : isOutOfJurisdiction
                      ? "Out of Jurisdiction"
                      : isEdit
                        ? "Save Changes"
                        : "Register Gateway"}
                </span>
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
  const currentUser = getStoredUser();
  const isSubAdmin = isSubAdminRole(currentUser?.role);
  const userDistrict = isSubAdmin ? currentUser?.district?.trim() || "" : "";
  const isNoDistrictSubAdmin = isSubAdmin && !userDistrict;

  const [selectedBinIds, setSelectedBinIds] = useState<string[]>(
    () => gateway.bins?.map((b) => b.id) || [],
  );
  const [search, setSearch] = useState("");
  const [localModalError, setLocalModalError] = useState<string | null>(null);

  // Filter available bins by Sub-Admin district jurisdiction
  const districtScopedBins = useMemo(() => {
    if (isNoDistrictSubAdmin) return [];
    if (!isSubAdmin || !userDistrict) return allBins;
    return allBins.filter((bin) =>
      isMatchingDistrict(userDistrict, bin.district, bin.locationName),
    );
  }, [allBins, isSubAdmin, userDistrict, isNoDistrictSubAdmin]);

  // Only show bins that are free (unassigned to any gateway) OR already assigned to THIS gateway.
  // Bins already assigned to other gateways must NOT be shown, even if they share the same district/location.
  const availableBins = useMemo(() => {
    return districtScopedBins.filter((bin) => {
      const isAssignedToThisGateway =
        bin.gatewayId === gateway.id ||
        bin.gateway?.id === gateway.id ||
        gateway.bins?.some((b) => b.id === bin.id);

      const hasNoGateway = !bin.gatewayId && !bin.gateway?.id;

      return isAssignedToThisGateway || hasNoGateway;
    });
  }, [districtScopedBins, gateway]);

  const filteredBins = useMemo(() => {
    return availableBins.filter(
      (bin) =>
        bin.name.toLowerCase().includes(search.toLowerCase()) ||
        bin.deviceEui.toLowerCase().includes(search.toLowerCase()) ||
        (bin.locationName &&
          bin.locationName.toLowerCase().includes(search.toLowerCase())),
    );
  }, [availableBins, search]);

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
    if (isSubAdmin) {
      if (!userDistrict) {
        setLocalModalError(
          "Sub-Administrator does not have an assigned district jurisdiction.",
        );
        return;
      }

      // Re-validate every selected bin ID belongs to user's assigned district
      const hasInvalidBin = selectedBinIds.some((id) => {
        const bin = allBins.find((b) => b.id === id);
        return (
          !bin ||
          !isMatchingDistrict(userDistrict, bin.district, bin.locationName)
        );
      });

      if (hasInvalidBin) {
        setLocalModalError(
          `Forbidden: Cannot assign smart bins outside your assigned district jurisdiction (${userDistrict}).`,
        );
        return;
      }
    }

    // Re-validate that no selected bin is already assigned to another gateway
    const hasOtherGatewayBin = selectedBinIds.some((id) => {
      const bin = allBins.find((b) => b.id === id);
      if (!bin) return false;
      const binGwId = bin.gatewayId || bin.gateway?.id;
      return Boolean(binGwId && binGwId !== gateway.id);
    });

    if (hasOtherGatewayBin) {
      setLocalModalError(
        "Cannot assign smart bins that are already assigned to another gateway. Unassign them first.",
      );
      return;
    }

    setLocalModalError(null);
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
                {isSubAdmin && userDistrict && (
                  <span className="ml-1.5 font-medium text-blue-600 dark:text-blue-400">
                    ({userDistrict} Jurisdiction Only)
                  </span>
                )}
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

        {/* Error / Warning notifications */}
        {isNoDistrictSubAdmin && (
          <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              Sub-Administrator does not have an assigned district jurisdiction.
              Assigning bins is disabled.
            </span>
          </div>
        )}
        {(localModalError || error) && (
          <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-400 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{localModalError || error}</span>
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
              {selectedBinIds.length} of {availableBins.length} bins available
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
              No available smart bins found.
            </div>
          ) : (
            filteredBins.map((bin) => {
              const isSelected = selectedBinIds.includes(bin.id);
              const isCurrentlyConnected =
                bin.gatewayId === gateway.id ||
                bin.gateway?.id === gateway.id ||
                gateway.bins?.some((b) => b.id === bin.id);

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
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                          {bin.name}
                        </span>
                        {isCurrentlyConnected ? (
                          <span className="inline-flex items-center rounded-md bg-purple-50 px-1.5 py-0.5 text-[10px] font-medium text-purple-700 ring-1 ring-inset ring-purple-700/10 dark:bg-purple-950/40 dark:text-purple-300 dark:ring-purple-400/20">
                            Connected
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 ring-1 ring-inset ring-emerald-700/10 dark:bg-emerald-950/40 dark:text-emerald-300 dark:ring-emerald-400/20">
                            Free
                          </span>
                        )}
                      </div>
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
            disabled={submitting || isNoDistrictSubAdmin}
            className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-500 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            {submitting && (
              <div className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
            )}
            <span>
              {isNoDistrictSubAdmin
                ? "No District Assigned"
                : `Save Bin Assignments (${selectedBinIds.length})`}
            </span>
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

  const currentUser = getStoredUser();
  const isSubAdmin = isSubAdminRole(currentUser?.role);
  const userDistrict = isSubAdmin ? currentUser?.district?.trim() || "" : "";
  const isNoDistrictSubAdmin = isSubAdmin && !userDistrict;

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

        {isNoDistrictSubAdmin ? (
          <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-400 flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
            <span>
              Sub-Administrator does not have an assigned district jurisdiction.
              Deleting gateways is disabled.
            </span>
          </div>
        ) : (
          <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300 flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              This will soft-delete the gateway and automatically unassign all
              currently linked SmartBins.
            </span>
          </div>
        )}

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
            disabled={submitting || isNoDistrictSubAdmin}
            className="flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-rose-500 disabled:opacity-50 dark:bg-rose-600 dark:hover:bg-rose-500"
          >
            {submitting && (
              <div className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
            )}
            <span>
              {isNoDistrictSubAdmin ? "No District Assigned" : "Delete Gateway"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
