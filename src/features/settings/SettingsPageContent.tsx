"use client";

import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";
import {
  CategoryMetadata,
  CategoryValidationErrors,
  SettingCategory,
  SettingCategoryResponse,
  SettingsCategoryMap,
} from "@/types/settings.types";
import {
  DEFAULT_SETTINGS,
  fetchAllSettings,
  fetchCategorySettings,
  updateCategorySettings,
  SettingsConflictError,
  SETTINGS_SYNC_STORAGE_KEY,
  SETTINGS_UPDATED_EVENT,
} from "@/services/settings.service";
import { getStoredUser, isSuperAdminRole } from "@/services/auth.service";
import { SettingsHeader } from "./components/SettingsHeader";
import { SettingsTabs } from "./components/SettingsTabs";
import { AuthenticationSettingsCard } from "./components/AuthenticationSettingsCard";
import { NotificationsSettingsCard } from "./components/NotificationsSettingsCard";
import { ApiSettingsCard } from "./components/ApiSettingsCard";
import { MaintenanceSettingsCard } from "./components/MaintenanceSettingsCard";
import { SettingsFooter } from "./components/SettingsFooter";
import { UnsavedChangesModal } from "./components/UnsavedChangesModal";
import { SettingsAuditLogModal } from "./components/SettingsAuditLogModal";
import { ConflictResolutionModal } from "./components/ConflictResolutionModal";
import { computeCategoryDiff, validateCategory } from "./utils/validation";
import {
  rebaseAllCategories,
  rebaseCategory,
  resolveCategoryConflicts,
  FieldConflict,
} from "./utils/rebase";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";

const CATEGORIES: SettingCategory[] = [
  "authentication",
  "notifications",
  "api",
  "maintenance",
];

const CATEGORY_LABELS: Record<SettingCategory, string> = {
  authentication: "Authentication & Security",
  notifications: "Notifications",
  api: "API Configuration",
  maintenance: "Maintenance Mode",
};

export interface SettingsPageContentProps {
  initialWorking?: SettingsCategoryMap;
}

