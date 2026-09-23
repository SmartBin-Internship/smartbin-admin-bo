"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import dynamic from "next/dynamic";
import {
  AlertItem,
  AlertStats,
  AlertSeverity,
  AlertStatus,
  AlertSourceType,
  AlertTimeRangePreset,
  calculateAlertStats,
  applyClientFilter,
  fetchAllAlertsApi,
  acknowledgeAlertApi,
  acknowledgeAlertsBatchApi,
  resolveAlertApi,
  resolveAlertsBatchApi,
  toggleAlertMaintenanceApi,
} from "@/services/alert.service";
import {
  getStoredUser,
  isAdminRole,
  isSubAdminRole,
} from "@/services/auth.service";
import { isMatchingDistrict } from "@/utils/district.utils";

import AlertSummaryKpis from "./AlertSummaryKpis";
import AlertFilterBar from "./AlertFilterBar";
import AlertDataTable from "./AlertDataTable";
import AlertDetailsDrawer from "./AlertDetailsDrawer";
import IncidentStatusSummaryCard from "./IncidentStatusSummaryCard";
import { ResolveAlertModal } from "./AlertModals";
import DismissedAlertsModal from "./DismissedAlertsModal";
import {
  CheckCircle2,
  AlertTriangle,
  X,
  ShieldAlert,
  RefreshCw,
  WifiOff,
  MapPin,
} from "lucide-react";
import {
  loadScopedDismissedAlertIds,
  saveScopedDismissedAlert,
  clearScopedDismissedAlerts,
  restoreScopedDismissedAlert,
  getScopedDismissedRecords,
} from "./alertDismissal.utils";

// Dynamically import Leaflet Map to ensure SSR safety
const GeospatialAlertMap = dynamic(() => import("./GeospatialAlertMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full min-h-[380px] bg-zinc-100 dark:bg-zinc-900 rounded-2xl flex items-center justify-center animate-pulse border border-zinc-200 dark:border-zinc-800">
      <div className="flex flex-col items-center gap-2 text-zinc-400">
        <ShieldAlert className="w-6 h-6 animate-spin text-blue-500" />
        <span className="text-xs font-semibold">
          Loading OpenStreetMap Live Telemetry...
        </span>
      </div>
    </div>
  ),
});

