"use client";

/* eslint-disable @typescript-eslint/no-explicit-any -- The batch API error shape is not typed yet. */

import React, { useState, useEffect, useRef, useMemo } from "react";
import dynamic from "next/dynamic";
import {
  X,
  Loader2,
  AlertCircle,
  AlertTriangle,
  Cpu,
  MapPin,
  SlidersHorizontal,
  Layers,
  Plus,
  Trash2,
  Wand2,
  Boxes,
  Building2,
  Compass,
  ChevronDown,
  ChevronUp,
  Edit3,
  Sparkles,
  Shield,
  Lock,
} from "lucide-react";
import {
  CreateBinPayload,
  BatchCreateBinItem,
  BatchCreateBinPayload,
  BatchCreateBinResult,
} from "@/services/bin.service";
import { OwnerRecord } from "@/services/owner.service";
import OwnerSelectCombobox from "./OwnerSelectCombobox";
import type { PinnedLocationDetails } from "@/components/map/LocationPickerMap";
import {
  PHNOM_PENH_DISTRICTS,
  extractDistrictFromLocation,
  isMatchingDistrict,
  matchKnownDistrict,
  toCanonicalDistrictName,
} from "@/utils/district.utils";
import { getStoredUser, isSubAdminRole } from "@/services/auth.service";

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

interface RegisterBinModalProps {
  isOpen: boolean;
  onClose: () => void;
  createFormData: CreateBinPayload;
  setCreateFormData: React.Dispatch<React.SetStateAction<CreateBinPayload>>;
  onSubmitSingle: (e: React.FormEvent) => void;
  onSubmitBatch?: (
    payload: BatchCreateBinPayload,
    onProgress: (current: number, total: number) => void,
  ) => Promise<BatchCreateBinResult | void>;
  owners: OwnerRecord[];
  submitting: boolean;
  formError: string | null;
}

export default function RegisterBinModal(props: RegisterBinModalProps) {
  if (!props.isOpen) return null;
  return <RegisterBinModalContent {...props} />;
}

