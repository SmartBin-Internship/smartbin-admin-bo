"use client";

import React, { useEffect, useState, useCallback } from "react";
import { AlertTriangle, Loader2, PowerOff } from "lucide-react";
import {
  fetchCategorySettings,
  fetchPublicMaintenance,
  updateCategorySettings,
  MAINTENANCE_STATUS_EVENT,
  SETTINGS_UPDATED_EVENT,
  SettingsConflictError,
} from "@/services/settings.service";
import { getStoredUser, isSuperAdminRole } from "@/services/auth.service";
import { Button } from "@/components/ui/button";

export const MaintenanceBanner: React.FC = () => {
  const [isMaintenanceActive, setIsMaintenanceActive] =
    useState<boolean>(false);
  const [isDeactivating, setIsDeactivating] = useState<boolean>(false);
  const [revisionToken, setRevisionToken] = useState<string | null>(null);
  const [conflictNotice, setConflictNotice] = useState<string | null>(null);
  const [isSuperAdmin, setIsSuperAdmin] = useState<boolean>(() => {
    const user = getStoredUser();
    return isSuperAdminRole(user?.role);
  });

  const checkUserRole = useCallback(() => {
    const user = getStoredUser();
    setIsSuperAdmin(isSuperAdminRole(user?.role));
  }, []);

  const refreshStatus = useCallback(() => {
    fetchPublicMaintenance()
      .then((res) => {
        setIsMaintenanceActive(res.isMaintenanceMode);
        if (res.isMaintenanceMode && isSuperAdmin) {
          fetchCategorySettings<{ isMaintenanceMode: boolean }>("maintenance")
            .then((cat) => {
              if (cat?.updatedAt) {
                setRevisionToken(cat.updatedAt);
              }
            })
            .catch(() => {
              // Ignore background category fetch failure
            });
        }
      })
      .catch(() => {
        // Background check failed; leave current status unchanged
      });
  }, [isSuperAdmin]);

  useEffect(() => {
    refreshStatus();

    // Listen to local auth changes
    const handleAuthChange = () => checkUserRole();
    window.addEventListener("auth-change", handleAuthChange);
    window.addEventListener("storage", handleAuthChange);

    // Listen to settings update events
    const handleMaintenanceEvent = (e: Event) => {
      const customEvent = e as CustomEvent<{
        isMaintenanceMode?: boolean;
        updatedAt?: string;
      }>;
      if (
        customEvent.detail &&
        typeof customEvent.detail.isMaintenanceMode === "boolean"
      ) {
        setIsMaintenanceActive(customEvent.detail.isMaintenanceMode);
        if (customEvent.detail.updatedAt) {
          setRevisionToken(customEvent.detail.updatedAt);
        }
      } else {
        refreshStatus();
      }
    };

    const handleSettingsUpdated = (e: Event) => {
      const customEvent = e as CustomEvent<{
        category?: string;
        data?: {
          updatedAt?: string;
          values?: { isMaintenanceMode?: boolean };
        };
      }>;
      if (customEvent.detail?.category === "maintenance") {
        if (customEvent.detail.data?.updatedAt) {
          setRevisionToken(customEvent.detail.data.updatedAt);
          if (
            typeof customEvent.detail.data.values?.isMaintenanceMode ===
            "boolean"
          ) {
            setIsMaintenanceActive(
              Boolean(customEvent.detail.data.values.isMaintenanceMode),
            );
            return;
          }
        }
        refreshStatus();
      }
    };

    window.addEventListener(MAINTENANCE_STATUS_EVENT, handleMaintenanceEvent);
    window.addEventListener(SETTINGS_UPDATED_EVENT, handleSettingsUpdated);

    return () => {
      window.removeEventListener("auth-change", handleAuthChange);
      window.removeEventListener("storage", handleAuthChange);
      window.removeEventListener(
        MAINTENANCE_STATUS_EVENT,
        handleMaintenanceEvent,
      );
      window.removeEventListener(SETTINGS_UPDATED_EVENT, handleSettingsUpdated);
    };
  }, [checkUserRole, refreshStatus]);

  const handleDeactivate = async () => {
    if (!isSuperAdmin || isDeactivating) return;

    try {
      setIsDeactivating(true);
      setConflictNotice(null);

      // Use cached revision when available.
      // Otherwise, acquire one before allowing the mutation.
      let token = revisionToken;

      if (!token) {
        try {
          const currentCategory = await fetchCategorySettings<{
            isMaintenanceMode: boolean;
          }>("maintenance");

          token = currentCategory?.updatedAt ?? null;

          if (!token) {
            throw new Error("Maintenance revision token is unavailable");
          }

          setRevisionToken(token);

          // Already deactivated remotely.
          if (!currentCategory.values?.isMaintenanceMode) {
            setIsMaintenanceActive(false);
            return;
          }
        } catch (err) {
          console.error(
            "Unable to verify maintenance settings before deactivation:",
            err,
          );

          setConflictNotice(
            "Unable to verify the current maintenance settings. Please try again.",
          );

          return;
        }
      }

      // Never perform the mutation without a concurrency token.
      if (!token) {
        setConflictNotice(
          "Unable to verify the current maintenance settings. Please try again.",
        );
        return;
      }

      await updateCategorySettings(
        "maintenance",
        { isMaintenanceMode: false },
        token,
      );

      setIsMaintenanceActive(false);
      setRevisionToken(null);
    } catch (err) {
      if (err instanceof SettingsConflictError) {
        setConflictNotice(
          "Maintenance settings were modified by another administrator. Status refreshed.",
        );

        await refreshStatus();
      } else {
        console.error("Failed to deactivate maintenance mode:", err);

        setConflictNotice(
          "Failed to deactivate maintenance mode. Please try again.",
        );
      }
    } finally {
      setIsDeactivating(false);
    }
  };

  if (!isMaintenanceActive) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="sticky top-0 z-30 flex items-center justify-between border-b border-amber-300 bg-amber-500 px-4 py-2.5 text-zinc-950 shadow-sm"
    >
      <div className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold flex-wrap">
        <AlertTriangle className="h-4 w-4 shrink-0 text-zinc-950 animate-pulse" />
        <span>⚠️ Maintenance Mode is currently ACTIVE.</span>
        <span className="hidden md:inline font-normal text-zinc-900 text-xs">
          Non-Super Admin access is restricted.
        </span>
        {conflictNotice && (
          <span className="text-xs font-bold text-red-950 bg-amber-300 px-2 py-0.5 rounded border border-amber-600">
            {conflictNotice}
          </span>
        )}
      </div>

      {isSuperAdmin && (
        <Button
          type="button"
          size="sm"
          onClick={handleDeactivate}
          disabled={isDeactivating}
          className="h-7 px-2.5 text-xs font-bold bg-zinc-950 text-white hover:bg-zinc-800 shadow-xs gap-1.5 transition-colors shrink-0"
        >
          {isDeactivating ? (
            <>
              <Loader2 className="h-3 w-3 animate-spin" />
              Deactivating...
            </>
          ) : (
            <>
              <PowerOff className="h-3 w-3" />
              Deactivate
            </>
          )}
        </Button>
      )}
    </div>
  );
};