function deduplicateAlerts(list: AlertItem[]): AlertItem[] {
  const seen = new Set<string>();
  return list.filter((item) => {
    if (!item?.id) return false;
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

export default function AlertsPage() {
  // Current user role
  const [currentUser, setCurrentUser] = useState(() => getStoredUser());

  useEffect(() => {
    const handleAuthChange = () => {
      setCurrentUser(getStoredUser());
    };
    window.addEventListener("auth-change", handleAuthChange);
    window.addEventListener("storage", handleAuthChange);
    return () => {
      window.removeEventListener("auth-change", handleAuthChange);
      window.removeEventListener("storage", handleAuthChange);
    };
  }, []);

  const isSubAdmin = isSubAdminRole(currentUser?.role);
  const userDistrict = isSubAdmin
    ? currentUser?.district || undefined
    : undefined;

  const canManage =
    !currentUser?.role ||
    isAdminRole(currentUser?.role) ||
    isSubAdmin ||
    currentUser?.role?.toUpperCase() === "OWNER" ||
    currentUser?.role?.toUpperCase() === "SUPER_ADMIN";

  const canManageAlert = useCallback(
    (alert?: AlertItem | null): boolean => {
      if (!alert) return false;
      if (!currentUser?.role) return true;
      const roleUpper = currentUser.role.toUpperCase();
      if (roleUpper === "SUPER_ADMIN" || roleUpper === "ADMIN") {
        return true;
      }
      if (isSubAdminRole(currentUser.role)) {
        if (!currentUser.district) return false;
        return isMatchingDistrict(
          currentUser.district,
          alert.district,
          alert.locationName,
        );
      }
      if (roleUpper === "OWNER") {
        return true;
      }
      return false;
    },
    [currentUser],
  );

  // Data states
  const [rawAlerts, setRawAlerts] = useState<AlertItem[]>([]);
  const [hasSucceededOnce, setHasSucceededOnce] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Current user account scope key
  const currentAccountKey = `${currentUser?.id || currentUser?.email || "anon"}:${currentUser?.district || "all"}`;
  const [prevAccountKey, setPrevAccountKey] = useState(currentAccountKey);

  // Dismissed alerts – scoped by authenticated user and tenant/district with 24h expiry
  const [dismissedAlertIds, setDismissedAlertIds] = useState<Set<string>>(
    () => {
      const user = getStoredUser();
      return loadScopedDismissedAlertIds(
        user?.id || user?.email,
        user?.district,
      );
    },
  );

  // Reset or reload dismissed alerts whenever the active account or district changes
  if (prevAccountKey !== currentAccountKey) {
    setPrevAccountKey(currentAccountKey);
    const userIdentifier = currentUser?.id || currentUser?.email || null;
    const scopedIds = userIdentifier
      ? loadScopedDismissedAlertIds(userIdentifier, currentUser?.district)
      : new Set<string>();
    setDismissedAlertIds(scopedIds);
  }

  // UI / Loading states
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);

  // Filter states
  const [searchTerm, setSearchTerm] = useState("");
  const [severityFilter, setSeverityFilter] = useState<AlertSeverity | "all">(
    "all",
  );
  const [statusFilter, setStatusFilter] = useState<AlertStatus | "all">("all");
  const [sourceTypeFilter, setSourceTypeFilter] = useState<
    AlertSourceType | "all"
  >("all");
  const [timeRangeFilter, setTimeRangeFilter] =
    useState<AlertTimeRangePreset>("30d");
  const [customStartDate, setCustomStartDate] = useState<string>("");
  const [customEndDate, setCustomEndDate] = useState<string>("");

  // Selection & Drawer states
  const [selectedAlert, setSelectedAlert] = useState<AlertItem | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Modal states
  const [isResolveModalOpen, setIsResolveModalOpen] = useState(false);
  const [isDismissedModalOpen, setIsDismissedModalOpen] = useState(false);

  const [activeAlertForModal, setActiveAlertForModal] =
    useState<AlertItem | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Toast notification helper
  const showToast = (
    message: string,
    type: "success" | "error" = "success",
  ) => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Main fetch function
  const loadData = useCallback(async (isManualRefresh = false) => {
    if (isManualRefresh) setRefreshing(true);

    try {
      const alertsRes = await fetchAllAlertsApi();
      const list = Array.isArray(alertsRes) ? alertsRes : [];
      setRawAlerts(deduplicateAlerts(list));
      setFetchError(null);
      setHasSucceededOnce(true);

      // Sync active drawer alert without stale closure
      setSelectedAlert((prev) => {
        if (!prev) return null;
        return list.find((a) => a.id === prev.id) ?? prev;
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to load alert data";
      setFetchError(msg);
      showToast(msg, "error");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Fetch on initial mount
  useEffect(() => {
    let isCancelled = false;
    fetchAllAlertsApi()
      .then((alertsRes) => {
        if (isCancelled) return;
        const list = Array.isArray(alertsRes) ? alertsRes : [];
        setRawAlerts(deduplicateAlerts(list));
        setFetchError(null);
        setHasSucceededOnce(true);
      })
      .catch((err: unknown) => {
        if (isCancelled) return;
        const msg =
          err instanceof Error ? err.message : "Failed to load alert data";
        setFetchError(msg);
        showToast(msg, "error");
      })
      .finally(() => {
        if (!isCancelled) setLoading(false);
      });

    return () => {
      isCancelled = true;
    };
  }, []);

  // Periodic background live polling (every 25 seconds)
  useEffect(() => {
    const interval = setInterval(() => {
      fetchAllAlertsApi()
        .then((alertsRes) => {
          const list = Array.isArray(alertsRes) ? alertsRes : [];
          setRawAlerts(deduplicateAlerts(list));
          setFetchError(null);
          setHasSucceededOnce(true);
          setSelectedAlert((prev) => {
            if (!prev) return null;
            return list.find((a) => a.id === prev.id) ?? prev;
          });
        })
        .catch((err) => {
          console.warn("Failed to poll live alerts in background:", err);
          const msg =
            err instanceof Error
              ? err.message
              : "Lost real-time connection to alert service";
          setFetchError(msg);
        });
    }, 25000);

    const handleAlertsUpdated = () => {
      fetchAllAlertsApi()
        .then((alertsRes) => {
          const list = Array.isArray(alertsRes) ? alertsRes : [];
          setRawAlerts(deduplicateAlerts(list));
          setFetchError(null);
          setHasSucceededOnce(true);
        })
        .catch(() => {});
    };

    window.addEventListener("smartbin-alert-updated", handleAlertsUpdated);
    window.addEventListener("focus", handleAlertsUpdated);

    return () => {
      clearInterval(interval);
      window.removeEventListener("smartbin-alert-updated", handleAlertsUpdated);
      window.removeEventListener("focus", handleAlertsUpdated);
    };
  }, []);

  // Action: Dismiss alert from view (scoped to authenticated user and tenant/district with 24h expiry)
  const handleDismissAlert = useCallback(
    (alert: AlertItem) => {
      const userIdentifier = currentUser?.id || currentUser?.email || null;
      const next = saveScopedDismissedAlert(
        alert.id,
        userIdentifier,
        currentUser?.district,
      );
      setDismissedAlertIds(next);
      // Also close drawer if this alert is currently selected
      setSelectedAlert((prev) => (prev?.id === alert.id ? null : prev));
      showToast(`Alert "${alert.title}" dismissed from view.`);
    },
    [currentUser?.id, currentUser?.email, currentUser?.district],
  );

  // In-product restore mechanism: Restore an individual dismissed alert
  const handleRestoreOneAlert = useCallback(
    (alertId: string, alertTitle: string) => {
      const userIdentifier = currentUser?.id || currentUser?.email || null;
      const remaining = restoreScopedDismissedAlert(
        alertId,
        userIdentifier,
        currentUser?.district,
      );
      setDismissedAlertIds(remaining);
      showToast(`Alert "${alertTitle}" restored to active view.`, "success");
      if (remaining.size === 0) {
        setIsDismissedModalOpen(false);
      }
    },
    [currentUser?.id, currentUser?.email, currentUser?.district],
  );

  // In-product restore mechanism: Restore all dismissed alerts for this account
  const handleRestoreAllDismissed = useCallback(() => {
    const count = dismissedAlertIds.size;
    if (count === 0) return;
    const userIdentifier = currentUser?.id || currentUser?.email || null;
    clearScopedDismissedAlerts(userIdentifier, currentUser?.district);
    setDismissedAlertIds(new Set());
    setIsDismissedModalOpen(false);
    showToast(
      `Restored ${count} dismissed alert${count > 1 ? "s" : ""} to active view.`,
      "success",
    );
  }, [
    currentUser?.id,
    currentUser?.email,
    currentUser?.district,
    dismissedAlertIds.size,
  ]);

  // Dismissed items with telemetry / location info for the review modal
  const dismissedAlertEntries = useMemo(() => {
    const userIdentifier = currentUser?.id || currentUser?.email || null;
    const records = getScopedDismissedRecords(
      userIdentifier,
      currentUser?.district,
    );

    return Array.from(dismissedAlertIds).map((id) => {
      const known = rawAlerts.find((a) => a.id === id);
      return {
        id,
        title: known?.title || `Alert #${id.slice(-6)}`,
        severity: known?.severity || "INFO",
        source: known?.source || known?.subSource,
        locationName: known?.locationName,
        district: known?.district,
        dismissedAt: records[id],
      };
    });
  }, [
    dismissedAlertIds,
    rawAlerts,
    currentUser?.id,
    currentUser?.email,
    currentUser?.district,
  ]);

  // Scope alerts by district when currentUser is a SUB_ADMIN, and strip dismissed IDs
  const scopedRawAlerts = useMemo(() => {
    const withoutDismissed = rawAlerts.filter(
      (a) => !dismissedAlertIds.has(a.id),
    );
    if (isSubAdmin) {
      // Unassigned sub-admin has no valid jurisdiction: return empty scope
      if (!userDistrict || !userDistrict.trim()) {
        return [];
      }
      return withoutDismissed.filter((a) =>
        isMatchingDistrict(userDistrict, a.district, a.locationName),
      );
    }
    return withoutDismissed;
  }, [rawAlerts, dismissedAlertIds, isSubAdmin, userDistrict]);

  // Compute stats directly from scoped raw alerts so KPI numbers always match the underlying data
  const stats: AlertStats = useMemo(() => {
    return calculateAlertStats(scopedRawAlerts);
  }, [scopedRawAlerts]);

  // Compute filtered alerts list for table & map (resolved critical alerts are suppressed from the active table, but displayed when filtering by RESOLVED)
  const alerts = useMemo(() => {
    return applyClientFilter(scopedRawAlerts, {
      search: searchTerm,
      severity: severityFilter,
      status: statusFilter,
      sourceType: sourceTypeFilter,
      timeRange: timeRangeFilter,
      startDate: customStartDate,
      endDate: customEndDate,
      hideResolvedCritical: statusFilter !== "RESOLVED",
    });
  }, [
    scopedRawAlerts,
    searchTerm,
    severityFilter,
    statusFilter,
    sourceTypeFilter,
    timeRangeFilter,
    customStartDate,
    customEndDate,
  ]);

  // Tab counts calculation for FilterBar
  const counts = useMemo(() => {
    return {
      all: stats.totalActive,
      critical: stats.activeCritical,
      warning: stats.activeWarnings,
      info: stats.infoMessages,
    };
  }, [stats]);

  // Selection handlers
  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id],
    );
  };

  const handleToggleSelectAll = () => {
    const visibleIds = alerts.map((a) => a.id);
    const allSelected =
      visibleIds.length > 0 &&
      visibleIds.every((id) => selectedIds.includes(id));

    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  // Action: Single Acknowledge
  const handleAcknowledgeAlert = async (alert: AlertItem) => {
    if (alert.status === "RESOLVED") return;
    if (!canManageAlert(alert)) {
      showToast(
        `Forbidden: You can only acknowledge alerts within your designated district (${currentUser?.district || "unassigned"}).`,
        "error",
      );
      return;
    }
    try {
      const updated = await acknowledgeAlertApi(
        alert.id,
        currentUser?.name || "Admin User",
        alert,
      );
      showToast(`Alert "${alert.title}" acknowledged.`);
      setRawAlerts((prev) =>
        prev.map((a) => (a.id === alert.id ? updated : a)),
      );
      setSelectedAlert((prev) => (prev?.id === alert.id ? updated : prev));
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to acknowledge alert";
      showToast(msg, "error");
    }
  };

  // Action: Batch Acknowledge
  const handleBatchAcknowledge = async () => {
    if (selectedIds.length === 0) return;

    // Filter out alerts that are already resolved - resolved alerts must NEVER be reverted to ACK!
    const targetAlerts = rawAlerts.filter(
      (a) => selectedIds.includes(a.id) && a.status !== "RESOLVED",
    );
    const targetIds = targetAlerts.map((a) => a.id);

    if (targetIds.length === 0) {
      showToast("Selected alert(s) are already resolved.", "error");
      setSelectedIds([]);
      return;
    }

    // Validate every target alert against canManageAlert regardless of profile attributes
    const unauthorizedAlert = targetAlerts.find((a) => !canManageAlert(a));
    if (unauthorizedAlert) {
      showToast(
        `Forbidden: You lack permission to manage one or more selected alerts (${
          isSubAdmin
            ? currentUser?.district
              ? `assigned to ${currentUser.district}`
              : "no district assigned"
            : "insufficient role privileges"
        }).`,
        "error",
      );
      return;
    }
    try {
      const res = await acknowledgeAlertsBatchApi(
        targetIds,
        currentUser?.name || "Admin User",
      );
      showToast(`${res.count} alerts successfully acknowledged.`);
      const now = new Date().toISOString();
      setRawAlerts((prev) =>
        prev.map((a) => {
          if (targetIds.includes(a.id) && a.status !== "RESOLVED") {
            return {
              ...a,
              status: "ACK",
              acknowledgedBy: currentUser?.name || "Admin User",
              acknowledgedAt: now,
            };
          }
          return a;
        }),
      );
      setSelectedAlert((prev) => {
        if (
          !prev ||
          !targetIds.includes(prev.id) ||
          prev.status === "RESOLVED"
        ) {
          return prev;
        }
        return {
          ...prev,
          status: "ACK",
          acknowledgedBy: currentUser?.name || "Admin User",
          acknowledgedAt: now,
        };
      });
      setSelectedIds([]);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Failed to acknowledge selected alerts";
      showToast(msg, "error");
    }
  };

  // Action: Batch Resolve
  const handleBatchResolve = async () => {
    if (selectedIds.length === 0) return;

    // Filter out alerts that are already resolved
    const targetAlerts = rawAlerts.filter(
      (a) => selectedIds.includes(a.id) && a.status !== "RESOLVED",
    );
    const targetIds = targetAlerts.map((a) => a.id);

    if (targetIds.length === 0) {
      showToast("Selected alert(s) are already resolved.", "error");
      setSelectedIds([]);
      return;
    }

    // Validate permission for all target alerts
    const unauthorizedAlert = targetAlerts.find((a) => !canManageAlert(a));
    if (unauthorizedAlert) {
      showToast(
        `Forbidden: You lack permission to manage one or more selected alerts (${
          isSubAdmin
            ? currentUser?.district
              ? `assigned to ${currentUser.district}`
              : "no district assigned"
            : "insufficient role privileges"
        }).`,
        "error",
      );
      return;
    }

    try {
      const notes = `Batch resolved by ${currentUser?.name || "Operations Administrator"}`;
      const res = await resolveAlertsBatchApi(targetIds, notes, targetAlerts);
      const resolvedSet = new Set(res.resolvedIds);
      const failedIds = targetIds.filter((id) => !resolvedSet.has(id));
      const failedRestorationSet = new Set(res.failedRestorationIds || []);

      if (res.resolvedIds.length > 0) {
        const now = new Date().toISOString();
        setRawAlerts((prev) =>
          prev.map((a) => {
            if (resolvedSet.has(a.id)) {
              return {
                ...a,
                status: "RESOLVED",
                resolvedAt: now,
                resolutionNotes: notes,
                isUnderMaintenance: failedRestorationSet.has(a.id),
              };
            }
            return a;
          }),
        );
        setSelectedAlert((prev) => {
          if (!prev || !resolvedSet.has(prev.id)) return prev;
          return {
            ...prev,
            status: "RESOLVED",
            resolvedAt: now,
            resolutionNotes: notes,
            isUnderMaintenance: failedRestorationSet.has(prev.id),
          };
        });
      }

      if (failedIds.length > 0) {
        showToast(
          `${res.count} alert(s) resolved, but ${failedIds.length} failed. Failed alerts remain selected.`,
          "error",
        );
        setSelectedIds(failedIds);
      } else if (
        res.failedRestorationIds &&
        res.failedRestorationIds.length > 0
      ) {
        showToast(
          `${res.count} alert incident(s) marked as resolved, but ${res.failedRestorationIds.length} bin(s) failed maintenance restoration.`,
          "error",
        );
        setSelectedIds([]);
      } else {
        showToast(`${res.count} alert incident(s) marked as resolved.`);
        setSelectedIds([]);
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Failed to resolve selected alerts";
      showToast(msg, "error");
    }
  };

  // Action: Toggle Maintenance Mode
  const handleToggleMaintenance = async (alert: AlertItem) => {
    if (!canManageAlert(alert)) {
      showToast(
        `Forbidden: You can only modify maintenance within your designated district (${currentUser?.district || "unassigned"}).`,
        "error",
      );
      return;
    }
    const nextState = !alert.isUnderMaintenance;
    try {
      const updated = await toggleAlertMaintenanceApi(
        alert.id,
        nextState,
        alert,
      );
      setRawAlerts((prev) =>
        prev.map((a) => (a.id === alert.id ? updated : a)),
      );
      setSelectedAlert((prev) => (prev?.id === alert.id ? updated : prev));
      showToast(
        `"${alert.title}" is now ${nextState ? "set to Maintenance Mode" : "removed from Maintenance Mode"}.`,
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Failed to update maintenance mode";
      showToast(msg, "error");
    }
  };

  // Action: Resolve Alert Submit
  const handleResolveAlertSubmit = async (
    alertId: string,
    resolutionNotes: string,
  ) => {
    const currentAlert =
      rawAlerts.find((a) => a.id === alertId) ||
      selectedAlert ||
      activeAlertForModal;

    if (!canManageAlert(currentAlert)) {
      showToast(
        `Forbidden: You can only resolve alerts within your designated district (${currentUser?.district || "unassigned"}).`,
        "error",
      );
      return;
    }

    setSubmitting(true);
    try {
      const updated = await resolveAlertApi(
        alertId,
        resolutionNotes,
        currentAlert,
      );
      if (currentAlert?.isUnderMaintenance) {
        if (updated.isUnderMaintenance) {
          showToast(
            `Alert resolved, but failed to restore smart bin from maintenance.`,
            "error",
          );
        } else {
          showToast(
            `Alert resolved and smart bin restored to active operation.`,
          );
        }
      } else {
        showToast(`Alert marked as resolved.`);
      }
      setIsResolveModalOpen(false);
      setRawAlerts((prev) => prev.map((a) => (a.id === alertId ? updated : a)));
      setSelectedAlert((prev) => (prev?.id === alertId ? updated : prev));
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to resolve alert";
      showToast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50/50 dark:bg-zinc-900 text-zinc-800 dark:text-zinc-100 flex flex-col">
      {/* Toast Notification Banner */}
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
              className="ml-2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex overflow-hidden">
        <main className="flex-1 p-6 overflow-y-auto space-y-6 min-w-0">
          {/* Header Title */}
          <div>
            <h1 className="text-2xl font-black tracking-tight text-zinc-900 dark:text-white">
              System Alerts & Operational Diagnostics
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              Real-time monitoring of LoRaWAN gateways, smart bin telemetry, and
              infrastructure connectivity.
            </p>
          </div>

          {/* Sub-Administrator District Jurisdiction Banner */}
          {isSubAdmin && currentUser?.district && (
            <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/40 text-blue-950 dark:text-blue-200 text-xs animate-in fade-in">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-blue-100 dark:bg-blue-900/50 flex items-center justify-center shrink-0">
                  <MapPin className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <span className="font-bold text-zinc-900 dark:text-white">
                    District Jurisdiction: {currentUser.district}
                  </span>
                  <span className="text-zinc-600 dark:text-zinc-400 ml-2">
                    You are viewing and managing incidents strictly assigned to
                    your district.
                  </span>
                </div>
              </div>
              <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 font-semibold text-[11px]">
                Sub-Admin Scope
              </div>
            </div>
          )}

          {/* Persistent Background Connection Degraded Notice */}
          {hasSucceededOnce && fetchError && (
            <div className="flex items-center justify-between p-3.5 rounded-xl border border-amber-300 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 text-xs animate-in fade-in">
              <div className="flex items-center gap-2.5">
                <WifiOff className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>
                  <strong>Real-time Telemetry Stale:</strong> Unable to sync
                  latest alerts ({fetchError}). Showing cached session data.
                </span>
              </div>
              <button
                type="button"
                onClick={() => loadData(true)}
                disabled={refreshing}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-200 hover:bg-amber-300 dark:bg-amber-900 dark:hover:bg-amber-800 text-amber-950 dark:text-amber-100 font-semibold cursor-pointer transition-colors"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
                />
                <span>Retry Sync</span>
              </button>
            </div>
          )}

          {/* Initial Load Failure Error State */}
          {!hasSucceededOnce && fetchError && !loading ? (
            <div className="p-12 text-center rounded-2xl border border-rose-200 dark:border-rose-900/50 bg-rose-50/50 dark:bg-rose-950/20 max-w-2xl mx-auto my-8 space-y-4">
              <div className="w-12 h-12 rounded-full bg-rose-100 dark:bg-rose-900/50 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-zinc-900 dark:text-white">
                  Failed to Load System Alerts
                </h3>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1 max-w-md mx-auto">
                  {fetchError}. We were unable to fetch telemetry status from
                  the backend. Healthy dashboard states are suppressed until
                  connection is established.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  loadData(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-all shadow-sm cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry Connection</span>
              </button>
            </div>
          ) : (
            <>
              {/* Metric Summary KPIs */}
              <AlertSummaryKpis
                stats={stats}
                selectedSeverityFilter={severityFilter}
                onSelectSeverityFilter={setSeverityFilter}
                selectedStatusFilter={statusFilter}
                onSelectStatusFilter={setStatusFilter}
              />

              {/* Segmented Control Filter Bar */}
              <AlertFilterBar
                searchTerm={searchTerm}
                onSearchChange={setSearchTerm}
                severityFilter={severityFilter}
                onSeverityFilterChange={setSeverityFilter}
                statusFilter={statusFilter}
                onStatusFilterChange={setStatusFilter}
                sourceTypeFilter={sourceTypeFilter}
                onSourceTypeFilterChange={setSourceTypeFilter}
                counts={counts}
                onRefresh={() => loadData(true)}
                refreshing={refreshing}
                onResetFilters={() => {
                  setTimeRangeFilter("30d");
                  setCustomStartDate("");
                  setCustomEndDate("");
                }}
                dismissedCount={dismissedAlertIds.size}
                onRestoreDismissed={() => setIsDismissedModalOpen(true)}
                selectedCount={selectedIds.length}
                onBatchAcknowledge={handleBatchAcknowledge}
                onBatchResolve={handleBatchResolve}
                onClearSelection={() => setSelectedIds([])}
                canManage={canManage}
              />

              {/* Improved System Alerts Table */}
              <AlertDataTable
                alerts={alerts}
                loading={loading}
                selectedAlertId={selectedAlert?.id}
                selectedIds={selectedIds}
                onToggleSelect={handleToggleSelect}
                onToggleSelectAll={handleToggleSelectAll}
                onSelectAlert={(a) => setSelectedAlert(a)}
                onAcknowledgeAlert={handleAcknowledgeAlert}
                onOpenResolveModal={(a) => {
                  setActiveAlertForModal(a);
                  setIsResolveModalOpen(true);
                }}
                onDismissAlert={handleDismissAlert}
                canManage={canManage}
                canManageAlert={canManageAlert}
                timeRange={timeRangeFilter}
                onTimeRangeChange={setTimeRangeFilter}
                startDate={customStartDate}
                endDate={customEndDate}
                onCustomDateChange={(start, end) => {
                  setCustomStartDate(start);
                  setCustomEndDate(end);
                }}
                onResetFilters={() => {
                  setSearchTerm("");
                  setSeverityFilter("all");
                  setStatusFilter("all");
                  setSourceTypeFilter("all");
                  setTimeRangeFilter("30d");
                  setCustomStartDate("");
                  setCustomEndDate("");
                }}
              />

              {/* Bottom Section: OpenStreetMap Live Density + Incident Status Summary */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
                {/* OpenStreetMap Live Heatmap Card (2 cols) */}
                <div className="lg:col-span-2 flex flex-col h-full">
                  <GeospatialAlertMap
                    alerts={alerts}
                    allAlerts={scopedRawAlerts}
                    selectedSeverity={severityFilter}
                    onSelectSeverity={setSeverityFilter}
                    onSelectAlert={(a) => setSelectedAlert(a)}
                  />
                </div>

                {/* Operational Status & Triage Card (1 col) */}
                <div className="flex flex-col h-full">
                  <IncidentStatusSummaryCard
                    alerts={scopedRawAlerts}
                    selectedStatusFilter={statusFilter}
                    onSelectStatusFilter={setStatusFilter}
                    canManage={canManage}
                  />
                </div>
              </div>
            </>
          )}
        </main>

        {/* Slide-over Alert Details Drawer */}
        {selectedAlert && (
          <AlertDetailsDrawer
            alert={selectedAlert}
            onClose={() => setSelectedAlert(null)}
            onAcknowledge={handleAcknowledgeAlert}
            onToggleMaintenance={handleToggleMaintenance}
            onOpenResolve={(a) => {
              setActiveAlertForModal(a);
              setIsResolveModalOpen(true);
            }}
            canManage={canManage}
            canManageAlert={canManageAlert}
          />
        )}
      </div>

      {/* Resolve Alert Modal */}
      <ResolveAlertModal
        isOpen={isResolveModalOpen}
        alert={activeAlertForModal}
        onClose={() => setIsResolveModalOpen(false)}
        onResolve={handleResolveAlertSubmit}
        submitting={submitting}
      />

      {/* Dismissed Alerts Review & Selective Restore Modal */}
      <DismissedAlertsModal
        isOpen={isDismissedModalOpen}
        onClose={() => setIsDismissedModalOpen(false)}
        dismissedAlerts={dismissedAlertEntries}
        onRestoreOne={handleRestoreOneAlert}
        onRestoreAll={handleRestoreAllDismissed}
      />
    </div>
  );
}