function RegisterBinModalContent({
  isOpen,
  onClose,
  createFormData,
  setCreateFormData,
  onSubmitSingle,
  onSubmitBatch,
  owners,
  submitting,
  formError,
}: RegisterBinModalProps) {
  // Quantity of bins to register (default 1)
  const [binCount, setBinCount] = useState<number>(1);

  // Dynamic bin items list
  const [binItems, setBinItems] = useState<BatchCreateBinItem[]>([
    {
      name: createFormData.name || "",
      deviceEui: createFormData.deviceEui || "",
    },
  ]);

  const [namingPrefix, setNamingPrefix] = useState("");
  const [showPrefixTool, setShowPrefixTool] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [batchProgress, setBatchProgress] = useState<{
    current: number;
    total: number;
  } | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const wasOpenRef = useRef(false);

  // Current User & District Jurisdiction Scope
  const currentUser = getStoredUser();
  const isSubAdmin = isSubAdminRole(currentUser?.role);
  const userDistrict = isSubAdmin ? currentUser?.district?.trim() || "" : "";

  const [district, setDistrict] = useState<string>(
    isSubAdmin ? userDistrict : createFormData.district || "",
  );
  const [isCustomDistrict, setIsCustomDistrict] = useState<boolean>(false);

  // Structured Location Placement states
  const [zone, setZone] = useState("");
  const [building, setBuilding] = useState("");
  const [floor, setFloor] = useState("");
  const [landmark, setLandmark] = useState("");
  const [isManualLocation, setIsManualLocation] = useState(false);
  const [showLiveMap, setShowLiveMap] = useState(true);
  const [pinnedDetails, setPinnedDetails] =
    useState<PinnedLocationDetails | null>(null);

  // Detect whether pinned location is outside Sub-Admin's assigned district
  const isOutOfJurisdiction = useMemo(() => {
    if (!isSubAdmin || !userDistrict || !pinnedDetails) return false;
    if (!pinnedDetails.district && !pinnedDetails.fullAddress) return false;
    return !isMatchingDistrict(
      userDistrict,
      pinnedDetails.district,
      pinnedDetails.fullAddress,
    );
  }, [isSubAdmin, userDistrict, pinnedDetails]);

  const euiRegex = /^[0-9A-Fa-f]{16}$/;

  // Apply reverse-geocoded location data to inputs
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
    if (details.landmarkName) {
      setLandmark(details.landmarkName);
    } else if (details.street) {
      setLandmark(details.street);
    }
  };

  // Reset state when modal opens
  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current;

    if (justOpened) {
      setTouched({});
      setLocalError(null);
      setBatchProgress(null);
      setBinCount(1);
      setBinItems([
        {
          name: createFormData.name || "",
          deviceEui: createFormData.deviceEui || "",
        },
      ]);
      const initialDist = isSubAdmin
        ? userDistrict
        : createFormData.district || "";
      setDistrict(initialDist);
      setZone("");
      setBuilding("");
      setFloor("");
      setLandmark("");
      setIsManualLocation(false);
      setShowLiveMap(true);
      setPinnedDetails(null);
    }

    wasOpenRef.current = isOpen;
  }, [
    isOpen,
    createFormData.name,
    createFormData.deviceEui,
    createFormData.district,
    isSubAdmin,
    userDistrict,
  ]);

  // Synchronize structured location and district with createFormData
  useEffect(() => {
    const finalDist = isSubAdmin ? userDistrict : district || undefined;

    if (isManualLocation) {
      setCreateFormData((prev) => ({
        ...prev,
        district: finalDist,
      }));
      return;
    }
    const parts: string[] = [];
    if (zone.trim()) parts.push(zone.trim());

    const bldParts: string[] = [];
    if (building.trim()) bldParts.push(building.trim());
    if (floor.trim()) bldParts.push(floor.trim());
    if (bldParts.length > 0) parts.push(bldParts.join(" - "));

    if (landmark.trim()) parts.push(`(${landmark.trim()})`);

    const composed = parts.join(" • ");
    setCreateFormData((prev) => ({
      ...prev,
      district: finalDist,
      locationName: composed,
    }));
  }, [
    zone,
    building,
    floor,
    landmark,
    isManualLocation,
    district,
    isSubAdmin,
    userDistrict,
    setCreateFormData,
  ]);

  if (!isOpen) return null;

  const handleClose = () => {
    onClose();
  };

  const markTouched = (field: string) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
  };

  // Adjust bin items when count changes
  const handleCountChange = (count: number) => {
    const safeCount = Math.max(1, Math.min(20, count));
    setBinCount(safeCount);

    setBinItems((prev) => {
      if (safeCount > prev.length) {
        const added: BatchCreateBinItem[] = Array.from(
          { length: safeCount - prev.length },
          (_, idx) => {
            const num = prev.length + idx + 1;
            const padded = num < 10 ? `0${num}` : `${num}`;
            return {
              name: namingPrefix ? `${namingPrefix.trim()}-${padded}` : "",
              deviceEui: "",
            };
          },
        );
        return [...prev, ...added];
      } else {
        return prev.slice(0, safeCount);
      }
    });
  };

  const handleApplyPrefix = () => {
    if (!namingPrefix.trim()) return;
    const prefix = namingPrefix.trim();
    setBinItems((prev) =>
      prev.map((item, idx) => {
        const num = idx + 1;
        const padded = num < 10 ? `0${num}` : `${num}`;
        return {
          ...item,
          name: `${prefix}-${padded}`,
        };
      }),
    );
  };

  const handleUpdateItem = (
    index: number,
    field: "name" | "deviceEui",
    val: string,
  ) => {
    setBinItems((prev) => {
      const next = [...prev];
      if (field === "deviceEui") {
        next[index] = {
          ...next[index],
          deviceEui: val.replace(/\s+/g, "").toUpperCase(),
        };
      } else {
        next[index] = { ...next[index], name: val };
      }
      return next;
    });

    // Also sync 1st item with createFormData for backward-compatibility
    if (index === 0) {
      if (field === "name") {
        setCreateFormData((prev) => ({ ...prev, name: val }));
      } else {
        setCreateFormData((prev) => ({
          ...prev,
          deviceEui: val.replace(/\s+/g, "").toUpperCase(),
        }));
      }
    }
  };

  const handleRemoveItem = (index: number) => {
    if (binItems.length <= 1) return;
    const updated = binItems.filter((_, idx) => idx !== index);
    setBinItems(updated);
    setBinCount(updated.length);
  };

  const handleAddItem = () => {
    if (binItems.length >= 20) return;
    const nextCount = binItems.length + 1;
    handleCountChange(nextCount);
  };

  // Validation
  const isOwnerValid = Boolean(
    createFormData.ownerId && createFormData.ownerId.length > 0,
  );
  const warnVal = Number(createFormData.warningThreshold ?? 80);
  const critVal = Number(createFormData.criticalThreshold ?? 90);
  const isThresholdValid =
    Number.isFinite(warnVal) &&
    Number.isFinite(critVal) &&
    warnVal >= 1 &&
    warnVal <= 99 &&
    critVal >= 2 &&
    critVal <= 100 &&
    warnVal < critVal;

  const validateAllItems = () => {
    const euiSet = new Set<string>();
    for (let i = 0; i < binItems.length; i++) {
      const item = binItems[i];
      const nameOk = Boolean(item.name && item.name.trim().length > 0);
      const cleanEui = (item.deviceEui || "").replace(/\s+/g, "").toUpperCase();
      const euiOk = Boolean(cleanEui && euiRegex.test(cleanEui));
      const notDuplicate = !euiSet.has(cleanEui);

      if (cleanEui) euiSet.add(cleanEui);
      if (!nameOk || !euiOk || !notDuplicate) {
        return false;
      }
    }
    return true;
  };

  // Submit Handler
  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    // Validate Owner & Thresholds
    if (!isOwnerValid || !isThresholdValid) {
      setTouched((prev) => ({
        ...prev,
        ownerId: true,
        warningThreshold: true,
        criticalThreshold: true,
      }));
      return;
    }

    // Touch all fields
    const touchedMap: Record<string, boolean> = {
      ownerId: true,
      warningThreshold: true,
      criticalThreshold: true,
    };
    binItems.forEach((_, idx) => {
      touchedMap[`name_${idx}`] = true;
      touchedMap[`eui_${idx}`] = true;
    });
    setTouched(touchedMap);

    if (!validateAllItems()) {
      setLocalError(
        "Please make sure all bin names and 16-hex Device EUIs are valid and not duplicated.",
      );
      return;
    }

    if (isSubAdmin && isOutOfJurisdiction) {
      setLocalError(
        `Cannot register smart bin: Pinned location is outside your assigned district jurisdiction (${userDistrict}).`,
      );
      return;
    }
    setLocalError(null);

    const finalDist = isSubAdmin
      ? userDistrict
      : district || createFormData.district || undefined;

    if (binCount === 1) {
      // Single Bin Submission
      setCreateFormData((prev) => ({
        ...prev,
        name: binItems[0].name.trim(),
        deviceEui: binItems[0].deviceEui.trim().toUpperCase(),
        district: finalDist,
      }));
      onSubmitSingle(e);
    } else {
      // Multiple Bins Submission
      if (onSubmitBatch) {
        try {
          const payload: BatchCreateBinPayload = {
            ownerId: createFormData.ownerId,
            items: binItems,
            district: finalDist,
            locationName: createFormData.locationName?.trim() || undefined,
            binDepthCm: Number(createFormData.binDepthCm) || 100,
            warningThreshold: warnVal,
            criticalThreshold: critVal,
            latitude: createFormData.latitude,
            longitude: createFormData.longitude,
          };
          await onSubmitBatch(payload, (current, total) => {
            setBatchProgress({ current, total });
          });
        } catch (err: any) {
          setLocalError(err.message || "Failed to register bins");
        }
      }
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 p-3 sm:p-4 backdrop-blur-xs animate-in fade-in duration-200">
      {/* Modal Card with constrained max-height and fixed layout */}
      <div className="relative flex max-h-[90vh] w-full max-w-xl md:max-w-2xl flex-col rounded-2xl border border-zinc-200/90 bg-white shadow-2xl transition-all dark:border-zinc-800 dark:bg-zinc-950 overflow-hidden">
        {/* Compact Modal Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-zinc-100 px-4 py-3 dark:border-zinc-800/80">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500/20 to-indigo-500/20 text-blue-600 dark:text-blue-400 ring-1 ring-blue-500/30">
              <Layers className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                Register Smart Bins
              </h3>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Configure telemetry node and assign to B2B organization.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close dialog"
            className="rounded-lg p-1 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form
          noValidate
          onSubmit={handleFormSubmit}
          className="flex flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {/* Error Banner */}
            {(formError || localError) && (
              <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50/90 p-2.5 text-xs text-rose-800 shadow-2xs dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 animate-in fade-in duration-150">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
                <div className="flex-1">
                  <span className="font-semibold">Notice: </span>
                  <span>{formError || localError}</span>
                </div>
              </div>
            )}

            {/* Progress Indicator */}
            {batchProgress && (
              <div className="rounded-xl border border-blue-200 bg-blue-50/80 p-2.5 text-xs text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-200">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-semibold text-[11px]">
                    Registering Bins ({batchProgress.current}/
                    {batchProgress.total})...
                  </span>
                  <span className="font-mono font-bold text-[11px]">
                    {Math.round(
                      (batchProgress.current / batchProgress.total) * 100,
                    )}
                    %
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-blue-200 dark:bg-blue-900">
                  <div
                    className="h-full bg-blue-600 transition-all duration-300"
                    style={{
                      width: `${(batchProgress.current / batchProgress.total) * 100}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {/* SECTION 1: OWNER SELECTION */}
            <div className="rounded-xl border border-zinc-100 bg-zinc-50/60 p-3 dark:border-zinc-800/60 dark:bg-zinc-900/40 space-y-1.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                    Assign B2B Owner <span className="text-rose-500">*</span>
                  </label>
                </div>
                <span className="text-[10px] text-zinc-400 dark:text-zinc-500">
                  Organization Account
                </span>
              </div>

              <OwnerSelectCombobox
                owners={owners}
                selectedOwnerId={createFormData.ownerId || ""}
                onSelect={(id) => {
                  setCreateFormData((prev) => ({ ...prev, ownerId: id }));
                  markTouched("ownerId");
                  const selectedOwner = owners.find((o) => o.id === id);
                  if (selectedOwner && !isSubAdmin && !district) {
                    const ownerDist =
                      selectedOwner.district ||
                      extractDistrictFromLocation(selectedOwner.location);
                    const matched =
                      matchKnownDistrict(ownerDist) ||
                      (ownerDist ? toCanonicalDistrictName(ownerDist) : null);
                    if (matched) {
                      setDistrict(matched);
                      if (
                        !(PHNOM_PENH_DISTRICTS as readonly string[]).includes(
                          matched,
                        )
                      ) {
                        setIsCustomDistrict(true);
                      }
                    }
                  }
                }}
                onBlur={() => markTouched("ownerId")}
                hasError={Boolean(touched.ownerId && !isOwnerValid)}
                placeholder="Search and select owner organization..."
              />
              {touched.ownerId && !isOwnerValid && (
                <p className="text-[10px] font-medium text-rose-500 dark:text-rose-400">
                  Please select an assigned owner organization.
                </p>
              )}
            </div>

            {/* SECTION 2: BIN HARDWARE & QUANTITY */}
            <div className="rounded-xl border border-zinc-100 bg-zinc-50/60 p-3 dark:border-zinc-800/60 dark:bg-zinc-900/40 space-y-2">
              <div className="flex items-center justify-between border-b border-zinc-200/50 pb-2 dark:border-zinc-800/60">
                <div className="flex items-center gap-1.5">
                  <Cpu className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                    Bin Hardware
                  </h4>
                </div>

                {/* Quantity Selector: 1, 2, 3, 5, 10 */}
                <div className="flex items-center gap-1">
                  <span className="text-[10px] text-zinc-500 dark:text-zinc-400 mr-0.5">
                    Count:
                  </span>
                  {[1, 2, 3, 5, 10].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => handleCountChange(num)}
                      className={`rounded-md px-2 py-0.5 text-[11px] font-bold transition-all ${
                        binCount === num
                          ? "bg-blue-600 text-white shadow-2xs"
                          : "bg-white text-zinc-700 border border-zinc-200/80 hover:bg-zinc-100 dark:bg-zinc-900 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
                      }`}
                    >
                      {num}
                    </button>
                  ))}
                  {binCount > 1 && (
                    <button
                      type="button"
                      onClick={() => setShowPrefixTool((prev) => !prev)}
                      className="ml-1 inline-flex items-center gap-1 rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-600 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300"
                      title="Auto-fill bin names with a prefix"
                    >
                      <Wand2 className="h-2.5 w-2.5" />
                      <span>Auto-Name</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Quick Auto-Naming Tool */}
              {binCount > 1 && showPrefixTool && (
                <div className="flex items-center gap-1.5 rounded-lg bg-white p-1.5 border border-indigo-200 dark:bg-zinc-900 dark:border-indigo-900/60 animate-in fade-in duration-150">
                  <Wand2 className="h-3.5 w-3.5 text-indigo-500 shrink-0 ml-1" />
                  <input
                    type="text"
                    value={namingPrefix}
                    onChange={(e) => setNamingPrefix(e.target.value)}
                    placeholder="Prefix (e.g. Bin-Sensok)"
                    className="flex-1 rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 text-xs text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-indigo-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                  />
                  <button
                    type="button"
                    onClick={handleApplyPrefix}
                    disabled={!namingPrefix.trim()}
                    className="rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
                  >
                    Apply
                  </button>
                </div>
              )}

              {/* Dynamic Bin Inputs - Fixed max height scroll so size remains stable */}
              <div
                className={`space-y-2 ${binCount > 1 ? "max-h-48 overflow-y-auto pr-1" : ""}`}
              >
                {binItems.map((item, idx) => {
                  const cleanEui = (item.deviceEui || "")
                    .replace(/\s+/g, "")
                    .toUpperCase();
                  const isEuiValid = Boolean(
                    cleanEui && euiRegex.test(cleanEui),
                  );
                  const isNameValid = Boolean(
                    item.name && item.name.trim().length > 0,
                  );

                  const isDuplicateEui =
                    cleanEui &&
                    binItems.filter(
                      (b, bIdx) =>
                        bIdx !== idx &&
                        (b.deviceEui || "")
                          .replace(/\s+/g, "")
                          .toUpperCase() === cleanEui,
                    ).length > 0;

                  const nameTouched = touched[`name_${idx}`];
                  const euiTouched = touched[`eui_${idx}`];

                  return (
                    <div
                      key={idx}
                      className={`rounded-lg transition-all ${
                        binCount > 1
                          ? "bg-white p-2 border border-zinc-200/80 dark:bg-zinc-900 dark:border-zinc-800"
                          : ""
                      }`}
                    >
                      {binCount > 1 && (
                        <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-zinc-100 dark:border-zinc-800">
                          <span className="flex items-center gap-1 text-[11px] font-bold text-zinc-700 dark:text-zinc-300">
                            <span className="flex h-4 w-4 items-center justify-center rounded bg-blue-100 text-[9px] font-bold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                              #{idx + 1}
                            </span>
                            Bin #{idx + 1}
                          </span>
                          {binItems.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveItem(idx)}
                              className="text-zinc-400 hover:text-rose-500 p-0.5 transition-colors"
                              title="Remove bin"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      )}

                      <div className="grid gap-2 sm:grid-cols-2">
                        {/* Bin Name */}
                        <div>
                          <label className="block text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
                            Bin Name <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="text"
                            required
                            placeholder={
                              binCount > 1
                                ? `Bin-Unit-0${idx + 1}`
                                : "e.g. Bin-HallA-01"
                            }
                            value={item.name}
                            onChange={(e) =>
                              handleUpdateItem(idx, "name", e.target.value)
                            }
                            onBlur={() => markTouched(`name_${idx}`)}
                            className={`mt-0.5 w-full rounded-lg border px-2.5 py-1.5 text-xs font-medium outline-none transition-all placeholder:text-zinc-400 dark:placeholder:text-zinc-500 ${
                              nameTouched && !isNameValid
                                ? "border-rose-500 bg-rose-50/50 text-rose-900 dark:border-rose-500 dark:bg-rose-950/30 dark:text-rose-100"
                                : "border-zinc-200 bg-white text-zinc-900 focus:border-blue-600 focus:ring-1 focus:ring-blue-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-blue-400"
                            }`}
                          />
                        </div>

                        {/* Device EUI */}
                        <div>
                          <div className="flex items-center justify-between">
                            <label className="block text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
                              Device EUI (16 HEX){" "}
                              <span className="text-rose-500">*</span>
                            </label>
                            <span
                              className={`text-[9px] font-mono px-1 rounded ${
                                cleanEui.length === 16 &&
                                isEuiValid &&
                                !isDuplicateEui
                                  ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
                                  : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
                              }`}
                            >
                              {cleanEui.length}/16
                            </span>
                          </div>
                          <input
                            type="text"
                            required
                            maxLength={16}
                            placeholder="70B3D57ED0001234"
                            value={item.deviceEui}
                            onChange={(e) =>
                              handleUpdateItem(idx, "deviceEui", e.target.value)
                            }
                            onBlur={() => markTouched(`eui_${idx}`)}
                            className={`mt-0.5 w-full rounded-lg border px-2.5 py-1.5 text-xs font-mono uppercase font-semibold tracking-wider outline-none transition-all placeholder:text-zinc-400 dark:placeholder:text-zinc-600 ${
                              (euiTouched && !isEuiValid) || isDuplicateEui
                                ? "border-rose-500 bg-rose-50/50 text-rose-900 dark:border-rose-500 dark:bg-rose-950/30 dark:text-rose-100"
                                : "border-zinc-200 bg-white text-zinc-900 focus:border-blue-600 focus:ring-1 focus:ring-blue-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-blue-400"
                            }`}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Quick + Add Bin Button */}
              {binCount > 1 && binItems.length < 20 && (
                <button
                  type="button"
                  onClick={handleAddItem}
                  className="inline-flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-zinc-300 py-1.5 text-[11px] font-semibold text-zinc-600 hover:border-blue-400 hover:bg-blue-50/50 hover:text-blue-600 dark:border-zinc-700 dark:text-zinc-400 dark:hover:border-blue-500 transition-all"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Bin #{binItems.length + 1}</span>
                </button>
              )}
            </div>

            {/* SECTION 3: LOCATION & PHYSICAL PLACEMENT */}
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
                  {createFormData.latitude && createFormData.longitude ? (
                    <span className="flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      Pinned ({createFormData.latitude.toFixed(4)},{" "}
                      {createFormData.longitude.toFixed(4)})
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
                    <div
                      className={`flex items-center justify-between gap-1.5 rounded-lg p-2 border text-xs animate-in fade-in duration-150 ${
                        isOutOfJurisdiction
                          ? "border-rose-300 bg-rose-50/95 text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
                          : "border-emerald-200/80 bg-emerald-50/80 text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-100"
                      }`}
                    >
                      <div className="flex items-start gap-1.5 min-w-0 mr-1.5">
                        {isOutOfJurisdiction ? (
                          <AlertTriangle className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                        ) : (
                          <MapPin className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <span
                            className={`text-[9px] uppercase font-bold tracking-wider block ${
                              isOutOfJurisdiction
                                ? "text-rose-700 dark:text-rose-300"
                                : "text-emerald-700 dark:text-emerald-300"
                            }`}
                          >
                            {isOutOfJurisdiction
                              ? `Address from Map Pin (Outside ${userDistrict}):`
                              : "Address from Map Pin:"}
                          </span>
                          <p className="text-xs font-semibold truncate">
                            {pinnedDetails.fullAddress}
                          </p>
                          {isOutOfJurisdiction && (
                            <p className="text-[10px] font-semibold text-rose-600 dark:text-rose-400 mt-0.5">
                              Pinned location is outside your assigned district
                              ({userDistrict}). Address cannot be filled.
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
                        className={`shrink-0 inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold transition-colors ${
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

                  {/* Municipal District Jurisdiction */}
                  <div className="rounded-lg border border-blue-100 bg-blue-50/40 p-2.5 dark:border-blue-900/40 dark:bg-blue-950/20">
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-1.5">
                        <Shield className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                          Municipal District Jurisdiction{" "}
                          <span className="text-rose-500">*</span>
                        </label>
                      </div>
                      {pinnedDetails?.district &&
                        district !==
                          matchKnownDistrict(pinnedDetails.district) &&
                        !isSubAdmin && (
                          <button
                            type="button"
                            onClick={() => {
                              const m = matchKnownDistrict(
                                pinnedDetails.district,
                              );
                              if (m) {
                                setDistrict(m);
                                setIsCustomDistrict(
                                  !(
                                    PHNOM_PENH_DISTRICTS as readonly string[]
                                  ).includes(m),
                                );
                              } else if (pinnedDetails.district) {
                                setDistrict(pinnedDetails.district);
                                setIsCustomDistrict(true);
                              }
                            }}
                            className="inline-flex items-center gap-0.5 text-[9px] font-bold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 transition-colors"
                            title="Auto-fill district from map pin"
                          >
                            <Sparkles className="h-2.5 w-2.5" />
                            <span>Use Pin: {pinnedDetails.district}</span>
                          </button>
                        )}
                    </div>

                    {isSubAdmin ? (
                      <div className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-100/80 px-2.5 py-1.5 text-xs font-semibold text-zinc-700 dark:border-zinc-800 dark:bg-zinc-800/80 dark:text-zinc-300">
                        <Lock className="h-3 w-3 text-zinc-400" />
                        <span>{userDistrict}</span>
                        <span className="text-[10px] font-normal text-zinc-500 dark:text-zinc-400">
                          (Sub-Admin Assigned Jurisdiction)
                        </span>
                      </div>
                    ) : isCustomDistrict ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={district}
                          onChange={(e) => setDistrict(e.target.value)}
                          placeholder="Enter Khan or District name..."
                          className="w-full rounded-lg border border-blue-500 bg-white px-2.5 py-1.5 text-xs font-semibold text-zinc-900 outline-none focus:border-blue-600 dark:border-blue-600 dark:bg-zinc-900 dark:text-zinc-100"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setIsCustomDistrict(false);
                            if (
                              !(
                                PHNOM_PENH_DISTRICTS as readonly string[]
                              ).includes(district)
                            ) {
                              setDistrict("");
                            }
                          }}
                          className="rounded-lg border border-zinc-200 bg-zinc-100 px-2 py-1.5 text-[10px] font-semibold text-zinc-600 hover:bg-zinc-200 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 whitespace-nowrap"
                        >
                          14 Khans List
                        </button>
                      </div>
                    ) : (
                      <select
                        value={
                          district &&
                          (PHNOM_PENH_DISTRICTS as readonly string[]).includes(
                            district,
                          )
                            ? district
                            : district
                              ? "__custom__"
                              : ""
                        }
                        onChange={(e) => {
                          if (e.target.value === "__custom__") {
                            setIsCustomDistrict(true);
                          } else {
                            setDistrict(e.target.value);
                          }
                        }}
                        className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-zinc-900 outline-none focus:border-blue-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                      >
                        <option value="">
                          Select District Jurisdiction (Phnom Penh)...
                        </option>
                        {PHNOM_PENH_DISTRICTS.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                        {district &&
                          !(PHNOM_PENH_DISTRICTS as readonly string[]).includes(
                            district,
                          ) && (
                            <option value="__custom__">
                              {district} (Custom / Other)
                            </option>
                          )}
                        <option value="__custom__">
                          + Other / Custom District...
                        </option>
                      </select>
                    )}
                    <p className="mt-1 text-[9px] text-zinc-500 dark:text-zinc-400">
                      Required for Sub-Admin district routing, alert filtering,
                      and telemetry counts.
                    </p>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2">
                    {/* Zone / Campus / Area */}
                    <div>
                      <div className="flex items-center justify-between">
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
                        placeholder="e.g. North Campus, Sector 1"
                        value={zone}
                        onChange={(e) => {
                          setZone(e.target.value);
                          if (!district && !isSubAdmin) {
                            const m = matchKnownDistrict(e.target.value);
                            if (m) setDistrict(m);
                          }
                        }}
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
                        {createFormData.locationName ? (
                          createFormData.locationName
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
                    value={createFormData.locationName || ""}
                    onChange={(e) =>
                      setCreateFormData((prev) => ({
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
                    latitude={createFormData.latitude}
                    longitude={createFormData.longitude}
                    restrictedDistrict={isSubAdmin ? userDistrict : undefined}
                    onChange={(details) => {
                      setPinnedDetails(details);
                      setCreateFormData((prev) => ({
                        ...prev,
                        latitude: details.latitude,
                        longitude: details.longitude,
                      }));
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
                      // Auto-fill Zone & District if currently empty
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
                      setCreateFormData((prev) => ({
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
                          Latitude (GPS)
                        </label>
                        <span className="text-[9px] text-zinc-400 font-mono">
                          DD
                        </span>
                      </div>
                      <input
                        type="number"
                        step="any"
                        placeholder="11.5564"
                        value={
                          createFormData.latitude !== undefined &&
                          createFormData.latitude !== null
                            ? createFormData.latitude
                            : ""
                        }
                        onChange={(e) => {
                          const val =
                            e.target.value === ""
                              ? undefined
                              : parseFloat(e.target.value);
                          setCreateFormData((prev) => ({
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
                          Longitude (GPS)
                        </label>
                        <span className="text-[9px] text-zinc-400 font-mono">
                          DD
                        </span>
                      </div>
                      <input
                        type="number"
                        step="any"
                        placeholder="104.9282"
                        value={
                          createFormData.longitude !== undefined &&
                          createFormData.longitude !== null
                            ? createFormData.longitude
                            : ""
                        }
                        onChange={(e) => {
                          const val =
                            e.target.value === ""
                              ? undefined
                              : parseFloat(e.target.value);
                          setCreateFormData((prev) => ({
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

            {/* SECTION 4: CALIBRATION & THRESHOLDS */}
            <div className="rounded-xl border border-zinc-100 bg-zinc-50/60 p-3 dark:border-zinc-800/60 dark:bg-zinc-900/40 space-y-2">
              <div className="flex items-center gap-1.5">
                <SlidersHorizontal className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                  Calibration & Alert Levels
                </h4>
              </div>

              <div className="grid gap-2 grid-cols-3">
                {/* Bin Depth */}
                <div>
                  <label className="block text-[10px] font-semibold text-zinc-600 dark:text-zinc-400">
                    Depth (cm)
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={500}
                    value={createFormData.binDepthCm ?? 100}
                    onChange={(e) =>
                      setCreateFormData((prev) => ({
                        ...prev,
                        binDepthCm: Number(e.target.value),
                      }))
                    }
                    className="mt-0.5 w-full rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-xs font-medium text-zinc-900 outline-none focus:border-blue-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                </div>

                {/* Warning Threshold */}
                <div>
                  <label className="block text-[10px] font-semibold text-zinc-600 dark:text-zinc-400">
                    Warning (%)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={99}
                    placeholder="80"
                    value={createFormData.warningThreshold ?? 80}
                    onChange={(e) =>
                      setCreateFormData((prev) => ({
                        ...prev,
                        warningThreshold: Number(e.target.value),
                      }))
                    }
                    className="mt-0.5 w-full rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-xs font-medium text-zinc-900 outline-none focus:border-blue-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                </div>

                {/* Critical Threshold */}
                <div>
                  <label className="block text-[10px] font-semibold text-zinc-600 dark:text-zinc-400">
                    Critical (%)
                  </label>
                  <input
                    type="number"
                    min={2}
                    max={100}
                    placeholder="90"
                    value={createFormData.criticalThreshold ?? 90}
                    onChange={(e) =>
                      setCreateFormData((prev) => ({
                        ...prev,
                        criticalThreshold: Number(e.target.value),
                      }))
                    }
                    className="mt-0.5 w-full rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-xs font-medium text-zinc-900 outline-none focus:border-blue-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                </div>
              </div>

              {/* Compact Visual Indicator */}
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

          {/* Fixed Modal Footer */}
          <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-zinc-100 bg-zinc-50/70 px-4 py-3 dark:border-zinc-800/80 dark:bg-zinc-900/40">
            <button
              type="button"
              onClick={handleClose}
              disabled={submitting}
              className="rounded-xl border border-zinc-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || isOutOfJurisdiction}
              title={
                isOutOfJurisdiction
                  ? `Cannot submit: Pinned location is outside your assigned district jurisdiction (${userDistrict})`
                  : undefined
              }
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition-all ${
                isOutOfJurisdiction
                  ? "bg-rose-600/80 cursor-not-allowed opacity-80"
                  : "bg-blue-600 hover:bg-blue-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
              }`}
            >
              {submitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>
                    {binCount > 1
                      ? batchProgress
                        ? `Registering (${batchProgress.current}/${batchProgress.total})...`
                        : "Registering Bins..."
                      : "Registering..."}
                  </span>
                </>
              ) : (
                <>
                  {binCount > 1 && <Boxes className="h-3.5 w-3.5" />}
                  <span>
                    {isOutOfJurisdiction
                      ? "Out of Jurisdiction"
                      : binCount > 1
                        ? `Register ${binCount} Bins`
                        : "Register Bin"}
                  </span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
