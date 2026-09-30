"use client";

/* eslint-disable @typescript-eslint/no-explicit-any -- Bin API errors have a legacy untyped shape. */

import React, {
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef,
} from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { MapPin, RefreshCw, Plus, CheckCircle2 } from "lucide-react";

import {
  fetchBinsApi,
  fetchBinStatsApi,
  createBinApi,
  createBinsBatchApi,
  updateBinApi,
  updateBinStatusApi,
  assignBinOwnerApi,
  deleteBinApi,
  BinStatusEnum,
  SmartBinRecord,
  BinStatsRecord,
  CreateBinPayload,
  BatchCreateBinPayload,
  UpdateBinPayload,
} from "@/services/bin.service";
import { fetchOwnersApi, OwnerRecord } from "@/services/owner.service";
import { getStoredUser, isSubAdminRole } from "@/services/auth.service";
import {
  isMatchingDistrict,
  extractDistrictFromLocation,
  toCanonicalDistrictName,
  PHNOM_PENH_DISTRICTS,
} from "@/utils/district.utils";

import BinSummaryKpis from "./BinSummaryKpis";
import BinFilterBar, { ViewMode } from "./BinFilterBar";
import BinDataTable from "./BinDataTable";
import BinPaginationFooter from "./BinPaginationFooter";
import BinModals from "./BinModals";
import {
  recomputeOperationalStatus,
  deriveOperationalStatus,
} from "./binUtils";
import {
  websocketService,
  BinUpdatedPayload,
} from "@/services/websocket.service";

const BinFleetMapView = dynamic(() => import("./BinFleetMapView"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[400px] w-full items-center justify-center rounded-2xl border border-zinc-200 bg-white p-12 text-center dark:border-zinc-800 dark:bg-zinc-950">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent dark:border-blue-400 dark:border-t-transparent" />
      <span className="ml-3 text-sm font-medium text-zinc-600 dark:text-zinc-400">
        Loading SmartBin Fleet Map...
      </span>
    </div>
  ),
});