export function SettingsPageContent({
  initialWorking,
}: SettingsPageContentProps = {}) {
  const [activeCategory, setActiveCategory] =
    useState<SettingCategory>("authentication");
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Synchronous lock to prevent concurrent save operations (e.g. rapid double-clicks)
  const isSavingRef = useRef<boolean>(false);

  // User RBAC state
  const [currentUser, setCurrentUser] = useState(() => getStoredUser());
  const isSuperAdmin = useMemo(
    () => isSuperAdminRole(currentUser?.role),
    [currentUser],
  );

  // Settings state: baseline (last saved) and current (working copy)
  const [baseline, setBaseline] =
    useState<SettingsCategoryMap>(DEFAULT_SETTINGS);
  const [current, setCurrent] = useState<SettingsCategoryMap>(DEFAULT_SETTINGS);

  // Category metadata (last updated at / by)
  const [metadata, setMetadata] = useState<
    Record<SettingCategory, CategoryMetadata>
  >({
    authentication: {},
    notifications: {},
    api: {},
    maintenance: {},
  });

  // Validation errors
  const [errors, setErrors] = useState<
    Record<SettingCategory, CategoryValidationErrors>
  >({
    authentication: {},
    notifications: {},
    api: {},
    maintenance: {},
  });

  // Toast feedback
  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Tab navigation guard state
  const [pendingTab, setPendingTab] = useState<SettingCategory | null>(null);
  const [showUnsavedModal, setShowUnsavedModal] = useState<boolean>(false);
  const [showLogsModal, setShowLogsModal] = useState<boolean>(false);

  // Conflict resolution state across all categories
  const [conflictsByCategory, setConflictsByCategory] = useState<
    Record<SettingCategory, FieldConflict[]>
  >({
    authentication: [],
    notifications: [],
    api: [],
    maintenance: [],
  });
  const [conflictCategory, setConflictCategory] =
    useState<SettingCategory | null>(null);
  const [activeConflicts, setActiveConflicts] = useState<FieldConflict[]>([]);
  const [showConflictModal, setShowConflictModal] = useState<boolean>(false);
  const [latestServerData, setLatestServerData] =
    useState<SettingsCategoryMap | null>(null);
  const [pendingConflictMeta, setPendingConflictMeta] = useState<
    Partial<Record<SettingCategory, CategoryMetadata>>
  >({});

  const toastTimerRef = useRef<NodeJS.Timeout | null>(null);

  const showToast = useCallback(
    (type: "success" | "error", message: string) => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
      setToast({ type, message });
      toastTimerRef.current = setTimeout(() => {
        setToast(null);
      }, 4000);
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Sync auth state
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

  // Reusable loader for settings data & category metadata
  const loadSettingsData = useCallback(async () => {
    const all = await fetchAllSettings();

    const metaResults = await Promise.allSettled(
      CATEGORIES.map((c) => fetchCategorySettings(c)),
    );

    const nextMeta: Record<SettingCategory, CategoryMetadata> = {
      authentication: {},
      notifications: {},
      api: {},
      maintenance: {},
    };

    let missingCategory: SettingCategory | null = null;

    metaResults.forEach((res, index) => {
      const cat = CATEGORIES[index];
      if (res.status === "fulfilled" && res.value?.updatedAt) {
        nextMeta[cat] = {
          updatedAt: res.value.updatedAt,
          updatedBy: res.value.updatedBy,
        };
      } else {
        missingCategory = cat;
      }
    });

    if (missingCategory) {
      throw new Error(
        `Failed to retrieve required revision metadata for ${CATEGORY_LABELS[missingCategory]}`,
      );
    }

    return { all, nextMeta };
  }, []);

  // Compute dirty map for each category
  const dirtyMap = useMemo(() => {
    const map: Record<SettingCategory, boolean> = {
      authentication: false,
      notifications: false,
      api: false,
      maintenance: false,
    };

    for (const cat of CATEGORIES) {
      const diff = computeCategoryDiff(baseline[cat], current[cat]);
      map[cat] = Object.keys(diff).length > 0;
    }

    return map;
  }, [baseline, current]);

  const isCurrentCategoryDirty = dirtyMap[activeCategory];

  // Fetch initial settings and current category metadata
  useEffect(() => {
    let isMounted = true;

    async function load() {
      try {
        const { all, nextMeta } = await loadSettingsData();
        if (!isMounted) return;
        setBaseline(all);
        setCurrent(initialWorking ? { ...all, ...initialWorking } : all);
        setMetadata(nextMeta);
      } catch (err: unknown) {
        if (!isMounted) return;
        const msg =
          err instanceof Error ? err.message : "Failed to load system settings";
        setLoadError(msg);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    load();

    return () => {
      isMounted = false;
    };
  }, [loadSettingsData, initialWorking]);

  const handleRetry = () => {
    setLoading(true);
    setLoadError(null);
    loadSettingsData()
      .then(({ all, nextMeta }) => {
        setBaseline(all);
        setCurrent(initialWorking ? { ...all, ...initialWorking } : all);
        setMetadata(nextMeta);
      })
      .catch((err) => {
        setLoadError(
          err instanceof Error ? err.message : "Failed to load system settings",
        );
      })
      .finally(() => {
        setLoading(false);
      });
  };

  // Synchronize incoming server settings with local working state via three-way rebase
  const applyIncomingServerSettings = useCallback(
    (
      all: SettingsCategoryMap,
      nextMeta: Record<SettingCategory, CategoryMetadata>,
      source: "refresh" | "remote",
    ) => {
      const rebaseResult = rebaseAllCategories(baseline, current, all);

      if (rebaseResult.hasAnyConflicts) {
        const conflictedCategories = CATEGORIES.filter(
          (cat) => (rebaseResult.conflicts[cat]?.length ?? 0) > 0,
        );

        const targetCategory =
          rebaseResult.conflicts[activeCategory]?.length > 0
            ? activeCategory
            : (rebaseResult.allConflicts[0].category as SettingCategory);

        setLatestServerData(all);
        setConflictsByCategory(rebaseResult.conflicts);
        setConflictCategory(targetCategory);
        setActiveConflicts(rebaseResult.conflicts[targetCategory] ?? []);
        setShowConflictModal(true);

        setBaseline(rebaseResult.rebasedBaseline);
        setCurrent(rebaseResult.rebasedWorking);

        // Store incoming server metadata for all conflicted categories without prematurely marking them updated
        setPendingConflictMeta((prev) => {
          const next = { ...prev };
          for (const cat of conflictedCategories) {
            next[cat] = nextMeta[cat];
          }
          for (const cat of CATEGORIES) {
            if (!conflictedCategories.includes(cat)) {
              delete next[cat];
            }
          }
          return next;
        });

        // Retain previous metadata for all conflicted categories;
        // only update metadata for categories without conflicts!
        setMetadata((prev) => {
          const updated = { ...nextMeta };
          for (const cat of conflictedCategories) {
            updated[cat] = prev[cat];
          }
          return updated;
        });

        showToast(
          "error",
          `Settings conflict detected in ${CATEGORY_LABELS[targetCategory]}. Please resolve conflicting fields.`,
        );
      } else {
        setBaseline(rebaseResult.rebasedBaseline);
        setCurrent(rebaseResult.rebasedWorking);
        setMetadata(nextMeta);
        setConflictsByCategory({
          authentication: [],
          notifications: [],
          api: [],
          maintenance: [],
        });
        setPendingConflictMeta({});
        setConflictCategory(null);
        setActiveConflicts([]);
        setShowConflictModal(false);

        if (
          rebaseResult.hasAnyLocalChanges &&
          rebaseResult.hasAnyServerChanges
        ) {
          showToast(
            "success",
            source === "remote"
              ? "Remote updates merged with your unsaved changes."
              : "Settings refreshed and merged with your unsaved changes.",
          );
        } else if (source === "refresh") {
          showToast("success", "Settings refreshed with latest server data.");
        } else {
          showToast(
            "success",
            "Settings were updated remotely by an administrator.",
          );
        }
      }
    },
    [baseline, current, activeCategory, showToast],
  );

  const handleAcceptServerConflicts = useCallback(() => {
    if (!conflictCategory || !latestServerData || activeConflicts.length === 0)
      return;

    const resolved = resolveCategoryConflicts(
      baseline[conflictCategory],
      current[conflictCategory],
      latestServerData[conflictCategory],
      activeConflicts,
      "accept_server",
    );

    setBaseline((prev) => ({
      ...prev,
      [conflictCategory]: resolved.rebasedBaseline,
    }));
    setCurrent((prev) => ({
      ...prev,
      [conflictCategory]: resolved.rebasedWorking,
    }));

    // Update metadata with the server revision now that conflicts are resolved
    const serverMeta = pendingConflictMeta[conflictCategory];
    if (serverMeta) {
      setMetadata((prev) => ({
        ...prev,
        [conflictCategory]: serverMeta,
      }));
      setPendingConflictMeta((prev) => {
        const next = { ...prev };
        delete next[conflictCategory];
        return next;
      });
    }

    setErrors((prev) => ({
      ...prev,
      [conflictCategory]: {},
    }));

    // Find any remaining conflicted category
    const remainingConflictedCategory = CATEGORIES.find(
      (cat) =>
        cat !== conflictCategory && (conflictsByCategory[cat]?.length ?? 0) > 0,
    );

    setConflictsByCategory((prev) => ({
      ...prev,
      [conflictCategory]: [],
    }));

    if (remainingConflictedCategory) {
      // Require resolution for the next conflicted category
      setConflictCategory(remainingConflictedCategory);
      setActiveConflicts(
        conflictsByCategory[remainingConflictedCategory] ?? [],
      );
      setShowConflictModal(true);
      showToast(
        "success",
        `Applied latest server values for ${CATEGORY_LABELS[conflictCategory]}. Please resolve remaining conflicts in ${CATEGORY_LABELS[remainingConflictedCategory]}.`,
      );
    } else {
      setShowConflictModal(false);
      setActiveConflicts([]);
      setConflictCategory(null);
      showToast(
        "success",
        `Applied latest server values for ${CATEGORY_LABELS[conflictCategory]}.`,
      );
    }
  }, [
    conflictCategory,
    latestServerData,
    activeConflicts,
    pendingConflictMeta,
    conflictsByCategory,
    baseline,
    current,
    showToast,
  ]);

  const handleKeepLocalConflicts = useCallback(() => {
    if (!conflictCategory || !latestServerData || activeConflicts.length === 0)
      return;

    const resolved = resolveCategoryConflicts(
      baseline[conflictCategory],
      current[conflictCategory],
      latestServerData[conflictCategory],
      activeConflicts,
      "keep_local",
    );

    setBaseline((prev) => ({
      ...prev,
      [conflictCategory]: resolved.rebasedBaseline,
    }));
    setCurrent((prev) => ({
      ...prev,
      [conflictCategory]: resolved.rebasedWorking,
    }));

    // Update metadata with the server revision now that conflicts are resolved
    const serverMeta = pendingConflictMeta[conflictCategory];
    if (serverMeta) {
      setMetadata((prev) => ({
        ...prev,
        [conflictCategory]: serverMeta,
      }));
      setPendingConflictMeta((prev) => {
        const next = { ...prev };
        delete next[conflictCategory];
        return next;
      });
    }

    // Find any remaining conflicted category
    const remainingConflictedCategory = CATEGORIES.find(
      (cat) =>
        cat !== conflictCategory && (conflictsByCategory[cat]?.length ?? 0) > 0,
    );

    setConflictsByCategory((prev) => ({
      ...prev,
      [conflictCategory]: [],
    }));

    if (remainingConflictedCategory) {
      // Require resolution for the next conflicted category
      setConflictCategory(remainingConflictedCategory);
      setActiveConflicts(
        conflictsByCategory[remainingConflictedCategory] ?? [],
      );
      setShowConflictModal(true);
      showToast(
        "success",
        `Kept your local changes for ${CATEGORY_LABELS[conflictCategory]}. Please resolve remaining conflicts in ${CATEGORY_LABELS[remainingConflictedCategory]}.`,
      );
    } else {
      setShowConflictModal(false);
      setActiveConflicts([]);
      setConflictCategory(null);
      showToast(
        "success",
        `Kept your local changes. Click 'Save Changes' to update the server.`,
      );
    }
  }, [
    conflictCategory,
    latestServerData,
    activeConflicts,
    pendingConflictMeta,
    conflictsByCategory,
    baseline,
    current,
    showToast,
  ]);

  // Manual refresh handler
  const handleRefresh = useCallback(async () => {
    if (saving || refreshing || isSavingRef.current) return;
    try {
      setRefreshing(true);
      const { all, nextMeta } = await loadSettingsData();
      applyIncomingServerSettings(all, nextMeta, "refresh");
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to refresh settings";
      showToast("error", msg);
    } finally {
      setRefreshing(false);
    }
  }, [
    saving,
    refreshing,
    loadSettingsData,
    applyIncomingServerSettings,
    showToast,
  ]);

  // Real-time synchronization across browser tabs and local events
  useEffect(() => {
    const handleRemoteUpdate = async () => {
      if (saving || refreshing || isSavingRef.current) return;
      try {
        const { all, nextMeta } = await loadSettingsData();
        applyIncomingServerSettings(all, nextMeta, "remote");
      } catch {
        // Silently ignore background sync errors
      }
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key === SETTINGS_SYNC_STORAGE_KEY) {
        handleRemoteUpdate();
      }
    };

    const handleSettingsEvent = () => {
      handleRemoteUpdate();
    };

    window.addEventListener("storage", handleStorage);
    window.addEventListener(SETTINGS_UPDATED_EVENT, handleSettingsEvent);

    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(SETTINGS_UPDATED_EVENT, handleSettingsEvent);
    };
  }, [saving, refreshing, loadSettingsData, applyIncomingServerSettings]);

  // Tab switching with unsaved changes prompt
  const handleSelectTab = (targetCategory: SettingCategory) => {
    if (targetCategory === activeCategory) return;

    if (isCurrentCategoryDirty) {
      setPendingTab(targetCategory);
      setShowUnsavedModal(true);
    } else {
      setActiveCategory(targetCategory);
    }
  };

  const handleDiscardAndSwitch = () => {
    if (!pendingTab) return;

    if ((conflictsByCategory[activeCategory]?.length ?? 0) > 0) {
      const serverMeta = pendingConflictMeta[activeCategory];
      if (serverMeta && latestServerData) {
        setMetadata((prev) => ({
          ...prev,
          [activeCategory]: serverMeta,
        }));
        setBaseline((prev) => ({
          ...prev,
          [activeCategory]: { ...latestServerData[activeCategory] },
        }));
        setCurrent((prev) => ({
          ...prev,
          [activeCategory]: { ...latestServerData[activeCategory] },
        }));
      } else {
        setCurrent((prev) => ({
          ...prev,
          [activeCategory]: { ...baseline[activeCategory] },
        }));
      }
      setConflictsByCategory((prev) => ({
        ...prev,
        [activeCategory]: [],
      }));
      setPendingConflictMeta((prev) => {
        const next = { ...prev };
        delete next[activeCategory];
        return next;
      });
      if (conflictCategory === activeCategory) {
        setActiveConflicts([]);
        setConflictCategory(null);
        setShowConflictModal(false);
      }
    } else {
      // Reset working copy of active category back to baseline
      setCurrent((prev) => ({
        ...prev,
        [activeCategory]: { ...baseline[activeCategory] },
      }));
    }

    // Clear validation errors for active category
    setErrors((prev) => ({
      ...prev,
      [activeCategory]: {},
    }));

    setActiveCategory(pendingTab);
    setPendingTab(null);
  };

  // Discard changes on current category
  const handleDiscardCurrent = () => {
    if ((conflictsByCategory[activeCategory]?.length ?? 0) > 0) {
      const serverMeta = pendingConflictMeta[activeCategory];
      if (serverMeta && latestServerData) {
        setMetadata((prev) => ({
          ...prev,
          [activeCategory]: serverMeta,
        }));
        setBaseline((prev) => ({
          ...prev,
          [activeCategory]: { ...latestServerData[activeCategory] },
        }));
        setCurrent((prev) => ({
          ...prev,
          [activeCategory]: { ...latestServerData[activeCategory] },
        }));
      } else {
        setCurrent((prev) => ({
          ...prev,
          [activeCategory]: { ...baseline[activeCategory] },
        }));
      }
      setConflictsByCategory((prev) => ({
        ...prev,
        [activeCategory]: [],
      }));
      setPendingConflictMeta((prev) => {
        const next = { ...prev };
        delete next[activeCategory];
        return next;
      });
      if (conflictCategory === activeCategory) {
        setActiveConflicts([]);
        setConflictCategory(null);
        setShowConflictModal(false);
      }
    } else {
      setCurrent((prev) => ({
        ...prev,
        [activeCategory]: { ...baseline[activeCategory] },
      }));
    }

    setErrors((prev) => ({
      ...prev,
      [activeCategory]: {},
    }));

    showToast(
      "success",
      `Reverted ${CATEGORY_LABELS[activeCategory]} changes.`,
    );
  };

  // Save changes for current category (sends only changed fields to PATCH /settings/:category)
  const handleSaveCurrent = async () => {
    if (!isSuperAdmin || saving || isSavingRef.current) return;

    // 0. Concurrency guard: prevent saving when current category or any category has unresolved conflicts
    const unresolvedCategories = CATEGORIES.filter(
      (cat) => (conflictsByCategory[cat]?.length ?? 0) > 0,
    );

    if (unresolvedCategories.includes(activeCategory)) {
      setConflictCategory(activeCategory);
      setActiveConflicts(conflictsByCategory[activeCategory] ?? []);
      setShowConflictModal(true);
      showToast(
        "error",
        `Remote update conflict detected in ${CATEGORY_LABELS[activeCategory]}. Please resolve conflicts before saving.`,
      );
      return;
    }

    if (unresolvedCategories.length > 0) {
      const firstUnresolved = unresolvedCategories[0];
      setConflictCategory(firstUnresolved);
      setActiveConflicts(conflictsByCategory[firstUnresolved] ?? []);
      setShowConflictModal(true);
      showToast(
        "error",
        `Cannot save settings: please resolve conflicts in ${CATEGORY_LABELS[firstUnresolved]} first.`,
      );
      return;
    }

    // 1. Validate category fields
    const validationErrors = validateCategory(activeCategory, current);
    const errorCount = Object.keys(validationErrors).length;

    if (errorCount > 0) {
      setErrors((prev) => ({
        ...prev,
        [activeCategory]: validationErrors,
      }));
      showToast(
        "error",
        "Please fix validation errors before saving settings.",
      );
      return;
    }

    // Require a known category revision before saving
    const currentMetaUpdatedAt = metadata[activeCategory]?.updatedAt;
    if (!currentMetaUpdatedAt) {
      showToast(
        "error",
        `Cannot save ${CATEGORY_LABELS[activeCategory]} settings: category revision is missing. Please refresh the page. Your changes are preserved locally.`,
      );
      return;
    }

    // Acquire synchronous request lock and update UI saving state BEFORE preflight
    isSavingRef.current = true;
    setSaving(true);

    let targetBaseline = baseline[activeCategory];
    let targetWorking = current[activeCategory];
    let requestExpectedUpdatedAt = currentMetaUpdatedAt;

    try {
      // 2. Concurrency check: verify if category was updated remotely since baseline was established
      let latestCategoryResponse: SettingCategoryResponse<unknown>;
      try {
        latestCategoryResponse = await fetchCategorySettings(activeCategory);
      } catch (preflightErr: unknown) {
        const msg =
          preflightErr instanceof Error
            ? preflightErr.message
            : "Network error";
        showToast(
          "error",
          `Unable to verify the latest ${CATEGORY_LABELS[activeCategory]} settings from the server: ${msg}. Your changes are preserved locally. Please try saving again.`,
        );
        return;
      }

      const serverUpdatedAt = latestCategoryResponse?.updatedAt;
      if (!serverUpdatedAt) {
        showToast(
          "error",
          `Category revision token is unavailable for ${CATEGORY_LABELS[activeCategory]}. Your changes are preserved locally. Please try saving again.`,
        );
        return;
      }

      if (
        serverUpdatedAt !== currentMetaUpdatedAt &&
        latestCategoryResponse?.values
      ) {
        const serverValues =
          latestCategoryResponse.values as unknown as typeof targetBaseline;
        const rebaseResult = rebaseCategory(
          activeCategory,
          baseline[activeCategory],
          current[activeCategory],
          serverValues,
        );

        if (rebaseResult.hasConflicts) {
          setLatestServerData((prev) => ({
            ...(prev ?? baseline),
            [activeCategory]: serverValues,
          }));
          setPendingConflictMeta((prev) => ({
            ...prev,
            [activeCategory]: {
              updatedAt: serverUpdatedAt,
              updatedBy: latestCategoryResponse.updatedBy,
            },
          }));
          setConflictsByCategory((prev) => ({
            ...prev,
            [activeCategory]: rebaseResult.conflicts,
          }));
          setConflictCategory(activeCategory);
          setActiveConflicts(rebaseResult.conflicts);
          setShowConflictModal(true);
          showToast(
            "error",
            `Remote update conflict detected in ${CATEGORY_LABELS[activeCategory]}. Please resolve conflicts before saving.`,
          );
          return;
        }

        targetBaseline = rebaseResult.rebasedBaseline;
        targetWorking = rebaseResult.rebasedWorking;
        requestExpectedUpdatedAt = serverUpdatedAt;

        setBaseline((prev) => ({
          ...prev,
          [activeCategory]: targetBaseline,
        }));
        setCurrent((prev) => ({
          ...prev,
          [activeCategory]: targetWorking,
        }));
        setMetadata((prev) => ({
          ...prev,
          [activeCategory]: {
            updatedAt: serverUpdatedAt,
            updatedBy: latestCategoryResponse.updatedBy,
          },
        }));
        setConflictsByCategory((prev) => ({
          ...prev,
          [activeCategory]: [],
        }));
        setPendingConflictMeta((prev) => {
          const next = { ...prev };
          delete next[activeCategory];
          return next;
        });
      } else {
        // Preflight confirmed current server revision
        requestExpectedUpdatedAt = serverUpdatedAt;
        setMetadata((prev) => ({
          ...prev,
          [activeCategory]: {
            updatedAt: serverUpdatedAt,
            updatedBy: latestCategoryResponse.updatedBy,
          },
        }));
      }

      // 3. Compute diff: only send changed fields
      const diff = computeCategoryDiff(targetBaseline, targetWorking);

      if (Object.keys(diff).length === 0) {
        showToast("success", "No changes detected to save.");
        return;
      }

      // Concurrency precondition: mandatory non-empty expectedUpdatedAt
      if (!requestExpectedUpdatedAt) {
        showToast(
          "error",
          `Missing category revision token for ${CATEGORY_LABELS[activeCategory]}. Your changes are preserved locally. Please try saving again.`,
        );
        return;
      }

      const response = await updateCategorySettings(
        activeCategory,
        diff,
        requestExpectedUpdatedAt,
      );

      // 4. Update baseline with server returned values
      const returnedValues = response.values ?? current[activeCategory];
      setBaseline((prev) => ({
        ...prev,
        [activeCategory]: {
          ...prev[activeCategory],
          ...returnedValues,
        },
      }));

      // Update current state with returned values to ensure exact alignment
      setCurrent((prev) => ({
        ...prev,
        [activeCategory]: {
          ...prev[activeCategory],
          ...returnedValues,
        },
      }));

      // 5. Update metadata
      setMetadata((prev) => ({
        ...prev,
        [activeCategory]: {
          updatedAt: response.updatedAt || new Date().toISOString(),
          updatedBy: response.updatedBy ?? {
            id: currentUser?.id || "",
            name: currentUser?.name || "Super Admin",
            email: currentUser?.email || "",
          },
        },
      }));

      // 6. Clear errors and conflicts for this category
      setErrors((prev) => ({
        ...prev,
        [activeCategory]: {},
      }));
      setConflictsByCategory((prev) => ({
        ...prev,
        [activeCategory]: [],
      }));
      setPendingConflictMeta((prev) => {
        const next = { ...prev };
        delete next[activeCategory];
        return next;
      });

      showToast(
        "success",
        `Successfully updated ${CATEGORY_LABELS[activeCategory]} settings.`,
      );
    } catch (err: unknown) {
      // Handle 409 Conflict: another admin modified settings since our last read
      if (err instanceof SettingsConflictError && err.currentState) {
        const serverValues = err.currentState
          .values as unknown as typeof targetBaseline;

        // Run three-way rebase to merge non-conflicting changes
        const rebaseResult = rebaseCategory(
          activeCategory,
          baseline[activeCategory],
          current[activeCategory],
          serverValues,
        );

        if (rebaseResult.hasConflicts) {
          // Overlapping conflicts: show resolution modal
          // CRITICAL: DO NOT update metadata[activeCategory] yet!
          // Updating metadata prior to explicit conflict resolution falsely marks our stale baseline
          // as matching the server revision, which would allow a subsequent save to overwrite remote changes.
          setLatestServerData((prev) => ({
            ...(prev ?? baseline),
            [activeCategory]: serverValues,
          }));
          setPendingConflictMeta((prev) => ({
            ...prev,
            [activeCategory]: {
              updatedAt: err.currentState!.updatedAt,
              updatedBy: err.currentState!.updatedBy ?? null,
            },
          }));
          setConflictsByCategory((prev) => ({
            ...prev,
            [activeCategory]: rebaseResult.conflicts,
          }));
          setConflictCategory(activeCategory);
          setActiveConflicts(rebaseResult.conflicts);
          setShowConflictModal(true);

          // Update baseline and working with rebased non-conflicting changes
          setBaseline((prev) => ({
            ...prev,
            [activeCategory]: rebaseResult.rebasedBaseline,
          }));
          setCurrent((prev) => ({
            ...prev,
            [activeCategory]: rebaseResult.rebasedWorking,
          }));

          showToast(
            "error",
            `Remote update conflict detected in ${CATEGORY_LABELS[activeCategory]}. Please resolve conflicts before saving.`,
          );
        } else {
          // No overlapping conflicts: auto-merge and adopt server revision metadata
          setBaseline((prev) => ({
            ...prev,
            [activeCategory]: rebaseResult.rebasedBaseline,
          }));
          setCurrent((prev) => ({
            ...prev,
            [activeCategory]: rebaseResult.rebasedWorking,
          }));
          setMetadata((prev) => ({
            ...prev,
            [activeCategory]: {
              updatedAt: err.currentState!.updatedAt,
              updatedBy: err.currentState!.updatedBy ?? null,
            },
          }));
          setConflictsByCategory((prev) => ({
            ...prev,
            [activeCategory]: [],
          }));
          setPendingConflictMeta((prev) => {
            const next = { ...prev };
            delete next[activeCategory];
            return next;
          });

          showToast(
            "error",
            `Settings were updated by another administrator. Your changes have been rebased. Please review and save again.`,
          );
        }
      } else {
        const msg =
          err instanceof Error
            ? err.message
            : "Failed to update settings. Please try again.";
        showToast("error", msg);
      }
    } finally {
      isSavingRef.current = false;
      setSaving(false);
    }
  };

  // Field change handlers
  const handleAuthChange = (updated: SettingsCategoryMap["authentication"]) => {
    setCurrent((prev) => ({ ...prev, authentication: updated }));
    const errs = validateCategory("authentication", {
      ...current,
      authentication: updated,
    });
    setErrors((prev) => ({ ...prev, authentication: errs }));
  };

  const handleNotificationsChange = (
    updated: SettingsCategoryMap["notifications"],
  ) => {
    setCurrent((prev) => ({ ...prev, notifications: updated }));
    const errs = validateCategory("notifications", {
      ...current,
      notifications: updated,
    });
    setErrors((prev) => ({ ...prev, notifications: errs }));
  };

  const handleApiChange = (updated: SettingsCategoryMap["api"]) => {
    setCurrent((prev) => ({ ...prev, api: updated }));
  };

  const handleMaintenanceChange = (
    updated: SettingsCategoryMap["maintenance"],
  ) => {
    setCurrent((prev) => ({ ...prev, maintenance: updated }));
    const errs = validateCategory("maintenance", {
      ...current,
      maintenance: updated,
    });
    setErrors((prev) => ({ ...prev, maintenance: errs }));
  };

  const activeCategoryErrors = errors[activeCategory];
  const hasValidationErrors = Object.keys(activeCategoryErrors).length > 0;

  if (loading) {
    return (
      <div className="flex min-h-[400px] flex-col items-center justify-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
        <p className="text-sm font-medium text-zinc-500">
          Loading platform settings...
        </p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">
        <AlertCircle className="mx-auto h-8 w-8 text-rose-600" />
        <h3 className="mt-2 font-bold">Failed to load system settings</h3>
        <p className="mt-1 text-xs text-rose-700 dark:text-rose-300">
          {loadError}
        </p>
        <button
          type="button"
          onClick={handleRetry}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-rose-700"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-20">
      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="fixed top-5 right-5 z-50 flex items-center gap-2.5 rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900 px-4 py-3 text-sm shadow-xl transition-all animate-in fade-in slide-in-from-top-4"
        >
          {toast.type === "success" ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          ) : (
            <AlertCircle className="h-5 w-5 text-rose-600" />
          )}
          <span className="font-medium text-zinc-900 dark:text-zinc-100">
            {toast.message}
          </span>
        </div>
      )}

      {/* Unsaved Changes Guard Modal */}
      <UnsavedChangesModal
        isOpen={showUnsavedModal}
        onClose={() => {
          setShowUnsavedModal(false);
          setPendingTab(null);
        }}
        onDiscardAndProceed={handleDiscardAndSwitch}
        targetCategoryLabel={
          pendingTab ? CATEGORY_LABELS[pendingTab] : "another section"
        }
      />

      {/* Concurrent Conflict Resolution Modal */}
      <ConflictResolutionModal
        isOpen={showConflictModal}
        onClose={() => setShowConflictModal(false)}
        categoryLabel={
          conflictCategory
            ? CATEGORY_LABELS[conflictCategory]
            : CATEGORY_LABELS[activeCategory]
        }
        conflicts={
          activeConflicts.length > 0
            ? activeConflicts
            : conflictCategory
              ? (conflictsByCategory[conflictCategory] ?? [])
              : (conflictsByCategory[activeCategory] ?? [])
        }
        onAcceptServer={handleAcceptServerConflicts}
        onKeepLocal={handleKeepLocalConflicts}
      />

      {/* Settings Change History Audit Modal */}
      <SettingsAuditLogModal
        isOpen={showLogsModal}
        onClose={() => setShowLogsModal(false)}
        metadata={metadata}
        activeCategory={activeCategory}
      />

      {/* Header & Sub-Admin Read-Only Notice */}
      <SettingsHeader
        isSuperAdmin={isSuperAdmin}
        userRole={currentUser?.role}
        onRefresh={handleRefresh}
        isRefreshing={refreshing}
        onOpenLogs={() => setShowLogsModal(true)}
      />

      {/* Category Tabs */}
      <SettingsTabs
        activeCategory={activeCategory}
        onSelectCategory={handleSelectTab}
        dirtyMap={dirtyMap}
        isMaintenanceModeActive={current.maintenance.isMaintenanceMode}
      />

      {/* Unresolved Conflict Banner (shown if modal was dismissed without resolution) */}
      {(conflictsByCategory[activeCategory]?.length ?? 0) > 0 &&
        !showConflictModal && (
          <div
            role="alert"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 rounded-2xl border border-amber-300 bg-amber-50 dark:border-amber-900/60 dark:bg-amber-950/40 p-4 text-amber-950 dark:text-amber-200 shadow-xs animate-in fade-in"
          >
            <div className="flex items-start sm:items-center gap-3">
              <AlertCircle className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5 sm:mt-0" />
              <div>
                <p className="text-sm font-bold">
                  Unresolved Conflict in {CATEGORY_LABELS[activeCategory]}
                </p>
                <p className="text-xs text-amber-800/90 dark:text-amber-300/90">
                  Another administrator modified this section remotely. You must
                  resolve conflicting fields before changes can be saved.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setConflictCategory(activeCategory);
                setActiveConflicts(conflictsByCategory[activeCategory] ?? []);
                setShowConflictModal(true);
              }}
              className="inline-flex shrink-0 items-center justify-center rounded-lg bg-amber-600 hover:bg-amber-700 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors"
            >
              Resolve Conflicts
            </button>
          </div>
        )}

      {/* Category Content Area */}
      <div className="pt-2">
        {activeCategory === "authentication" && (
          <AuthenticationSettingsCard
            settings={current.authentication}
            onChange={handleAuthChange}
            isSuperAdmin={isSuperAdmin}
            errors={errors.authentication}
          />
        )}

        {activeCategory === "notifications" && (
          <NotificationsSettingsCard
            settings={current.notifications}
            onChange={handleNotificationsChange}
            isSuperAdmin={isSuperAdmin}
            errors={errors.notifications}
          />
        )}

        {activeCategory === "api" && (
          <ApiSettingsCard
            settings={current.api}
            onChange={handleApiChange}
            isSuperAdmin={isSuperAdmin}
            errors={errors.api}
          />
        )}

        {activeCategory === "maintenance" && (
          <MaintenanceSettingsCard
            settings={current.maintenance}
            onChange={handleMaintenanceChange}
            isSuperAdmin={isSuperAdmin}
            errors={errors.maintenance}
          />
        )}
      </div>

      {/* Persistent Footer Actions & Metadata */}
      <SettingsFooter
        metadata={metadata[activeCategory]}
        isDirty={isCurrentCategoryDirty}
        isSaving={saving}
        isSuperAdmin={isSuperAdmin}
        onDiscard={handleDiscardCurrent}
        onSave={handleSaveCurrent}
        hasErrors={hasValidationErrors}
        onOpenLogs={() => setShowLogsModal(true)}
        hasRevision={Boolean(metadata[activeCategory]?.updatedAt)}
      />
    </div>
  );
}
