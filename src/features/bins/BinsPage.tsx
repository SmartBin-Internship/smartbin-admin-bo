"use client";

/* eslint-disable @typescript-eslint/no-explicit-any, react-hooks/set-state-in-effect -- Bin API errors have a legacy untyped shape, and data/filter effects intentionally synchronize the page's local state. */

import React, { useState, useEffect, useMemo, useCallback } from "react";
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

import BinSummaryKpis from "./BinSummaryKpis";
import BinFilterBar, { ViewMode } from "./BinFilterBar";
import BinDataTable from "./BinDataTable";
import BinPaginationFooter from "./BinPaginationFooter";
import BinModals from "./BinModals";
import { recomputeOperationalStatus } from "./binUtils";

export default function BinsPage() {
  // Data State
  const [bins, setBins] = useState<SmartBinRecord[]>([]);
  const [owners, setOwners] = useState<OwnerRecord[]>([]);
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

  // Load Bins, Stats & Owners
  const loadData = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setLoadError(null);

      const [fetchedBins, fetchedStats, fetchedOwners] = await Promise.all([
        fetchBinsApi(),
        fetchBinStatsApi().catch(() => null),
        fetchOwnersApi().catch(() => []),
      ]);

      setBins(fetchedBins);
      setOwners(fetchedOwners);
      setSelectedBinIds((prev) =>
        prev.filter((id) => fetchedBins.some((b) => b.id === id)),
      );

      if (fetchedStats) {
        setStats(fetchedStats);
      } else {
        // Fallback calculation
        setStats({
          total: fetchedBins.length,
          available: fetchedBins.filter(
            (b) => b.status?.status === BinStatusEnum.AVAILABLE,
          ).length,
          warning: fetchedBins.filter(
            (b) => b.status?.status === BinStatusEnum.WARNING,
          ).length,
          full: fetchedBins.filter(
            (b) => b.status?.status === BinStatusEnum.FULL,
          ).length,
          offline: fetchedBins.filter(
            (b) =>
              !b.status?.status || b.status.status === BinStatusEnum.OFFLINE,
          ).length,
          maintenance: fetchedBins.filter(
            (b) => b.status?.status === BinStatusEnum.MAINTENANCE,
          ).length,
        });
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
  }, []);

  useEffect(() => {
    let cancelled = false;

    Promise.allSettled([fetchBinsApi(), fetchOwnersApi()]).then(
      ([binsResult, ownersResult]) => {
        if (cancelled) return;

        if (ownersResult.status === "fulfilled") {
          setOwners(ownersResult.value);
        }

        if (binsResult.status === "fulfilled") {
          const fetchedBins = binsResult.value;
          setBins(fetchedBins);
          setLoadError(null);

          setStats({
            total: fetchedBins.length,
            available: fetchedBins.filter(
              (b) => b.status?.status === BinStatusEnum.AVAILABLE,
            ).length,
            warning: fetchedBins.filter(
              (b) => b.status?.status === BinStatusEnum.WARNING,
            ).length,
            full: fetchedBins.filter(
              (b) => b.status?.status === BinStatusEnum.FULL,
            ).length,
            offline: fetchedBins.filter(
              (b) =>
                !b.status?.status || b.status.status === BinStatusEnum.OFFLINE,
            ).length,
            maintenance: fetchedBins.filter(
              (b) => b.status?.status === BinStatusEnum.MAINTENANCE,
            ).length,
          });
        } else {
          const errMsg =
            binsResult.reason?.message ||
            "Failed to load smart bins telemetry. Please check server connection.";
          setLoadError(errMsg);
          showToast("Error loading bins: " + errMsg);
        }
        setLoading(false);
      },
    );

    return () => {
      cancelled = true;
    };
  }, []);

  // Unique Location List for Dropdown 2
  const locationsList = useMemo(() => {
    const set = new Set<string>();
    bins.forEach((b) => {
      if (b.locationName?.trim()) {
        set.add(b.locationName.trim());
      }
    });
    return Array.from(set).sort();
  }, [bins]);

  // Filter Logic
  const filteredBins = useMemo(() => {
    let result = bins;

    // Search filter
    if (searchTerm.trim()) {
      const q = searchTerm.trim().toLowerCase();
      result = result.filter((b) => {
        const nameMatch = b.name.toLowerCase().includes(q);
        const euiMatch = b.deviceEui.toLowerCase().includes(q);
        const locMatch = b.locationName?.toLowerCase().includes(q) ?? false;
        const ownerMatch = b.owner?.name.toLowerCase().includes(q) ?? false;
        const gatewayMatch =
          (b.gateway?.name.toLowerCase().includes(q) ||
            b.gateway?.eui.toLowerCase().includes(q)) ??
          false;
        const statusMatch = b.status?.status.toLowerCase().includes(q) ?? false;
        return (
          nameMatch ||
          euiMatch ||
          locMatch ||
          ownerMatch ||
          gatewayMatch ||
          statusMatch
        );
      });
    }

    // Status filter
    if (statusFilter !== "all") {
      if (statusFilter === "available") {
        result = result.filter(
          (b) => b.status?.status === BinStatusEnum.AVAILABLE,
        );
      } else if (statusFilter === "warning") {
        result = result.filter(
          (b) => b.status?.status === BinStatusEnum.WARNING,
        );
      } else if (statusFilter === "full") {
        result = result.filter((b) => b.status?.status === BinStatusEnum.FULL);
      } else if (statusFilter === "maintenance") {
        result = result.filter(
          (b) => b.status?.status === BinStatusEnum.MAINTENANCE,
        );
      } else if (statusFilter === "offline") {
        result = result.filter(
          (b) =>
            !b.status?.status || b.status?.status === BinStatusEnum.OFFLINE,
        );
      }
    }

    // Location filter
    if (locationFilter !== "all") {
      result = result.filter(
        (b) =>
          (b.locationName?.trim() || "Unassigned Location") === locationFilter,
      );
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

    return result;
  }, [bins, searchTerm, statusFilter, locationFilter, ownerFilter]);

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
      locationName: locationFilter !== "all" ? locationFilter : "",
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
    setSubmitting(true);

    try {
      const result = await createBinsBatchApi(payload, onProgress);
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
    setSelectedBin(bin);
    setFormError(null);
    setEditFormData({
      ownerId: bin.ownerId,
      deviceEui: bin.deviceEui,
      name: bin.name,
      locationName: bin.locationName || "",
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
    if (!editFormData.name?.trim())
      return setFormError("Bin Name is required.");

    setSubmitting(true);
    try {
      await updateBinApi(selectedBin.id, {
        name: editFormData.name.trim(),
        deviceEui: editFormData.deviceEui?.trim(),
        ownerId: editFormData.ownerId,
        locationName: editFormData.locationName
          ? editFormData.locationName.trim()
          : "",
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
    setSelectedBin(bin);
    setTargetOwnerId(bin.ownerId);
    setIsAssignModalOpen(true);
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBin || !targetOwnerId) return;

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
    setSelectedBin(bin);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!selectedBin) return;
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
    setSubmitting(true);
    try {
      const selectedBins = bins.filter((b) => selectedBinIds.includes(b.id));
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
    <div className="flex flex-col gap-3 sm:gap-4 p-3 sm:p-4 min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-50">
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
        locations={locationsList}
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
