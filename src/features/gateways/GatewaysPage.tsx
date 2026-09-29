"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  fetchGatewayStatsApi,
  fetchGatewaysApi,
  fetchGatewayByIdApi,
  createGatewayApi,
  updateGatewayApi,
  deleteGatewayApi,
  assignBinsToGatewayApi,
  unassignBinFromGatewayApi,
  updateGatewayStatusApi,
  GatewayRecord,
  GatewayStatsRecord,
  CreateGatewayPayload,
  UpdateGatewayPayload,
} from "@/services/gateway.service";
import { fetchBinsApi, SmartBinRecord } from "@/services/bin.service";
import {
  getStoredUser,
  isSubAdminRole,
  canManageGateways,
} from "@/services/auth.service";
import { isMatchingDistrict } from "@/utils/district.utils";

import GatewaySummaryKpis from "./GatewaySummaryKpis";
import GatewayFilterBar, { ViewMode } from "./GatewayFilterBar";
import GatewayDataTable from "./GatewayDataTable";
import GatewayCardsView from "./GatewayCardsView";
import GatewayDetailsDrawer from "./GatewayDetailsDrawer";
import {
  GatewayFormModal,
  AssignBinsModal,
  DeleteGatewayModal,
} from "./GatewayModals";
import { CheckCircle2, AlertTriangle, X } from "lucide-react";