export default function BinsPage() {
  const router = useRouter();

  // Current User & District Jurisdiction State
  const [currentUser] = useState(() => getStoredUser());
  const isSubAdmin = isSubAdminRole(currentUser?.role);
  const userDistrict = isSubAdmin ? currentUser?.district?.trim() || "" : "";

  const isBinInDistrict = useCallback(
    (bin?: SmartBinRecord | null): boolean => {
      if (!bin) return false;
      if (!isSubAdmin || !userDistrict) return true;
      return isMatchingDistrict(userDistrict, bin.district, bin.locationName);
    },
    [isSubAdmin, userDistrict],
  );

  // Data State
  const [bins, setBins] = useState<SmartBinRecord[]>([]);
  const [owners, setOwners] = useState<OwnerRecord[]>([]);

  const handleLocateOnMap = (bin: SmartBinRecord) => {
    router.push(`/dashboard?binId=${bin.id}`);
  };
  const [stats, setStats] = useState<BinStatsRecord>({
    total: 0,
    available: 0,
    warning: 0,
    full: 0,
    offline: 0,
    maintenance: 0,
  });

  // UI State
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Pending WebSocket events buffered while the initial API load is in-flight.
  // Keyed by binId so only the latest event per bin is retained.
  const pendingSocketEvents = useRef<Map<string, BinUpdatedPayload>>(new Map());
  // True once the very first successful API load has settled (bins are in state).
  const binsLoadedRef = useRef(false);

  // Filter State
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [locationFilter, setLocationFilter] = useState("all");
  const [ownerFilter, setOwnerFilter] = useState("all");
  const [viewMode, setViewMode] = useState<ViewMode>("table");

  // Selection & Bulk Action State
  const [selectedBinIds, setSelectedBinIds] = useState<string[]>([]);

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);

  // Modal Visibility State
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isBulkDeleteModalOpen, setIsBulkDeleteModalOpen] = useState(false);

  // Modal Target State
  const [selectedBin, setSelectedBin] = useState<SmartBinRecord | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Form Payloads
  const [createFormData, setCreateFormData] = useState<CreateBinPayload>({
    ownerId: "",
    deviceEui: "",
    name: "",
    locationName: "",
    binDepthCm: 100,
    warningThreshold: 80,
    criticalThreshold: 90,
  });

  const [editFormData, setEditFormData] = useState<UpdateBinPayload>({
    ownerId: "",
    deviceEui: "",
    name: "",
    locationName: "",
    binDepthCm: 100,
    warningThreshold: 80,
    criticalThreshold: 90,
  });

  const [targetStatus, setTargetStatus] = useState<BinStatusEnum>(
    BinStatusEnum.AVAILABLE,
  );
  const [targetOwnerId, setTargetOwnerId] = useState<string>("");

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const computeStatsFromBins = useCallback(
    (binList: SmartBinRecord[]): BinStatsRecord => {
      return {
        total: binList.length,
        available: binList.filter(
          (b) => deriveOperationalStatus(b) === BinStatusEnum.AVAILABLE,
        ).length,
        warning: binList.filter(
          (b) => deriveOperationalStatus(b) === BinStatusEnum.WARNING,
        ).length,
        full: binList.filter(
          (b) => deriveOperationalStatus(b) === BinStatusEnum.FULL,
        ).length,
        offline: binList.filter(
          (b) => deriveOperationalStatus(b) === BinStatusEnum.OFFLINE,
        ).length,
        maintenance: binList.filter(
          (b) => deriveOperationalStatus(b) === BinStatusEnum.MAINTENANCE,
        ).length,
      };
    },
    [],
  );

  // Load Bins, Stats & Owners
  const loadData = useCallback(
    async (isRefresh = false) => {
      try {
        if (isRefresh) setRefreshing(true);
        else setLoading(true);
        setLoadError(null);

        const [fetchedBins, fetchedStats, fetchedOwners] = await Promise.all([
          fetchBinsApi(userDistrict ? { district: userDistrict } : undefined),
          fetchBinStatsApi(userDistrict || undefined).catch(() => null),
          fetchOwnersApi().catch(() => []),
        ]);

        const effectiveBins =
          isSubAdmin && userDistrict
            ? fetchedBins.filter((b) =>
                isMatchingDistrict(userDistrict, b.district, b.locationName),
              )
            : fetchedBins;

        // Merge any queued socket events using recordedAt so newer
        // telemetry always wins over a stale HTTP snapshot.
        const queued = pendingSocketEvents.current;
        const mergedBins = effectiveBins.map((bin) => {
          const evt = queued.get(bin.id);
          if (!evt) return bin;
          const evtTime = evt.recordedAt
            ? new Date(evt.recordedAt).getTime()
            : Infinity;
          const binTime = bin.status?.recordedAt
            ? new Date(bin.status.recordedAt).getTime()
            : 0;
          if (evtTime >= binTime) {
            return {
              ...bin,
              status: {
                ...(bin.status ?? {
                  id: `status-${bin.id}`,
                  binId: bin.id,
                  fillLevelPct: 0,
                  status: BinStatusEnum.AVAILABLE,
                  recordedAt: null,
                  batteryPct: null,
                  rssi: null,
                  snr: null,
                  lastCollectedAt: null,
                }),
                fillLevelPct:
                  typeof evt.fillLevelPct === "number"
                    ? evt.fillLevelPct
                    : (bin.status?.fillLevelPct ?? 0),
                batteryPct:
                  evt.batteryPct !== undefined && evt.batteryPct !== null
                    ? evt.batteryPct
                    : bin.status?.batteryPct,
                status: evt.status as BinStatusEnum,
                recordedAt: evt.recordedAt || new Date().toISOString(),
              },
            };
          }
          return bin;
        });
        queued.clear();
        binsLoadedRef.current = true;

        setBins(mergedBins);
        setOwners(fetchedOwners);
        setSelectedBinIds((prev) =>
          prev.filter((id) => mergedBins.some((b) => b.id === id)),
        );

        if (fetchedStats && !isSubAdmin) {
          setStats(fetchedStats);
        } else {
          setStats(computeStatsFromBins(effectiveBins));
        }
      } catch (err: any) {
        console.error("Failed to load bins data:", err);
        const errMsg =
          err.message ||
          "Failed to load smart bins telemetry. Please check server connection.";
        setLoadError(errMsg);
        showToast("Error loading bins: " + errMsg);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isSubAdmin, userDistrict, computeStatsFromBins],
  );

  useEffect(() => {
    let cancelled = false;

    Promise.allSettled([
      fetchBinsApi(userDistrict ? { district: userDistrict } : undefined),
      fetchOwnersApi(),
    ]).then(([binsResult, ownersResult]) => {
      if (cancelled) return;

      if (ownersResult.status === "fulfilled") {
        setOwners(ownersResult.value);
      }

      if (binsResult.status === "fulfilled") {
        const rawBins = binsResult.value;
        const fetchedBins =
          isSubAdmin && userDistrict
            ? rawBins.filter((b) =>
                isMatchingDistrict(userDistrict, b.district, b.locationName),
              )
            : rawBins;

        // Merge any queued socket events so newer telemetry wins.
        const queued = pendingSocketEvents.current;
        const mergedBins = fetchedBins.map((bin) => {
          const evt = queued.get(bin.id);
          if (!evt) return bin;
          const evtTime = evt.recordedAt
            ? new Date(evt.recordedAt).getTime()
            : Infinity;
          const binTime = bin.status?.recordedAt
            ? new Date(bin.status.recordedAt).getTime()
            : 0;
          if (evtTime >= binTime) {
            return {
              ...bin,
              status: {
                ...(bin.status ?? {
                  id: `status-${bin.id}`,
                  binId: bin.id,
                  fillLevelPct: 0,
                  status: BinStatusEnum.AVAILABLE,
                  recordedAt: null,
                  batteryPct: null,
                  rssi: null,
                  snr: null,
                  lastCollectedAt: null,
                }),
                fillLevelPct:
                  typeof evt.fillLevelPct === "number"
                    ? evt.fillLevelPct
                    : (bin.status?.fillLevelPct ?? 0),
                batteryPct:
                  evt.batteryPct !== undefined && evt.batteryPct !== null
                    ? evt.batteryPct
                    : bin.status?.batteryPct,
                status: evt.status as BinStatusEnum,
                recordedAt: evt.recordedAt || new Date().toISOString(),
              },
            };
          }
          return bin;
        });
        queued.clear();
        binsLoadedRef.current = true;

        setBins(mergedBins);
        setLoadError(null);
        setStats(computeStatsFromBins(mergedBins));
      } else {
        const errMsg =
          binsResult.reason?.message ||
          "Failed to load smart bins telemetry. Please check server connection.";
        setLoadError(errMsg);
        showToast("Error loading bins: " + errMsg);
      }
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [isSubAdmin, userDistrict, computeStatsFromBins]);

  // Real-time WebSocket synchronization for bin status & telemetry.
  // Events arriving before the initial load are queued by binId and flushed
  // after the API snapshot is committed.  During subsequent reloads the same
  // queue absorbs events so the pending setBins call cannot overwrite fresher
  // socket telemetry.
  useEffect(() => {
    const unsubscribe = websocketService.on(
      "bin:updated",
      (payload: BinUpdatedPayload) => {
        if (!payload?.binId) return;

        // Buffer events that arrive before the initial API snapshot is ready.
        if (!binsLoadedRef.current) {
          pendingSocketEvents.current.set(payload.binId, payload);
          return;
        }

        setBins((prev) => {
          const existing = prev.find((b) => b.id === payload.binId);
          if (!existing) return prev;

          // Newer-wins: ignore stale events that pre-date the current record.
          const evtTime = payload.recordedAt
            ? new Date(payload.recordedAt).getTime()
            : Infinity;
          const curTime = existing.status?.recordedAt
            ? new Date(existing.status.recordedAt).getTime()
            : 0;
          if (evtTime < curTime) return prev;

          const updated = prev.map((b) => {
            if (b.id !== payload.binId) return b;
            return {
              ...b,
              status: {
                ...(b.status ?? {
                  id: `status-${payload.binId}`,
                  binId: payload.binId,
                  fillLevelPct: 0,
                  status: BinStatusEnum.AVAILABLE,
                  recordedAt: null,
                  batteryPct: null,
                  rssi: null,
                  snr: null,
                  lastCollectedAt: null,
                }),
                binId: payload.binId,
                fillLevelPct:
                  typeof payload.fillLevelPct === "number"
                    ? payload.fillLevelPct
                    : (b.status?.fillLevelPct ?? 0),
                batteryPct:
                  payload.batteryPct !== undefined &&
                  payload.batteryPct !== null
                    ? payload.batteryPct
                    : b.status?.batteryPct,
                status: payload.status as BinStatusEnum,
                recordedAt: payload.recordedAt || new Date().toISOString(),
              },
            };
          });

          setStats(computeStatsFromBins(updated));
          return updated;
        });
      },
    );

    return () => {
      unsubscribe();
    };
  }, [computeStatsFromBins]);

  // Automatic periodic ticker to re-evaluate staleness transitions (15m warning, 30m offline)
  useEffect(() => {
    const timer = setInterval(() => {
      setBins((prev) => {
        if (prev.length === 0) return prev;
        setStats(computeStatsFromBins(prev));
        return [...prev];
      });
    }, 15000);

    return () => clearInterval(timer);
  }, [computeStatsFromBins]);

  // Unique District List for Dropdown (Phnom Penh Municipal Districts)
  const districtsList = useMemo(() => {
    if (isSubAdmin && userDistrict) {
      return [userDistrict];
    }
    const list: string[] = [...PHNOM_PENH_DISTRICTS];
    bins.forEach((b) => {
      const d =
        b.district?.trim() || extractDistrictFromLocation(b.locationName);
      if (d) {
        const canonical = toCanonicalDistrictName(d);
        const match = canonical || d;
        if (!list.includes(match)) {
          list.push(match);
        }
      }
    });
    if (
      bins.some(
        (b) => !b.district && !extractDistrictFromLocation(b.locationName),
      )
    ) {
      list.push("Unassigned");
    }
    return list;
  }, [bins, isSubAdmin, userDistrict]);

  // Filter Logic
  const filteredBins = useMemo(() => {
    let result = bins;

    // Search filter
    if (searchTerm.trim()) {
      const q = searchTerm.trim().toLowerCase();
      result = result.filter((b) => {
        const opStatus = deriveOperationalStatus(b);
        const nameMatch = b.name.toLowerCase().includes(q);
        const euiMatch = b.deviceEui.toLowerCase().includes(q);
        const locMatch = b.locationName?.toLowerCase().includes(q) ?? false;
        const districtMatch = b.district?.toLowerCase().includes(q) ?? false;
        const ownerMatch = b.owner?.name.toLowerCase().includes(q) ?? false;
        const gatewayMatch =
          (b.gateway?.name.toLowerCase().includes(q) ||
            b.gateway?.eui.toLowerCase().includes(q)) ??
          false;
        const statusMatch = opStatus.toLowerCase().includes(q);
        return (
          nameMatch ||
          euiMatch ||
          locMatch ||
          districtMatch ||
          ownerMatch ||
          gatewayMatch ||
          statusMatch
        );
      });
    }

    // Status filter
    if (statusFilter !== "all") {
      result = result.filter((b) => {
        const opStatus = deriveOperationalStatus(b);
        if (statusFilter === "available")
          return opStatus === BinStatusEnum.AVAILABLE;
        if (statusFilter === "warning")
          return opStatus === BinStatusEnum.WARNING;
        if (statusFilter === "full") return opStatus === BinStatusEnum.FULL;
        if (statusFilter === "maintenance")
          return opStatus === BinStatusEnum.MAINTENANCE;
        if (statusFilter === "offline")
          return opStatus === BinStatusEnum.OFFLINE;
        return true;
      });
    }

    // District filter (Phnom Penh)
    if (locationFilter !== "all") {
      if (locationFilter === "Unassigned") {
        result = result.filter(
          (b) => !b.district && !extractDistrictFromLocation(b.locationName),
        );
      } else {
        result = result.filter((b) =>
          isMatchingDistrict(locationFilter, b.district, b.locationName),
        );
      }
    }

    // Owner filter
    if (ownerFilter !== "all") {
      if (ownerFilter === "unassigned") {
        result = result.filter((b) => !b.ownerId && !b.owner);
      } else {
        result = result.filter(
          (b) => b.ownerId === ownerFilter || b.owner?.id === ownerFilter,
        );
      }
    }

    // Sub-Admin district scoping
    if (isSubAdmin && userDistrict) {
      result = result.filter((b) =>
        isMatchingDistrict(userDistrict, b.district),
      );
    }

    return result;
  }, [
    bins,
    searchTerm,
    statusFilter,
    locationFilter,
    ownerFilter,
    isSubAdmin,
    userDistrict,
  ]);

  // Adjust pagination and selection when filters change during render
  const [prevFilters, setPrevFilters] = useState({
    searchTerm,
    statusFilter,
    locationFilter,
    ownerFilter,
  });
  if (
    prevFilters.searchTerm !== searchTerm ||
    prevFilters.statusFilter !== statusFilter ||
    prevFilters.locationFilter !== locationFilter ||
    prevFilters.ownerFilter !== ownerFilter
  ) {
    setPrevFilters({
      searchTerm,
      statusFilter,
      locationFilter,
      ownerFilter,
    });
    setCurrentPage(1);
    setSelectedBinIds([]);
  }

  const maxPage = Math.max(1, Math.ceil(filteredBins.length / pageSize));
  const safePage = Math.min(currentPage, maxPage);

  // Paginated Subset
  const paginatedBins = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredBins.slice(start, start + pageSize);
  }, [filteredBins, safePage, pageSize]);

  // Selection handlers
  const handleToggleSelectAll = () => {
    const currentPageIds = paginatedBins.map((b) => b.id);
    const allSelectedOnPage = currentPageIds.every((id) =>
      selectedBinIds.includes(id),
    );

    if (allSelectedOnPage) {
      // Unselect page IDs
      setSelectedBinIds((prev) =>
        prev.filter((id) => !currentPageIds.includes(id)),
      );
    } else {
      // Select all page IDs
      setSelectedBinIds((prev) =>
        Array.from(new Set([...prev, ...currentPageIds])),
      );
    }
  };

  const handleToggleSelectBin = (id: string) => {
    setSelectedBinIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleClearSelection = () => {
    setSelectedBinIds([]);
  };

  // ---------------------------------------------------------------------------
  // Action Modals & Submissions
  // ---------------------------------------------------------------------------

  // 1. Create Bin
  const handleOpenCreateModal = () => {
    setFormError(null);
    setCreateFormData({
      ownerId: "",
      deviceEui: "",
      name: "",
      locationName: "",
      district:
        locationFilter !== "all" && locationFilter !== "Unassigned"
          ? locationFilter
          : isSubAdmin
            ? userDistrict
            : "",
      latitude: undefined,
      longitude: undefined,
      binDepthCm: 100,
      warningThreshold: 80,
      criticalThreshold: 90,
    });
    setIsCreateModalOpen(true);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const name = createFormData.name.trim();
    if (!name) return setFormError("Bin Name is required.");

    const rawEui = createFormData.deviceEui.replace(/\s+/g, "").toUpperCase();
    if (!rawEui) return setFormError("Device EUI is required.");
    if (!/^[0-9A-F]{16}$/.test(rawEui)) {
      return setFormError(
        "Device EUI must be a 16-character hexadecimal string (0-9, A-F).",
      );
    }

    if (!createFormData.ownerId)
      return setFormError("Owner selection is required.");

    if (isSubAdmin && !userDistrict) {
      return setFormError(
        "Forbidden: Sub-Admin account has no assigned district.",
      );
    }

    const selectedOwner = owners.find((o) => o.id === createFormData.ownerId);
    const rawDistrict =
      userDistrict ||
      createFormData.district ||
      extractDistrictFromLocation(createFormData.locationName) ||
      selectedOwner?.district ||
      extractDistrictFromLocation(selectedOwner?.location);
    const finalDistrict = rawDistrict
      ? toCanonicalDistrictName(rawDistrict) || rawDistrict
      : "";

    if (
      isSubAdmin &&
      finalDistrict &&
      !isMatchingDistrict(
        userDistrict,
        finalDistrict,
        createFormData.locationName,
      )
    ) {
      return setFormError(
        `Forbidden: You can only register bins in your assigned district (${userDistrict}).`,
      );
    }

    const warningThreshold = Number(createFormData.warningThreshold ?? 80);
    const criticalThreshold = Number(createFormData.criticalThreshold ?? 90);
    if (warningThreshold >= criticalThreshold) {
      return setFormError(
        "Warning threshold must be strictly less than Critical threshold.",
      );
    }

    const latitude =
      createFormData.latitude !== undefined &&
      createFormData.latitude !== null &&
      !isNaN(Number(createFormData.latitude))
        ? Number(createFormData.latitude)
        : undefined;

    const longitude =
      createFormData.longitude !== undefined &&
      createFormData.longitude !== null &&
      !isNaN(Number(createFormData.longitude))
        ? Number(createFormData.longitude)
        : undefined;

    setSubmitting(true);
    try {
      await createBinApi({
        ...createFormData,
        name,
        deviceEui: rawEui,
        district: finalDistrict,
        locationName: createFormData.locationName?.trim() || undefined,
        latitude,
        longitude,
        binDepthCm: Number(createFormData.binDepthCm) || 100,
        warningThreshold,
        criticalThreshold,
      });
      showToast(`Smart Bin "${name}" successfully registered!`);
      setIsCreateModalOpen(false);
      await loadData(true);
    } catch (err: any) {
      setFormError(err.message || "Failed to create bin");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateBatchSubmit = async (
    payload: BatchCreateBinPayload,
    onProgress: (current: number, total: number) => void,
  ) => {
    setFormError(null);
    if (isSubAdmin && !userDistrict) {
      setFormError("Forbidden: Sub-Admin account has no assigned district.");
      throw new Error("Forbidden: Sub-Admin account has no assigned district.");
    }
    setSubmitting(true);

    try {
      const selectedOwner = owners.find((o) => o.id === payload.ownerId);
      const rawDerivedDistrict =
        isSubAdmin && userDistrict
          ? userDistrict
          : payload.district ||
            extractDistrictFromLocation(payload.locationName) ||
            selectedOwner?.district ||
            extractDistrictFromLocation(selectedOwner?.location);
      const derivedDistrict = rawDerivedDistrict
        ? toCanonicalDistrictName(rawDerivedDistrict) || rawDerivedDistrict
        : undefined;

      const finalPayload = { ...payload, district: derivedDistrict };
      const result = await createBinsBatchApi(finalPayload, onProgress);
      if (result.failed.length === 0) {
        showToast(
          `Successfully registered all ${result.successful.length} smart bins!`,
        );
        setIsCreateModalOpen(false);
        await loadData(true);
      } else if (result.successful.length > 0) {
        showToast(
          `Registered ${result.successful.length} bins (${result.failed.length} failed)`,
        );
        setIsCreateModalOpen(false);
        await loadData(true);
      } else {
        const firstError =
          result.failed[0]?.error || "Failed to register batch";
        setFormError(firstError);
      }
      return result;
    } catch (err: any) {
      setFormError(err.message || "Failed to register batch");
      throw err;
    } finally {
      setSubmitting(false);
    }
  };

  // 2. Edit Bin
  const handleOpenEditModal = (bin: SmartBinRecord) => {
    if (isSubAdmin && !isBinInDistrict(bin)) {
      showToast(
        "Access Denied: You cannot modify bins outside your assigned district.",
      );
      return;
    }
    setSelectedBin(bin);
    setFormError(null);
    setEditFormData({
      ownerId: bin.ownerId,
      deviceEui: bin.deviceEui,
      name: bin.name,
      locationName: bin.locationName || "",
      district: bin.district || "",
      latitude:
        bin.latitude !== undefined && bin.latitude !== null
          ? Number(bin.latitude)
          : undefined,
      longitude:
        bin.longitude !== undefined && bin.longitude !== null
          ? Number(bin.longitude)
          : undefined,
      binDepthCm: bin.binDepthCm,
      warningThreshold: bin.warningThreshold,
      criticalThreshold: bin.criticalThreshold,
    });
    setIsEditModalOpen(true);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBin) return;
    setFormError(null);

    if (isSubAdmin && !isBinInDistrict(selectedBin)) {
      return setFormError(
        "Access Denied: You cannot modify bins outside your assigned district.",
      );
    }
    if (
      isSubAdmin &&
      editFormData.district &&
      userDistrict &&
      !isMatchingDistrict(
        userDistrict,
        editFormData.district,
        editFormData.locationName,
      )
    ) {
      return setFormError(
        `Forbidden: You cannot transfer bins outside your district (${userDistrict}).`,
      );
    }

    if (!editFormData.name?.trim())
      return setFormError("Bin Name is required.");

    const selectedOwner = owners.find((o) => o.id === editFormData.ownerId);
    const rawDerivedDistrict =
      isSubAdmin && userDistrict
        ? userDistrict
        : editFormData.district ||
          extractDistrictFromLocation(editFormData.locationName) ||
          selectedOwner?.district ||
          extractDistrictFromLocation(selectedOwner?.location);
    const derivedDistrict = rawDerivedDistrict
      ? toCanonicalDistrictName(rawDerivedDistrict) || rawDerivedDistrict
      : undefined;

    setSubmitting(true);
    try {
      await updateBinApi(selectedBin.id, {
        name: editFormData.name.trim(),
        deviceEui: editFormData.deviceEui?.trim(),
        ownerId: editFormData.ownerId,
        district: derivedDistrict,
        locationName: editFormData.locationName
          ? editFormData.locationName.trim()
          : "",
        latitude:
          editFormData.latitude !== undefined &&
          editFormData.latitude !== null &&
          !isNaN(Number(editFormData.latitude))
            ? Number(editFormData.latitude)
            : undefined,
        longitude:
          editFormData.longitude !== undefined &&
          editFormData.longitude !== null &&
          !isNaN(Number(editFormData.longitude))
            ? Number(editFormData.longitude)
            : undefined,
        binDepthCm: Number(editFormData.binDepthCm),
        warningThreshold: Number(editFormData.warningThreshold),
        criticalThreshold: Number(editFormData.criticalThreshold),
      });
      showToast(`Bin "${editFormData.name}" configuration updated.`);
      setIsEditModalOpen(false);
      setSelectedBin(null);
      await loadData(true);
    } catch (err: any) {
      setFormError(err.message || "Failed to update bin");
    } finally {
      setSubmitting(false);
    }
  };

  // 3. View Details
  const handleOpenViewModal = (bin: SmartBinRecord) => {
    setSelectedBin(bin);
    setIsViewModalOpen(true);
  };

  // 4. Assign Owner
  const handleOpenAssignModal = (bin: SmartBinRecord) => {
    if (isSubAdmin && !isBinInDistrict(bin)) {
      showToast(
        "Access Denied: You cannot assign owners to bins outside your district.",
      );
      return;
    }
    setSelectedBin(bin);
    setTargetOwnerId(bin.ownerId);
    setIsAssignModalOpen(true);
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBin || !targetOwnerId) return;

    if (isSubAdmin && !isBinInDistrict(selectedBin)) {
      showToast(
        "Access Denied: You cannot assign owners to bins outside your district.",
      );
      return;
    }

    setSubmitting(true);
    try {
      await assignBinOwnerApi(selectedBin.id, targetOwnerId);
      const newOwner = owners.find((o) => o.id === targetOwnerId);
      showToast(
        `Bin "${selectedBin.name}" assigned to owner ${newOwner?.name || targetOwnerId}`,
      );
      setIsAssignModalOpen(false);
      setSelectedBin(null);
      await loadData(true);
    } catch (err: any) {
      showToast(`Failed to assign owner: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  // 5. Toggle Status / Maintenance
  const _handleOpenStatusModal = (bin: SmartBinRecord) => {
    setSelectedBin(bin);
    const initialStatus =
      bin.status?.status === BinStatusEnum.MAINTENANCE
        ? recomputeOperationalStatus(bin)
        : bin.status?.status || BinStatusEnum.AVAILABLE;
    setTargetStatus(initialStatus);
    setIsStatusModalOpen(true);
  };

  const handleToggleMaintenanceMode = async (bin: SmartBinRecord) => {
    if (isSubAdmin && !isBinInDistrict(bin)) {
      showToast(
        "Access Denied: You cannot change status for bins outside your district.",
      );
      return;
    }
    const isMaint = bin.status?.status === BinStatusEnum.MAINTENANCE;
    const newStatus = isMaint
      ? recomputeOperationalStatus(bin)
      : BinStatusEnum.MAINTENANCE;
    try {
      await updateBinStatusApi(bin.id, newStatus);
      showToast(
        `Bin "${bin.name}" ${
          newStatus === BinStatusEnum.MAINTENANCE
            ? "placed in Maintenance mode"
            : `restored to ${newStatus.toUpperCase()} mode based on fill telemetry`
        }`,
      );
      await loadData(true);
    } catch (err: any) {
      showToast(`Status update failed: ${err.message}`);
    }
  };

  const handleStatusSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBin) return;

    if (isSubAdmin && !isBinInDistrict(selectedBin)) {
      showToast(
        "Access Denied: You cannot update status for bins outside your district.",
      );
      return;
    }

    setSubmitting(true);
    try {
      await updateBinStatusApi(selectedBin.id, targetStatus);
      showToast(`Bin status updated to "${targetStatus.toUpperCase()}"`);
      setIsStatusModalOpen(false);
      setSelectedBin(null);
      await loadData(true);
    } catch (err: any) {
      showToast(`Failed to update status: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  // 6. Delete Bin
  const handleOpenDeleteModal = (bin: SmartBinRecord) => {
    if (isSubAdmin && !isBinInDistrict(bin)) {
      showToast("Access Denied: You cannot delete bins outside your district.");
      return;
    }
    setSelectedBin(bin);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!selectedBin) return;
    if (isSubAdmin && !isBinInDistrict(selectedBin)) {
      showToast("Access Denied: You cannot delete bins outside your district.");
      return;
    }
    setSubmitting(true);
    try {
      await deleteBinApi(selectedBin.id);
      showToast(`Smart Bin "${selectedBin.name}" deleted.`);
      setIsDeleteModalOpen(false);
      setSelectedBin(null);
      setSelectedBinIds((prev) => prev.filter((id) => id !== selectedBin.id));
      await loadData(true);
    } catch (err: any) {
      showToast(`Failed to delete bin: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  // 7. Bulk Maintenance & Delete
  const handleBulkToggleMaintenance = async () => {
    if (selectedBinIds.length === 0) return;
    const selectedBins = bins.filter((b) => selectedBinIds.includes(b.id));

    if (isSubAdmin && userDistrict) {
      const outOfDistrictBins = selectedBins.filter((b) => !isBinInDistrict(b));
      if (outOfDistrictBins.length > 0) {
        showToast(
          "Access Denied: Selected bins include bins outside your district.",
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      const allInMaintenance = selectedBins.every(
        (b) => b.status?.status === BinStatusEnum.MAINTENANCE,
      );

      const results = await Promise.allSettled(
        selectedBins.map((bin) => {
          const targetStatus = allInMaintenance
            ? recomputeOperationalStatus(bin)
            : BinStatusEnum.MAINTENANCE;
          return updateBinStatusApi(bin.id, targetStatus).then(() => bin.id);
        }),
      );

      const successfulIds: string[] = [];
      const failedIds: string[] = [];

      results.forEach((res, idx) => {
        if (res.status === "fulfilled") {
          successfulIds.push(res.value);
        } else {
          failedIds.push(selectedBins[idx].id);
        }
      });

      if (failedIds.length === 0) {
        showToast(
          allInMaintenance
            ? `Restored ${successfulIds.length} bin(s) from Maintenance Mode based on fill telemetry.`
            : `Set ${successfulIds.length} bin(s) to Maintenance Mode.`,
        );
        setSelectedBinIds([]);
      } else if (successfulIds.length > 0) {
        showToast(
          `${allInMaintenance ? "Restored" : "Set"} ${successfulIds.length} bin(s). ${failedIds.length} failed.`,
        );
        setSelectedBinIds(failedIds);
      } else {
        showToast(
          `Bulk status update failed for all ${failedIds.length} selected bin(s).`,
        );
      }
    } catch (err: any) {
      showToast(`Bulk status change error: ${err.message}`);
    } finally {
      await loadData(true);
      setSubmitting(false);
    }
  };

  const handleConfirmBulkDelete = async () => {
    if (selectedBinIds.length === 0) return;
    const selectedBins = bins.filter((b) => selectedBinIds.includes(b.id));

    if (isSubAdmin && userDistrict) {
      const outOfDistrictBins = selectedBins.filter((b) => !isBinInDistrict(b));
      if (outOfDistrictBins.length > 0) {
        showToast("Access Denied: Cannot delete bins outside your district.");
        return;
      }
    }

    setSubmitting(true);
    try {
      const results = await Promise.allSettled(
        selectedBinIds.map((id) => deleteBinApi(id).then(() => id)),
      );

      const successfulIds: string[] = [];
      const failedIds: string[] = [];

      results.forEach((res, idx) => {
        if (res.status === "fulfilled") {
          successfulIds.push(res.value);
        } else {
          failedIds.push(selectedBinIds[idx]);
        }
      });

      if (failedIds.length === 0) {
        showToast(
          `Successfully deleted ${successfulIds.length} selected bin(s).`,
        );
        setSelectedBinIds([]);
        setIsBulkDeleteModalOpen(false);
      } else if (successfulIds.length > 0) {
        showToast(
          `Partially deleted ${successfulIds.length} bin(s). ${failedIds.length} bin(s) failed.`,
        );
        setSelectedBinIds(failedIds);
        setIsBulkDeleteModalOpen(false);
      } else {
        showToast(
          `Bulk delete failed for all ${failedIds.length} selected bin(s).`,
        );
      }
    } catch (err: any) {
      showToast(`Bulk delete failed: ${err.message}`);
    } finally {
      await loadData(true);
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 w-full text-zinc-900 dark:text-zinc-50 pb-8">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-[100] flex items-center gap-3 rounded-2xl bg-zinc-900 px-4 py-3 text-sm font-medium text-white shadow-2xl dark:bg-white dark:text-zinc-900 animate-in fade-in slide-in-from-bottom-3 duration-200">
          <CheckCircle2 className="h-5 w-5 text-emerald-400 dark:text-emerald-600 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Main Page Top Header - Compact High-Density Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-zinc-200 bg-white p-3.5 sm:p-4 shadow-xs dark:border-zinc-800 dark:bg-zinc-950">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-600 dark:bg-blue-950/40 dark:text-blue-400">
              <MapPin className="h-3 w-3" />
              Live Operations
            </span>
            <h1 className="text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
              Bins Management
            </h1>
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Monitor real-time telemetry, operational states, and owner
            assignments across zones.
          </p>
        </div>

        {/* Action Header Buttons */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => loadData(true)}
            disabled={refreshing || loading}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 shadow-2xs hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 disabled:opacity-50 transition-colors"
            title="Refresh telemetry"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? "animate-spin text-blue-500" : ""}`}
            />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleOpenCreateModal}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 active:scale-[0.98] transition-all"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Register Bin</span>
          </button>
        </div>
      </div>

      {/* Sub-Admin District Jurisdiction Banner */}
      {isSubAdmin && userDistrict && (
        <div className="flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs font-semibold text-sky-800 dark:border-sky-900/40 dark:bg-sky-950/30 dark:text-sky-300">
          <MapPin className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
          <span>
            District Jurisdiction: <strong>{userDistrict}</strong> — Smart Bin
            registry, operational statuses, and telemetry are strictly scoped to
            your assigned district.
          </span>
        </div>
      )}

      {/* Requirement 1.2: Horizontal KPI Summary Strip */}
      <BinSummaryKpis
        stats={stats}
        selectedStatusFilter={statusFilter}
        onSelectStatusFilter={(st) => setStatusFilter(st)}
      />

      {/* Requirement 1.3: Full-width Filter & Search Bar */}
      <BinFilterBar
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        locationFilter={locationFilter}
        onLocationFilterChange={setLocationFilter}
        ownerFilter={ownerFilter}
        onOwnerFilterChange={setOwnerFilter}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        locations={districtsList}
        owners={owners}
        onResetFilters={() => {
          setSearchTerm("");
          setStatusFilter("all");
          setLocationFilter("all");
          setOwnerFilter("all");
        }}
        totalFilteredCount={filteredBins.length}
        totalCount={bins.length}
      />

      {/* View Modes */}
      {viewMode === "map" ? (
        <BinFleetMapView
          bins={filteredBins}
          onViewDetails={handleOpenViewModal}
          onEdit={handleOpenEditModal}
          onLocateOnMap={handleLocateOnMap}
        />
      ) : (
        <>
          {/* Requirement 2: Enterprise High-Density Admin Data Table */}
          <BinDataTable
            bins={paginatedBins}
            loading={loading}
            loadError={loadError}
            onRetry={() => loadData()}
            viewMode={viewMode}
            selectedBinIds={selectedBinIds}
            onToggleSelectAll={handleToggleSelectAll}
            onToggleSelectBin={handleToggleSelectBin}
            onClearSelection={handleClearSelection}
            onBulkToggleMaintenance={handleBulkToggleMaintenance}
            onBulkDelete={() => setIsBulkDeleteModalOpen(true)}
            onViewDetails={handleOpenViewModal}
            onEdit={handleOpenEditModal}
            onAssignOwner={handleOpenAssignModal}
            onToggleMaintenance={handleToggleMaintenanceMode}
            onDelete={handleOpenDeleteModal}
            onRegisterClick={handleOpenCreateModal}
            onLocateOnMap={handleLocateOnMap}
          />

          {/* Requirement 3: Bottom Pagination Footer */}
          {!loading && !loadError && filteredBins.length > 0 && (
            <BinPaginationFooter
              currentPage={currentPage}
              pageSize={pageSize}
              totalItems={filteredBins.length}
              onPageChange={setCurrentPage}
              onPageSizeChange={(newSize) => {
                setPageSize(newSize);
                setCurrentPage(1);
              }}
            />
          )}
        </>
      )}

      {/* Requirement 4: Modal Components */}
      <BinModals
        isCreateOpen={isCreateModalOpen}
        isEditOpen={isEditModalOpen}
        isViewOpen={isViewModalOpen}
        isAssignOpen={isAssignModalOpen}
        isStatusOpen={isStatusModalOpen}
        isDeleteOpen={isDeleteModalOpen}
        isBulkDeleteOpen={isBulkDeleteModalOpen}
        selectedBin={selectedBin}
        selectedCount={selectedBinIds.length}
        onCloseCreate={() => setIsCreateModalOpen(false)}
        onCloseEdit={() => setIsEditModalOpen(false)}
        onCloseView={() => setIsViewModalOpen(false)}
        onCloseAssign={() => setIsAssignModalOpen(false)}
        onCloseStatus={() => setIsStatusModalOpen(false)}
        onCloseDelete={() => setIsDeleteModalOpen(false)}
        onCloseBulkDelete={() => setIsBulkDeleteModalOpen(false)}
        createFormData={createFormData}
        setCreateFormData={setCreateFormData}
        onCreateSubmit={handleCreateSubmit}
        onCreateBatchSubmit={handleCreateBatchSubmit}
        editFormData={editFormData}
        setEditFormData={setEditFormData}
        onEditSubmit={handleEditSubmit}
        targetOwnerId={targetOwnerId}
        setTargetOwnerId={setTargetOwnerId}
        onAssignSubmit={handleAssignSubmit}
        targetStatus={targetStatus}
        setTargetStatus={setTargetStatus}
        onStatusSubmit={handleStatusSubmit}
        onConfirmDelete={handleConfirmDelete}
        onConfirmBulkDelete={handleConfirmBulkDelete}
        owners={owners}
        submitting={submitting}
        formError={formError}
      />
    </div>
  );
}
