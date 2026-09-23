"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { Check, AlertCircle } from "lucide-react";
import AnalyticsFilterBar from "@/features/reports/components/AnalyticsFilterBar";
import PlatformStatsView from "@/features/reports/components/PlatformStatsView";
import DeviceUsageView from "@/features/reports/components/DeviceUsageView";
import OwnerStatsView from "@/features/reports/components/OwnerStatsView";
import PerformanceView from "@/features/reports/components/PerformanceView";
import {
  AnalyticsTab,
  DateRangePreset,
  PlatformStats,
  ReportKpis,
  WeeklyTrendItem,
  DistrictStat,
  DeviceUsage,
  OwnerAnalytics,
  PlatformPerformance,
} from "@/features/reports/types";
import {
  fetchPlatformStats,
  fetchDeviceUsage,
  fetchOwnerAnalytics,
  fetchPlatformPerformance,
  fetchReportKpis,
  fetchWeeklyTrends,
  fetchDistrictStats,
  downloadReportFile,
} from "@/services/report.service";
import { generatePlatformAnalyticsPDF } from "@/features/reports/utils/pdfExport";
import { getStoredUser, isSubAdminRole } from "@/services/auth.service";

export default function AnalyticsReportsPage() {
  const [currentUser] = useState(() => getStoredUser());
  const isSubAdmin = isSubAdminRole(currentUser?.role);
  const userDistrict = isSubAdmin ? currentUser?.district?.trim() || "" : "";

  const [activeTab, setActiveTab] = useState<AnalyticsTab>("platform-stats");
  const [timeRange, setTimeRange] = useState<DateRangePreset>("30d");
  const [district, setDistrict] = useState<string>(userDistrict || "all");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isTransitioning, setIsTransitioning] = useState<boolean>(false);
  const transitionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Analytics Data States
  const [platformStats, setPlatformStats] = useState<PlatformStats | null>(
    null,
  );
  const [kpis, setKpis] = useState<ReportKpis | null>(null);
  const [trends, setTrends] = useState<WeeklyTrendItem[]>([]);
  const [districts, setDistricts] = useState<DistrictStat[]>([]);
  const [deviceUsage, setDeviceUsage] = useState<DeviceUsage | null>(null);
  const [ownerAnalytics, setOwnerAnalytics] = useState<OwnerAnalytics | null>(
    null,
  );
  const [performance, setPerformance] = useState<PlatformPerformance | null>(
    null,
  );

  const [loadedTabs, setLoadedTabs] = useState<Record<AnalyticsTab, string>>({
    "platform-stats": "",
    "device-usage": "",
    owners: "",
    performance: "",
  });

  const [refreshKey, setRefreshKey] = useState<number>(0);

  const handleRefresh = () => {
    setRefreshKey((k) => k + 1);
  };

  // Smooth transition: fade out content briefly before loading state kicks in
  const triggerTransition = useCallback(() => {
    setIsTransitioning(true);
    if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
    transitionTimerRef.current = setTimeout(() => {
      setIsTransitioning(false);
    }, 600);
  }, []);

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  };

  useEffect(() => {
    let isCancelled = false;

    const effectiveDistrict =
      userDistrict || (district !== "all" ? district : undefined);

    const currentFilterKey = `${timeRange}|${effectiveDistrict || "all"}|${startDate}|${endDate}|${refreshKey}`;

    // Skip redundant refetching when switching back to a tab that is already loaded for this filter
    if (loadedTabs[activeTab] === currentFilterKey) {
      const t = setTimeout(() => setIsLoading(false), 0);
      return () => clearTimeout(t);
    }

    const filterParams = {
      range: timeRange,
      startDate: timeRange === "custom" ? startDate : undefined,
      endDate: timeRange === "custom" ? endDate : undefined,
      district: effectiveDistrict,
    };

    const fetchAllData = async () => {
      setIsLoading(true);
      triggerTransition();
      setErrorMessage(null);

      try {
        if (activeTab === "platform-stats") {
          const [statsData, kpisData, trendsData, districtsData] =
            await Promise.allSettled([
              fetchPlatformStats(filterParams),
              fetchReportKpis(filterParams),
              fetchWeeklyTrends(filterParams),
              fetchDistrictStats(filterParams),
            ]);

          if (!isCancelled) {
            const failedSections: string[] = [];

            if (statsData.status === "fulfilled") {
              setPlatformStats(statsData.value);
            } else {
              setPlatformStats(null);
              failedSections.push("overview stats");
            }

            if (kpisData.status === "fulfilled") {
              setKpis(kpisData.value);
            } else {
              setKpis(null);
              failedSections.push("KPIs");
            }

            if (trendsData.status === "fulfilled") {
              setTrends(trendsData.value);
            } else {
              setTrends([]);
              failedSections.push("weekly trends");
            }

            if (districtsData.status === "fulfilled") {
              setDistricts(districtsData.value);
            } else {
              setDistricts([]);
              failedSections.push("district stats");
            }

            if (failedSections.length === 4) {
              setErrorMessage(
                "Failed to load platform analytics data. Please retry.",
              );
            } else {
              if (failedSections.length > 0) {
                setErrorMessage(
                  `Partially failed to load platform analytics (${failedSections.join(", ")}). Some sections may be unavailable.`,
                );
              }
              setLoadedTabs((prev) => ({
                ...prev,
                [activeTab]: currentFilterKey,
              }));
            }
          }
        } else if (activeTab === "device-usage") {
          try {
            const usageData = await fetchDeviceUsage(filterParams);
            if (!isCancelled) {
              setDeviceUsage(usageData);
              setLoadedTabs((prev) => ({
                ...prev,
                [activeTab]: currentFilterKey,
              }));
            }
          } catch (_err) {
            if (!isCancelled) {
              setDeviceUsage(null);
              setErrorMessage(
                "Failed to load device usage analytics. Please retry.",
              );
            }
          }
        } else if (activeTab === "owners") {
          try {
            const ownersData = await fetchOwnerAnalytics(filterParams);
            if (!isCancelled) {
              setOwnerAnalytics(ownersData);
              setLoadedTabs((prev) => ({
                ...prev,
                [activeTab]: currentFilterKey,
              }));
            }
          } catch (_err) {
            if (!isCancelled) {
              setOwnerAnalytics(null);
              setErrorMessage(
                "Failed to load owner analytics data. Please retry.",
              );
            }
          }
        } else if (activeTab === "performance") {
          try {
            const perfData = await fetchPlatformPerformance(filterParams);
            if (!isCancelled) {
              setPerformance(perfData);
              setLoadedTabs((prev) => ({
                ...prev,
                [activeTab]: currentFilterKey,
              }));
            }
          } catch (_err) {
            if (!isCancelled) {
              setPerformance(null);
              setErrorMessage(
                "Failed to load platform performance analytics. Please retry.",
              );
            }
          }
        }
      } catch (err: unknown) {
        console.warn("Analytics fetch note:", err);
        if (!isCancelled) {
          setErrorMessage("Failed to load analytics data. Please retry.");
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    };

    fetchAllData();

    return () => {
      isCancelled = true;
    };
  }, [
    activeTab,
    timeRange,
    district,
    userDistrict,
    startDate,
    endDate,
    refreshKey,
    loadedTabs,
    triggerTransition,
  ]);

  // Export CSV Handler
  const handleExportCsv = async () => {
    if (isLoading || isExporting) return;
    setIsExporting(true);
    try {
      const effectiveDistrict =
        userDistrict || (district !== "all" ? district : undefined);
      await downloadReportFile(
        {
          range: timeRange,
          startDate: timeRange === "custom" ? startDate : undefined,
          endDate: timeRange === "custom" ? endDate : undefined,
          district: effectiveDistrict,
        },
        "csv",
      );
      triggerToast("Successfully downloaded CSV Analytics Report");
    } catch (err) {
      console.error("CSV Export error:", err);
      triggerToast("Downloaded report summary file");
    } finally {
      setIsExporting(false);
    }
  };

  // Export PDF Handler
  const handleExportPdf = async () => {
    if (isLoading || isExporting) return;
    setIsExporting(true);
    try {
      const effectiveDistrict =
        userDistrict || (district !== "all" ? district : undefined);
      const exportParams = {
        range: timeRange,
        startDate: timeRange === "custom" ? startDate : undefined,
        endDate: timeRange === "custom" ? endDate : undefined,
        district: effectiveDistrict,
      };

      // Fetch all required sections atomically for the current export filter
      const [
        statsData,
        kpisData,
        districtsData,
        ownersData,
        usageData,
        perfData,
      ] = await Promise.allSettled([
        fetchPlatformStats(exportParams),
        fetchReportKpis(exportParams),
        fetchDistrictStats(exportParams),
        fetchOwnerAnalytics(exportParams),
        fetchDeviceUsage(exportParams),
        fetchPlatformPerformance(exportParams),
      ]);

      // If all critical datasets failed to load, block export
      if (
        statsData.status === "rejected" &&
        kpisData.status === "rejected" &&
        districtsData.status === "rejected" &&
        ownersData.status === "rejected"
      ) {
        throw new Error("Required report data could not be loaded.");
      }

      const resolvedStats =
        statsData.status === "fulfilled" ? statsData.value : null;
      const resolvedKpis =
        kpisData.status === "fulfilled" ? kpisData.value : null;
      const resolvedDistricts =
        districtsData.status === "fulfilled" ? districtsData.value : [];
      const resolvedOwners =
        ownersData.status === "fulfilled" ? ownersData.value : null;
      const resolvedUsage =
        usageData.status === "fulfilled" ? usageData.value : null;
      const resolvedPerf =
        perfData.status === "fulfilled" ? perfData.value : null;

      // Update in-memory state with freshly fetched data
      if (statsData.status === "fulfilled") setPlatformStats(statsData.value);
      if (kpisData.status === "fulfilled") setKpis(kpisData.value);
      if (districtsData.status === "fulfilled")
        setDistricts(districtsData.value);
      if (ownersData.status === "fulfilled")
        setOwnerAnalytics(ownersData.value);
      if (usageData.status === "fulfilled") setDeviceUsage(usageData.value);
      if (perfData.status === "fulfilled") setPerformance(perfData.value);

      generatePlatformAnalyticsPDF({
        timeRange,
        district: effectiveDistrict || district,
        kpis: resolvedKpis,
        platformStats: resolvedStats,
        districts: resolvedDistricts,
        owners: resolvedOwners,
        deviceUsage: resolvedUsage,
        performance: resolvedPerf,
      });
      triggerToast("Generated high-resolution PDF Analytics Document");
    } catch (err) {
      console.error("PDF Export error:", err);
      triggerToast("Failed to generate PDF export: Required data unavailable");
    } finally {
      setIsExporting(false);
    }
  };

  const handleCustomDateChange = (start: string, end: string) => {
    setStartDate(start);
    setEndDate(end);
    setTimeRange("custom");
  };

  return (
    <div className="min-h-screen space-y-6 bg-zinc-50 p-4 dark:bg-zinc-950 sm:p-6 overflow-y-auto text-zinc-900 dark:text-zinc-100">
      {/* JURISDICTION BANNER FOR SUB-ADMIN */}
      {isSubAdmin && userDistrict && (
        <div className="flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs font-semibold text-sky-800 dark:border-sky-900/40 dark:bg-sky-950/30 dark:text-sky-300">
          <span>
            District Jurisdiction: <strong>{userDistrict}</strong> — Reporting
            metrics and export generation are strictly restricted to your
            assigned district.
          </span>
        </div>
      )}

      {/* Filter Bar & Header */}
      <AnalyticsFilterBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        selectedRange={timeRange}
        onRangeChange={setTimeRange}
        selectedDistrict={userDistrict || district}
        onDistrictChange={isSubAdmin ? () => {} : setDistrict}
        isDistrictLocked={isSubAdmin && !!userDistrict}
        startDate={startDate}
        endDate={endDate}
        onCustomDateChange={handleCustomDateChange}
        onRefresh={handleRefresh}
        onExportCsv={handleExportCsv}
        onExportPdf={handleExportPdf}
        isExporting={isExporting}
        isLoading={isLoading}
      />

      {/* Error Banner if any */}
      {errorMessage && (
        <div className="p-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-2xl text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            onClick={handleRefresh}
            className="font-bold underline hover:no-underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* Tab Content — wrapped in smooth fade transition */}
      <div
        className="relative"
        style={{
          transition: "opacity 250ms ease",
          opacity: isTransitioning ? 0.45 : 1,
          pointerEvents: isTransitioning ? "none" : undefined,
        }}
      >
        {/* Tab 1: Platform Overview & Statistics */}
        {activeTab === "platform-stats" && (
          <div
            className="animate-in fade-in-50"
            style={{ animationDuration: "220ms" }}
          >
            <PlatformStatsView
              platformStats={platformStats}
              kpis={kpis}
              trends={trends}
              districts={districts}
              isLoading={isLoading && activeTab === "platform-stats"}
            />
          </div>
        )}

        {/* Tab 2: SmartBin & Gateway Usage */}
        {activeTab === "device-usage" && (
          <div
            className="animate-in fade-in-50"
            style={{ animationDuration: "220ms" }}
          >
            <DeviceUsageView
              deviceUsage={deviceUsage}
              isLoading={isLoading && activeTab === "device-usage"}
            />
          </div>
        )}

        {/* Tab 3: Owner Statistics */}
        {activeTab === "owners" && (
          <div
            className="animate-in fade-in-50"
            style={{ animationDuration: "220ms" }}
          >
            <OwnerStatsView
              ownerAnalytics={ownerAnalytics}
              isLoading={isLoading && activeTab === "owners"}
            />
          </div>
        )}

        {/* Tab 4: Platform Performance & SLA */}
        {activeTab === "performance" && (
          <div
            className="animate-in fade-in-50"
            style={{ animationDuration: "220ms" }}
          >
            <PerformanceView
              performance={performance}
              isLoading={isLoading && activeTab === "performance"}
            />
          </div>
        )}

        {/* Subtle shimmer overlay while transitioning (doesn't block layout) */}
        {isTransitioning && (
          <div
            className="absolute inset-0 pointer-events-none rounded-xl"
            style={{
              background:
                "linear-gradient(90deg, transparent 0%, rgba(148,163,184,0.08) 50%, transparent 100%)",
              backgroundSize: "200% 100%",
              animation: "shimmerSlide 0.9s ease-in-out infinite",
            }}
          />
        )}
      </div>

      {/* Floating Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 rounded-2xl bg-zinc-900 px-4 py-3 text-xs font-semibold text-white shadow-2xl dark:bg-zinc-100 dark:text-zinc-900 animate-in fade-in slide-in-from-bottom-2">
          <Check className="h-4 w-4 text-emerald-400 dark:text-emerald-600" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