export default function GatewaysPage() {
  // Current user role & jurisdiction
  const [currentUser] = useState(() => getStoredUser());
  const isSubAdmin = isSubAdminRole(currentUser?.role);
  const userDistrict = isSubAdmin ? currentUser?.district?.trim() || "" : "";
  const isNoDistrictSubAdmin = isSubAdmin && !userDistrict;
  const canManage =
    canManageGateways(currentUser?.role) && !isNoDistrictSubAdmin;

  // Granular check: Super Admins can manage any gateway; Sub-Admins require valid district matching
  const checkCanManageGateway = useCallback(
    (gateway?: GatewayRecord | null): boolean => {
      if (!canManage) return false;
      if (isSubAdmin) {
        if (!userDistrict) return false;
        if (
          gateway &&
          !isMatchingDistrict(
            userDistrict,
            gateway.district,
            gateway.locationName,
          )
        ) {
          return false;
        }
      }
      return true;
    },
    [canManage, isSubAdmin, userDistrict],
  );

  // Data states
  const [gateways, setGateways] = useState<GatewayRecord[]>([]);
  const [stats, setStats] = useState<GatewayStatsRecord>({
    total: 0,
    online: 0,
    offline: 0,
    totalConnectedBins: 0,
  });
  const [allBins, setAllBins] = useState<SmartBinRecord[]>([]);

  // UI / Loading states
  const [loading, setLoading] = useState(!isNoDistrictSubAdmin);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);

  // Filter states
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "online" | "offline"
  >("all");
  const [districtFilter, setDistrictFilter] = useState<string>("all");
  const [viewMode, setViewMode] = useState<ViewMode>("table");

  // Client-side fallback filter for Sub-Admin district (shows nothing if no district)
  const displayedGateways = useMemo(() => {
    if (isNoDistrictSubAdmin) return [];
    if (!isSubAdmin) return gateways;
    return gateways.filter((gw) =>
      isMatchingDistrict(userDistrict, gw.district, gw.locationName),
    );
  }, [gateways, isSubAdmin, userDistrict, isNoDistrictSubAdmin]);

  const displayedStats = useMemo(() => {
    if (isNoDistrictSubAdmin) {
      return { total: 0, online: 0, offline: 0, totalConnectedBins: 0 };
    }
    return stats;
  }, [isNoDistrictSubAdmin, stats]);

  // Selection & Drawer states
  const [selectedGateway, setSelectedGateway] = useState<GatewayRecord | null>(
    null,
  );
  const [selectedGatewayTab, setSelectedGatewayTab] = useState<
    "overview" | "bins" | "specs"
  >("overview");

  // Modal states
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  const [activeGateway, setActiveGateway] = useState<GatewayRecord | null>(
    null,
  );
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Toast notification helper
  const showToast = (
    message: string,
    type: "success" | "error" = "success",
  ) => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Keep ref of selected gateway id for background data sync
  const selectedGatewayIdRef = React.useRef<string | null>(null);
  useEffect(() => {
    selectedGatewayIdRef.current = selectedGateway?.id || null;
  }, [selectedGateway?.id]);

  // Fetch gateways and stats on search / filter changes
  useEffect(() => {
    let cancelled = false;

    if (isNoDistrictSubAdmin) {
      return;
    }

    const isOnlineParam =
      statusFilter === "online"
        ? true
        : statusFilter === "offline"
          ? false
          : undefined;

    const activeDistrict = isSubAdmin
      ? userDistrict
      : districtFilter !== "all"
        ? districtFilter
        : undefined;

    Promise.allSettled([
      fetchGatewayStatsApi(activeDistrict),
      fetchGatewaysApi({
        search: searchTerm,
        isOnline: isOnlineParam,
        district: activeDistrict,
      }),
    ])
      .then(([statsResult, gatewaysResult]) => {
        if (cancelled) return;

        if (statsResult.status === "fulfilled") {
          setStats(statsResult.value);
        }

        if (gatewaysResult.status === "fulfilled") {
          const gatewaysData = gatewaysResult.value;
          setGateways(gatewaysData);

          // Update selected gateway if open without triggering effect loops
          const currentSelectedId = selectedGatewayIdRef.current;
          if (currentSelectedId) {
            const updatedSelected = gatewaysData.find(
              (g) => g.id === currentSelectedId,
            );
            if (updatedSelected) {
              fetchGatewayByIdApi(updatedSelected.id)
                .then((fullGw) => {
                  if (!cancelled) {
                    setSelectedGateway((prev) =>
                      prev?.id === updatedSelected.id ? fullGw : prev,
                    );
                  }
                })
                .catch(() => {
                  if (!cancelled) {
                    setSelectedGateway((prev) =>
                      prev?.id === updatedSelected.id ? updatedSelected : prev,
                    );
                  }
                });
            }
          }
        } else {
          showToast(
            gatewaysResult.reason?.message ||
              "Failed to load gateway fleet data",
            "error",
          );
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          const msg =
            err instanceof Error
              ? err.message
              : "Failed to load gateway fleet data";
          showToast(msg, "error");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
          setRefreshing(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    searchTerm,
    statusFilter,
    districtFilter,
    isSubAdmin,
    userDistrict,
    isNoDistrictSubAdmin,
  ]);

  // Explicit refresh / reload triggered by user actions
  const loadData = useCallback(
    async (isManualRefresh = false) => {
      if (isManualRefresh) setRefreshing(true);
      else setLoading(true);

      if (isNoDistrictSubAdmin) {
        setGateways([]);
        setStats({ total: 0, online: 0, offline: 0, totalConnectedBins: 0 });
        setLoading(false);
        setRefreshing(false);
        return;
      }

      try {
        const isOnlineParam =
          statusFilter === "online"
            ? true
            : statusFilter === "offline"
              ? false
              : undefined;

        const activeDistrict = isSubAdmin
          ? userDistrict
          : districtFilter !== "all"
            ? districtFilter
            : undefined;

        const [statsResult, gatewaysResult] = await Promise.allSettled([
          fetchGatewayStatsApi(activeDistrict),
          fetchGatewaysApi({
            search: searchTerm,
            isOnline: isOnlineParam,
            district: activeDistrict,
          }),
        ]);

        if (statsResult.status === "fulfilled") {
          setStats(statsResult.value);
        }

        if (gatewaysResult.status === "fulfilled") {
          const gatewaysData = gatewaysResult.value;
          setGateways(gatewaysData);

          const currentSelectedId = selectedGatewayIdRef.current;
          if (currentSelectedId) {
            const updatedSelected = gatewaysData.find(
              (g) => g.id === currentSelectedId,
            );
            if (updatedSelected) {
              fetchGatewayByIdApi(updatedSelected.id)
                .then((fullGw) => {
                  setSelectedGateway((prev) =>
                    prev?.id === updatedSelected.id ? fullGw : prev,
                  );
                })
                .catch(() => {
                  setSelectedGateway((prev) =>
                    prev?.id === updatedSelected.id ? updatedSelected : prev,
                  );
                });
            }
          }
        } else {
          showToast(
            gatewaysResult.reason?.message ||
              "Failed to load gateway fleet data",
            "error",
          );
        }
      } catch (err: unknown) {
        const msg =
          err instanceof Error
            ? err.message
            : "Failed to load gateway fleet data";
        showToast(msg, "error");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [
      searchTerm,
      statusFilter,
      districtFilter,
      isSubAdmin,
      userDistrict,
      isNoDistrictSubAdmin,
    ],
  );

  // Periodic background live polling (every 20 seconds) for dynamic gateway online/offline updates
  useEffect(() => {
    if (isNoDistrictSubAdmin) return;

    const interval = setInterval(() => {
      const isOnlineParam =
        statusFilter === "online"
          ? true
          : statusFilter === "offline"
            ? false
            : undefined;

      const activeDistrict = isSubAdmin
        ? userDistrict
        : districtFilter !== "all"
          ? districtFilter
          : undefined;

      Promise.allSettled([
        fetchGatewayStatsApi(activeDistrict),
        fetchGatewaysApi({
          search: searchTerm,
          isOnline: isOnlineParam,
          district: activeDistrict,
        }),
      ])
        .then(([statsResult, gatewaysResult]) => {
          if (statsResult.status === "fulfilled") {
            setStats(statsResult.value);
          }

          if (gatewaysResult.status === "fulfilled") {
            const gatewaysData = gatewaysResult.value;
            setGateways(gatewaysData);

            const currentSelectedId = selectedGatewayIdRef.current;
            if (currentSelectedId) {
              const updated = gatewaysData.find(
                (g) => g.id === currentSelectedId,
              );
              if (updated) {
                fetchGatewayByIdApi(updated.id)
                  .then((fullGw) => {
                    setSelectedGateway((prev) =>
                      prev?.id === updated.id ? fullGw : prev,
                    );
                  })
                  .catch(() => {});
              }
            }
          }
        })
        .catch(() => {
          // Silent catch for background polling
        });
    }, 20000);

    return () => clearInterval(interval);
  }, [
    searchTerm,
    statusFilter,
    districtFilter,
    isSubAdmin,
    userDistrict,
    isNoDistrictSubAdmin,
  ]);

  // Load all bins when assign modal is opened
  const handleOpenAssignModal = async (gateway: GatewayRecord) => {
    if (!canManage || !checkCanManageGateway(gateway)) {
      showToast(
        isNoDistrictSubAdmin
          ? "Forbidden: Sub-Administrators without an assigned district cannot assign bins."
          : "Forbidden: You do not have permission to modify gateway infrastructure.",
        "error",
      );
      return;
    }
    setActiveGateway(gateway);
    setModalError(null);
    try {
      // Ensure we have latest full gateway with bins
      const fullGateway = await fetchGatewayByIdApi(gateway.id);
      setActiveGateway(fullGateway);
      const binsData = await fetchBinsApi(
        isSubAdmin && userDistrict ? { district: userDistrict } : undefined,
      );
      const scopedBins =
        isSubAdmin && userDistrict
          ? binsData.filter((b) =>
              isMatchingDistrict(userDistrict, b.district, b.locationName),
            )
          : isNoDistrictSubAdmin
            ? []
            : binsData;
      setAllBins(scopedBins);
      setIsAssignModalOpen(true);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to load smart bins list";
      showToast(msg, "error");
    }
  };

  // Open Details Drawer instantly without flashing loading state
  const handleSelectGateway = async (
    gateway: GatewayRecord,
    tab: "overview" | "bins" | "specs" = "overview",
  ) => {
    setSelectedGatewayTab(tab);
    // Set immediately for instantaneous UI response
    setSelectedGateway(gateway);
    try {
      const fullGateway = await fetchGatewayByIdApi(gateway.id);
      setSelectedGateway((prev) =>
        prev?.id === gateway.id ? fullGateway : prev,
      );
    } catch {
      // Keep basic gateway if fetch fails
    }
  };

  // Open Edit Modal
  const handleOpenEditModal = (gateway: GatewayRecord) => {
    if (!canManage || !checkCanManageGateway(gateway)) {
      showToast(
        isNoDistrictSubAdmin
          ? "Forbidden: Sub-Administrators without an assigned district cannot edit gateways."
          : "Forbidden: You do not have permission to modify gateway infrastructure.",
        "error",
      );
      return;
    }
    setActiveGateway(gateway);
    setModalError(null);
    setIsEditModalOpen(true);
  };

  // Open Delete Modal
  const handleOpenDeleteModal = (gateway: GatewayRecord) => {
    if (!canManage || !checkCanManageGateway(gateway)) {
      showToast(
        isNoDistrictSubAdmin
          ? "Forbidden: Sub-Administrators without an assigned district cannot delete gateways."
          : "Forbidden: You do not have permission to delete gateways.",
        "error",
      );
      return;
    }
    setActiveGateway(gateway);
    setIsDeleteModalOpen(true);
  };

  // Create Gateway Submit
  const handleCreateGateway = async (
    payload: CreateGatewayPayload | UpdateGatewayPayload,
  ) => {
    if (!canManage) {
      showToast(
        isNoDistrictSubAdmin
          ? "Forbidden: Sub-Administrators without an assigned district cannot register gateways."
          : "Forbidden: You do not have permission to register gateways.",
        "error",
      );
      return;
    }
    setSubmitting(true);
    setModalError(null);
    try {
      const newGateway = await createGatewayApi(
        payload as CreateGatewayPayload,
      );
      showToast(`Gateway "${newGateway.name}" registered successfully!`);
      setIsCreateModalOpen(false);
      await loadData(true);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to register gateway";
      setModalError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  // Edit Gateway Submit
  const handleUpdateGateway = async (
    payload: CreateGatewayPayload | UpdateGatewayPayload,
  ) => {
    if (!canManage || !checkCanManageGateway(activeGateway)) {
      showToast(
        isNoDistrictSubAdmin
          ? "Forbidden: Sub-Administrators without an assigned district cannot edit gateways."
          : "Forbidden: You do not have permission to edit gateways.",
        "error",
      );
      return;
    }
    if (!activeGateway) return;
    setSubmitting(true);
    setModalError(null);
    try {
      const updated = await updateGatewayApi(
        activeGateway.id,
        payload as UpdateGatewayPayload,
      );
      showToast(`Gateway "${updated.name}" updated successfully!`);
      setIsEditModalOpen(false);
      await loadData(true);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to update gateway";
      setModalError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  // Toggle Status
  const handleToggleStatus = async (gateway: GatewayRecord) => {
    if (!canManage || !checkCanManageGateway(gateway)) {
      showToast(
        isNoDistrictSubAdmin
          ? "Forbidden: Sub-Administrators without an assigned district cannot modify gateway status."
          : "Forbidden: You do not have permission to modify gateway status.",
        "error",
      );
      return;
    }
    try {
      const nextStatus = !gateway.isOnline;
      await updateGatewayStatusApi(gateway.id, nextStatus);
      showToast(
        `Gateway "${gateway.name}" marked as ${nextStatus ? "Online" : "Offline"}`,
      );
      await loadData(true);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to toggle status";
      showToast(msg, "error");
    }
  };

  // Assign Bins Submit
  const handleAssignBins = async (gatewayId: string, binIds: string[]) => {
    const targetGateway =
      activeGateway?.id === gatewayId
        ? activeGateway
        : gateways.find((g) => g.id === gatewayId);

    if (!canManage || !checkCanManageGateway(targetGateway)) {
      showToast(
        isNoDistrictSubAdmin
          ? "Forbidden: Sub-Administrators without an assigned district cannot assign bins."
          : "Forbidden: You do not have permission to assign bins to this gateway.",
        "error",
      );
      return;
    }

    if (isSubAdmin) {
      if (!userDistrict) {
        showToast(
          "Forbidden: Sub-Administrators without an assigned district cannot assign bins.",
          "error",
        );
        return;
      }

      // Re-validate every selected bin ID right before the API call
      const invalidBin = binIds
        .map((id) => allBins.find((b) => b.id === id))
        .find(
          (bin) =>
            !bin ||
            !isMatchingDistrict(userDistrict, bin.district, bin.locationName),
        );

      if (invalidBin !== undefined) {
        const errorMsg = `Forbidden: Cannot assign smart bins outside your assigned district jurisdiction (${userDistrict}).`;
        setModalError(errorMsg);
        showToast(errorMsg, "error");
        return;
      }
    }

    setSubmitting(true);
    setModalError(null);
    try {
      const originalBinIds =
        (activeGateway?.id === gatewayId && activeGateway?.bins
          ? activeGateway.bins.map((b) => b.id)
          : gateways.find((g) => g.id === gatewayId)?.bins?.map((b) => b.id)) ??
        [];

      const originalSet = new Set(originalBinIds);
      const selectedSet = new Set(binIds);

      const binsToAdd = binIds.filter((id) => !originalSet.has(id));
      const binsToRemove = originalBinIds.filter((id) => !selectedSet.has(id));

      // Validate that bins being newly assigned do not belong to another gateway
      const hasOtherGatewayBin = binsToAdd.some((id) => {
        const bin = allBins.find((b) => b.id === id);
        const binGwId = bin?.gatewayId || bin?.gateway?.id;
        return Boolean(binGwId && binGwId !== gatewayId);
      });

      if (hasOtherGatewayBin) {
        throw new Error(
          "Cannot assign smart bins that are already assigned to another gateway. Unassign them first.",
        );
      }

      if (binsToRemove.length > 0) {
        await Promise.all(
          binsToRemove.map((binId) =>
            unassignBinFromGatewayApi(gatewayId, binId),
          ),
        );
      }

      if (binsToAdd.length > 0) {
        await assignBinsToGatewayApi(gatewayId, binsToAdd);
      }

      showToast("SmartBins assigned to gateway successfully!");
      setIsAssignModalOpen(false);
      await loadData(true);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to assign smart bins";
      setModalError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  // Unassign Single Bin
  const handleUnassignBin = async (gatewayId: string, binId: string) => {
    const targetGateway =
      selectedGateway?.id === gatewayId
        ? selectedGateway
        : gateways.find((g) => g.id === gatewayId);

    if (!canManage || !checkCanManageGateway(targetGateway)) {
      showToast(
        isNoDistrictSubAdmin
          ? "Forbidden: Sub-Administrators without an assigned district cannot unassign bins."
          : "Forbidden: You do not have permission to modify this gateway.",
        "error",
      );
      return;
    }
    try {
      await unassignBinFromGatewayApi(gatewayId, binId);
      showToast("SmartBin unassigned from gateway.");
      await loadData(true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to unassign bin";
      showToast(msg, "error");
    }
  };

  // Delete Gateway Confirm
  const handleDeleteGateway = async (gatewayId: string) => {
    const targetGateway =
      activeGateway?.id === gatewayId
        ? activeGateway
        : gateways.find((g) => g.id === gatewayId);

    if (!canManage || !checkCanManageGateway(targetGateway)) {
      showToast(
        isNoDistrictSubAdmin
          ? "Forbidden: Sub-Administrators without an assigned district cannot delete gateways."
          : "Forbidden: You do not have permission to delete gateways.",
        "error",
      );
      return;
    }
    setSubmitting(true);
    try {
      await deleteGatewayApi(gatewayId);
      showToast("Gateway successfully removed.");
      setIsDeleteModalOpen(false);
      if (selectedGateway?.id === gatewayId) {
        setSelectedGateway(null);
      }
      await loadData(true);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to delete gateway";
      showToast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50/50 dark:bg-zinc-900 text-zinc-800 dark:text-zinc-100 flex flex-col">
      {/* Toast Banner */}
      {toast && (
        <div className="fixed top-4 right-4 z-50 animate-in fade-in slide-in-from-top-3 duration-200">
          <div
            className={`flex items-center gap-2.5 rounded-xl border p-4 shadow-xl text-xs font-medium ${
              toast.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
                : "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200"
            }`}
          >
            {toast.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
            )}
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="ml-2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex overflow-hidden">
        <main className="flex-1 p-6 overflow-y-auto space-y-6 min-w-0">
          {/* Header Title & Intro */}
          <div>
            <h1 className="text-2xl font-black tracking-tight text-zinc-900 dark:text-white">
              Gateway Fleet Management
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              Monitor, configure, and manage LoRaWAN gateways and connected
              SmartBin networks.
            </p>
          </div>

          {/* Sub-Admin Missing District Warning Banner */}
          {isNoDistrictSubAdmin && (
            <div
              role="alert"
              className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200 flex items-start gap-3 shadow-xs"
            >
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-bold">No District Jurisdiction Assigned</p>
                <p className="text-amber-800/90 dark:text-amber-300/90">
                  Your Sub-Administrator account does not have a designated
                  municipal district assigned. You cannot view, register, edit,
                  delete, or link any network gateways. Please contact a Super
                  Administrator to assign your jurisdiction.
                </p>
              </div>
            </div>
          )}

          {/* KPI Summary Cards */}
          <GatewaySummaryKpis
            stats={displayedStats}
            selectedStatusFilter={statusFilter}
            onSelectStatusFilter={setStatusFilter}
          />

          {/* Filter Bar */}
          <GatewayFilterBar
            searchTerm={searchTerm}
            onSearchChange={setSearchTerm}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            districtFilter={districtFilter}
            onDistrictFilterChange={setDistrictFilter}
            isSubAdmin={isSubAdmin}
            userDistrict={userDistrict}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            onRefresh={() => loadData(true)}
            onOpenCreateModal={() => {
              setActiveGateway(null);
              setModalError(null);
              setIsCreateModalOpen(true);
            }}
            refreshing={refreshing}
            canCreateGateway={canManage}
          />

          {/* View Container: Table or Grid Cards with smooth crossfade */}
          <div className="transition-all duration-200">
            {viewMode === "table" ? (
              <GatewayDataTable
                gateways={displayedGateways}
                loading={loading}
                selectedGatewayId={selectedGateway?.id}
                onSelectGateway={handleSelectGateway}
                onEditGateway={handleOpenEditModal}
                onManageBins={handleOpenAssignModal}
                onToggleStatus={handleToggleStatus}
                onDeleteGateway={handleOpenDeleteModal}
                canManage={checkCanManageGateway}
              />
            ) : (
              <GatewayCardsView
                gateways={displayedGateways}
                loading={loading}
                selectedGatewayId={selectedGateway?.id}
                onSelectGateway={handleSelectGateway}
                onEditGateway={handleOpenEditModal}
                onManageBins={handleOpenAssignModal}
                onToggleStatus={handleToggleStatus}
                onDeleteGateway={handleOpenDeleteModal}
                canManage={checkCanManageGateway}
              />
            )}
          </div>
        </main>

        {/* Details Drawer */}
        {selectedGateway && (
          <GatewayDetailsDrawer
            gateway={selectedGateway}
            initialTab={selectedGatewayTab}
            onClose={() => setSelectedGateway(null)}
            onEdit={handleOpenEditModal}
            onManageBins={handleOpenAssignModal}
            onToggleStatus={handleToggleStatus}
            onDelete={handleOpenDeleteModal}
            onUnassignBin={handleUnassignBin}
            canManage={checkCanManageGateway}
          />
        )}
      </div>

      {/* Register / Edit Modal */}
      <GatewayFormModal
        isOpen={isCreateModalOpen || isEditModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false);
          setIsEditModalOpen(false);
        }}
        onSubmit={isEditModalOpen ? handleUpdateGateway : handleCreateGateway}
        initialData={isEditModalOpen ? activeGateway : null}
        defaultDistrict={userDistrict}
        submitting={submitting}
        error={modalError}
      />

      {/* Assign Bins Modal */}
      <AssignBinsModal
        isOpen={isAssignModalOpen}
        gateway={activeGateway}
        allBins={allBins}
        onClose={() => setIsAssignModalOpen(false)}
        onAssign={handleAssignBins}
        submitting={submitting}
        error={modalError}
      />

      {/* Delete Gateway Modal */}
      <DeleteGatewayModal
        isOpen={isDeleteModalOpen}
        gateway={activeGateway}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleDeleteGateway}
        submitting={submitting}
      />
    </div>
  );
}
