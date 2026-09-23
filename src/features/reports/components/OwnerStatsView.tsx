"use client";

import { useState, useMemo } from "react";
import {
  Users,
  Trash2,
  Scale,
  AlertTriangle,
  Search,
  ArrowUpDown,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { OwnerAnalytics, OwnerItem } from "../types";

interface OwnerStatsViewProps {
  ownerAnalytics: OwnerAnalytics | null;
  isLoading?: boolean;
}

type SortField =
  "totalBins" | "totalWasteKg" | "totalPickups" | "avgFillLevelPct" | "name";
type SortOrder = "asc" | "desc";

function OwnerStatsSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" aria-hidden="true">
      {/* 1. Summary KPI Cards Skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div
            key={i}
            className="p-5 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl shadow-xs space-y-3"
          >
            <div className="flex justify-between items-center">
              <div className="h-3 w-28 rounded bg-slate-200 dark:bg-zinc-800" />
              <div className="h-5 w-5 rounded bg-slate-100 dark:bg-zinc-800" />
            </div>
            <div className="h-8 w-20 rounded-lg bg-slate-200 dark:bg-zinc-800" />
            <div className="h-3 w-36 rounded bg-slate-100 dark:bg-zinc-800" />
          </div>
        ))}
      </div>

      {/* 2. Owners Directory Table Skeleton */}
      <div className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-950 space-y-4">
        <div className="flex flex-col sm:flex-row justify-between gap-4 pb-4 border-b border-zinc-100 dark:border-zinc-800">
          <div className="space-y-1.5">
            <div className="h-4 w-48 rounded bg-slate-200 dark:bg-zinc-800" />
            <div className="h-3 w-64 rounded bg-slate-100 dark:bg-zinc-850" />
          </div>
          <div className="h-10 w-64 rounded-xl bg-slate-100 dark:bg-zinc-800" />
        </div>
        <div className="space-y-3 pt-2">
          {[...Array(6)].map((_, i) => (
            <div
              key={i}
              className="flex items-center justify-between py-3 border-b border-zinc-50 dark:border-zinc-900"
            >
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-full bg-slate-200 dark:bg-zinc-800" />
                <div className="space-y-1">
                  <div className="h-4 w-32 rounded bg-slate-200 dark:bg-zinc-800" />
                  <div className="h-3 w-40 rounded bg-slate-100 dark:bg-zinc-850" />
                </div>
              </div>
              <div className="h-4 w-20 rounded bg-slate-100 dark:bg-zinc-800" />
              <div className="h-4 w-20 rounded bg-slate-100 dark:bg-zinc-800" />
              <div className="h-6 w-20 rounded-full bg-slate-200 dark:bg-zinc-800" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function OwnerStatsView({
  ownerAnalytics,
  isLoading = false,
}: OwnerStatsViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [sortField, setSortField] = useState<SortField>("totalBins");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");

  const summary = ownerAnalytics?.summary ?? {
    totalOwners: 0,
    activeOwners: 0,
    inactiveOwners: 0,
    totalBinsManaged: 0,
    avgBinsPerOwner: 0,
    totalWasteCollectedKg: 0,
    totalWasteCollectedTons: 0,
    avgWastePerOwnerTons: 0,
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("desc");
    }
  };

  const filteredOwners = useMemo(() => {
    const raw = ownerAnalytics?.owners ?? [];
    let list = [...raw];
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (o) =>
          o.name.toLowerCase().includes(q) ||
          o.email.toLowerCase().includes(q) ||
          o.location.toLowerCase().includes(q) ||
          o.phone.toLowerCase().includes(q),
      );
    }

    list.sort((a, b) => {
      let aVal = a[sortField];
      let bVal = b[sortField];

      if (typeof aVal === "string") {
        return sortOrder === "asc"
          ? (aVal as string).localeCompare(bVal as string)
          : (bVal as string).localeCompare(aVal as string);
      }

      aVal = Number(aVal || 0);
      bVal = Number(bVal || 0);
      return sortOrder === "asc" ? aVal - bVal : bVal - aVal;
    });

    return list;
  }, [ownerAnalytics?.owners, searchQuery, sortField, sortOrder]);

  if (isLoading && !ownerAnalytics) {
    return <OwnerStatsSkeleton />;
  }

  return (
    <div
      className={`space-y-6 transition-opacity duration-200 ${
        isLoading ? "opacity-75 pointer-events-none" : "opacity-100"
      }`}
    >
      {/* 1. TOP SUMMARY METRIC CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Owners */}
        <div className="p-5 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl shadow-sm space-y-2 hover:border-slate-300 dark:hover:border-zinc-700 hover:shadow-md transition-all duration-200">
          <div className="flex items-center justify-between text-slate-400 dark:text-zinc-500">
            <span className="text-[10px] font-bold uppercase tracking-wider">
              Total Owners
            </span>
            <Users className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">
            {summary.totalOwners}
          </div>
          <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" />
            {summary.activeOwners} Active (
            {summary.totalOwners > 0
              ? Math.round((summary.activeOwners / summary.totalOwners) * 100)
              : 0}
            %)
          </p>
        </div>

        {/* Total Bins Managed */}
        <div className="p-5 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl shadow-sm space-y-2 hover:border-slate-300 dark:hover:border-zinc-700 hover:shadow-md transition-all duration-200">
          <div className="flex items-center justify-between text-slate-400 dark:text-zinc-500">
            <span className="text-[10px] font-bold uppercase tracking-wider">
              Total Bins Managed
            </span>
            <Trash2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">
            {summary.totalBinsManaged}
          </div>
          <p className="text-xs text-slate-500 dark:text-zinc-400 font-semibold">
            Avg {summary.avgBinsPerOwner} bins / owner
          </p>
        </div>

        {/* Total Waste Collected */}
        <div className="p-5 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl shadow-sm space-y-2 hover:border-slate-300 dark:hover:border-zinc-700 hover:shadow-md transition-all duration-200">
          <div className="flex items-center justify-between text-slate-400 dark:text-zinc-500">
            <span className="text-[10px] font-bold uppercase tracking-wider">
              Total Waste Collected
            </span>
            <Scale className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">
            {summary.totalWasteCollectedTons} Tons
          </div>
          <p className="text-xs text-slate-500 dark:text-zinc-400 font-semibold">
            Avg {summary.avgWastePerOwnerTons} Tons / owner
          </p>
        </div>

        {/* Active Owner Alerts */}
        <div className="p-5 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl shadow-sm space-y-2 hover:border-slate-300 dark:hover:border-zinc-700 hover:shadow-md transition-all duration-200">
          <div className="flex items-center justify-between text-slate-400 dark:text-zinc-500">
            <span className="text-[10px] font-bold uppercase tracking-wider">
              Active Alerts Across Owners
            </span>
            <AlertTriangle className="w-4 h-4 text-amber-500 dark:text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">
            {(ownerAnalytics?.owners ?? []).reduce(
              (sum: number, o: OwnerItem) => sum + (o.activeAlertsCount || 0),
              0,
            )}
          </div>
          <p className="text-xs text-amber-600 dark:text-amber-400 font-semibold">
            Pending operator resolution
          </p>
        </div>
      </div>

      {/* 2. OWNER LEADERBOARD & STATS TABLE */}
      <div className="bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-sm hover:border-slate-300 dark:hover:border-zinc-700 hover:shadow-md transition-all duration-200">
        {/* Header with Search */}
        <div className="p-5 border-b border-slate-100 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              Owner Performance Leaderboard
            </h2>
            <p className="text-xs text-slate-400 dark:text-zinc-500">
              Operational breakdown by enterprise owner & franchise
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search owners..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 text-slate-900 dark:text-white"
            />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-zinc-900/50 border-b border-slate-200 dark:border-zinc-800 text-xs text-slate-400 dark:text-zinc-500 uppercase tracking-wider">
              <tr>
                <th
                  onClick={() => handleSort("name")}
                  className="py-3.5 px-6 font-semibold cursor-pointer hover:text-slate-700 dark:hover:text-zinc-200"
                >
                  <div className="flex items-center gap-1">
                    Owner Details
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th className="py-3.5 px-6 font-semibold">Location</th>
                <th
                  onClick={() => handleSort("totalBins")}
                  className="py-3.5 px-6 font-semibold cursor-pointer hover:text-slate-700 dark:hover:text-zinc-200"
                >
                  <div className="flex items-center gap-1">
                    Bins Managed
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort("avgFillLevelPct")}
                  className="py-3.5 px-6 font-semibold cursor-pointer hover:text-slate-700 dark:hover:text-zinc-200"
                >
                  <div className="flex items-center gap-1">
                    Avg Fill Level
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort("totalPickups")}
                  className="py-3.5 px-6 font-semibold text-right cursor-pointer hover:text-slate-700 dark:hover:text-zinc-200"
                >
                  <div className="flex items-center justify-end gap-1">
                    Pickups
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort("totalWasteKg")}
                  className="py-3.5 px-6 font-semibold text-right cursor-pointer hover:text-slate-700 dark:hover:text-zinc-200"
                >
                  <div className="flex items-center justify-end gap-1">
                    Total Waste
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th className="py-3.5 px-6 font-semibold text-center">
                  Alerts
                </th>
                <th className="py-3.5 px-6 font-semibold text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/60">
              {filteredOwners && filteredOwners.length > 0 ? (
                filteredOwners.map((owner: OwnerItem) => (
                  <tr
                    key={owner.ownerId}
                    className="hover:bg-slate-50/80 dark:hover:bg-zinc-900/40 transition-colors"
                  >
                    <td className="py-4 px-6">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {owner.name}
                      </div>
                      <div className="text-xs text-slate-400 dark:text-zinc-500">
                        {owner.email}
                      </div>
                      {owner.phone && owner.phone !== "N/A" && (
                        <div className="text-[11px] text-slate-400 dark:text-zinc-500">
                          {owner.phone}
                        </div>
                      )}
                    </td>
                    <td className="py-4 px-6 text-xs text-slate-600 dark:text-zinc-300">
                      {owner.location}
                    </td>
                    <td className="py-4 px-6">
                      <div className="font-bold text-slate-900 dark:text-white">
                        {owner.totalBins} Bins
                      </div>
                      <div className="text-[11px] text-slate-400 dark:text-zinc-500">
                        <span className="text-emerald-600 dark:text-emerald-400">
                          {owner.onlineBins} online
                        </span>{" "}
                        &bull;{" "}
                        <span className="text-rose-600 dark:text-rose-400">
                          {owner.offlineBins} offline
                        </span>
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-800 dark:text-zinc-200">
                          {owner.avgFillLevelPct}%
                        </span>
                        <div className="w-16 bg-slate-100 dark:bg-zinc-800 h-2 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${
                              owner.avgFillLevelPct >= 75
                                ? "bg-rose-500"
                                : owner.avgFillLevelPct >= 60
                                  ? "bg-amber-500"
                                  : "bg-emerald-500"
                            }`}
                            style={{ width: `${owner.avgFillLevelPct}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-6 text-right font-bold text-slate-700 dark:text-zinc-300">
                      {owner.totalPickups}
                    </td>
                    <td className="py-4 px-6 text-right font-bold text-blue-600 dark:text-blue-400">
                      {owner.totalWasteTons} Tons
                    </td>
                    <td className="py-4 px-6 text-center">
                      {owner.activeAlertsCount > 0 ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400">
                          {owner.activeAlertsCount}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">0</span>
                      )}
                    </td>
                    <td className="py-4 px-6 text-right">
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-extrabold px-2.5 py-1 rounded-full uppercase tracking-wider ${
                          owner.isActive
                            ? "bg-emerald-100 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400"
                            : "bg-slate-100 text-slate-500 dark:bg-zinc-800 dark:text-zinc-400"
                        }`}
                      >
                        {owner.isActive ? (
                          <>
                            <CheckCircle2 className="w-3 h-3" />
                            Active
                          </>
                        ) : (
                          <>
                            <XCircle className="w-3 h-3" />
                            Inactive
                          </>
                        )}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={8}
                    className="py-8 text-center text-xs text-slate-400"
                  >
                    No owner records found matching search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
