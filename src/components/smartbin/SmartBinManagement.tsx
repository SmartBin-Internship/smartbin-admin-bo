"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  MapPin,
  Radio,
  SignalHigh,
  Trash2,
} from "lucide-react";
import SearchBar from "../common/SearchBar";

type BinStatus = "Healthy" | "Warning" | "Offline";

type BinRecord = {
  id: string;
  name: string;
  fillLevel: number;
  status: BinStatus;
  lastUpdated: string;
};

type StationRecord = {
  id: string;
  name: string;
  location: string;
  district: string;
  supervisor: string;
  status: "Online" | "Maintenance";
  bins: BinRecord[];
};

const stationRecords: StationRecord[] = [
  {
    id: "central-market",
    name: "Central Market Station",
    location: "Lot A, Central Market",
    district: "Central District",
    supervisor: "Amina Hassan",
    status: "Online",
    bins: [
      {
        id: "BIN-101",
        name: "North Gate Bin",
        fillLevel: 84,
        status: "Warning",
        lastUpdated: "2 min ago",
      },
      {
        id: "BIN-102",
        name: "Food Court Bin",
        fillLevel: 93,
        status: "Healthy",
        lastUpdated: "1 min ago",
      },
      {
        id: "BIN-103",
        name: "Loading Dock Bin",
        fillLevel: 46,
        status: "Healthy",
        lastUpdated: "5 min ago",
      },
    ],
  },
  {
    id: "harbor-front",
    name: "Harbor Front Station",
    location: "Pier 4, Harbor Road",
    district: "Harbor Zone",
    supervisor: "Fatima Noor",
    status: "Online",
    bins: [
      {
        id: "BIN-201",
        name: "Dock Bin",
        fillLevel: 62,
        status: "Healthy",
        lastUpdated: "4 min ago",
      },
      {
        id: "BIN-202",
        name: "Visitor Bin",
        fillLevel: 89,
        status: "Warning",
        lastUpdated: "3 min ago",
      },
      {
        id: "BIN-203",
        name: "Security Gate Bin",
        fillLevel: 28,
        status: "Healthy",
        lastUpdated: "6 min ago",
      },
    ],
  },
  {
    id: "north-garden",
    name: "North Garden Station",
    location: "Garden Promenade",
    district: "North Sector",
    supervisor: "David Kim",
    status: "Maintenance",
    bins: [
      {
        id: "BIN-301",
        name: "Main Walk Bin",
        fillLevel: 15,
        status: "Offline",
        lastUpdated: "18 min ago",
      },
      {
        id: "BIN-302",
        name: "Cafe Bin",
        fillLevel: 54,
        status: "Healthy",
        lastUpdated: "9 min ago",
      },
      {
        id: "BIN-303",
        name: "Parking Bin",
        fillLevel: 71,
        status: "Warning",
        lastUpdated: "11 min ago",
      },
    ],
  },
];

const statusStyles: Record<BinStatus | StationRecord["status"], string> = {
  Healthy:
    "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300",
  Warning:
    "bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-300",
  Offline: "bg-rose-50 text-rose-700 dark:bg-rose-950/20 dark:text-rose-300",
  Online:
    "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300",
  Maintenance: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
};

export default function SmartBinManagement() {
  const [selectedStationId, setSelectedStationId] = useState(
    stationRecords[0].id,
  );
  const [searchTerm, setSearchTerm] = useState("");

  const selectedStation =
    stationRecords.find((station) => station.id === selectedStationId) ??
    stationRecords[0];

  const filteredStations = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    if (!query) {
      return stationRecords;
    }

    return stationRecords.filter((station) => {
      return [
        station.name,
        station.location,
        station.district,
        station.supervisor,
        ...station.bins.map((bin) => bin.name),
      ]
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [searchTerm]);

  const visibleBins = selectedStation.bins.filter((bin) => {
    const query = searchTerm.trim().toLowerCase();

    if (!query) {
      return true;
    }

    return [
      bin.id,
      bin.name,
      bin.status,
      selectedStation.name,
      selectedStation.location,
    ]
      .join(" ")
      .toLowerCase()
      .includes(query);
  });

  const totalBins = stationRecords.reduce(
    (count, station) => count + station.bins.length,
    0,
  );
  const warningBins = stationRecords.reduce(
    (count, station) =>
      count + station.bins.filter((bin) => bin.status === "Warning").length,
    0,
  );
  const offlineBins = stationRecords.reduce(
    (count, station) =>
      count + station.bins.filter((bin) => bin.status === "Offline").length,
    0,
  );

  return (
    <div className="space-y-6 p-6">
      <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-blue-600 dark:bg-blue-950/30 dark:text-blue-400">
              <MapPin className="h-3.5 w-3.5" />
              SmartBin Station Management
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                Bins organized by station location
              </h1>
              <p className="mt-1 max-w-2xl text-sm text-zinc-600 dark:text-zinc-400">
                View every SmartBin grouped by its station, so location and fill
                status stay together.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 sm:min-w-[24rem]">
            <div className="rounded-xl bg-zinc-50 px-4 py-3 dark:bg-zinc-900/60">
              <p className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                Stations
              </p>
              <p className="mt-1 text-2xl font-bold text-zinc-900 dark:text-zinc-50">
                {stationRecords.length}
              </p>
            </div>
            <div className="rounded-xl bg-zinc-50 px-4 py-3 dark:bg-zinc-900/60">
              <p className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                Bins
              </p>
              <p className="mt-1 text-2xl font-bold text-zinc-900 dark:text-zinc-50">
                {totalBins}
              </p>
            </div>
            <div className="rounded-xl bg-zinc-50 px-4 py-3 dark:bg-zinc-900/60">
              <p className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                Alerts
              </p>
              <p className="mt-1 text-2xl font-bold text-zinc-900 dark:text-zinc-50">
                {warningBins + offlineBins}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="inline-flex rounded-2xl bg-zinc-100 p-1 dark:bg-zinc-900">
            <button className="rounded-xl bg-white px-4 py-2 text-sm font-medium text-zinc-900 shadow-sm dark:bg-zinc-950 dark:text-zinc-50">
              All Locations
            </button>
            <button className="rounded-xl px-4 py-2 text-sm font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-50">
              Active Stations
            </button>
            <button className="rounded-xl px-4 py-2 text-sm font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-50">
              Maintenance
            </button>
          </div>

          <div className="w-full max-w-md">
            <SearchBar
              value={searchTerm}
              onChange={setSearchTerm}
              placeholder="Search by station, bin, location, or supervisor..."
              size="md"
              ariaLabel="Search stations or bins"
            />
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                Stations by location
              </h2>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                Choose a station to inspect its bins.
              </p>
            </div>
            <Radio className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
          </div>

          <div className="space-y-3">
            {filteredStations.map((station) => {
              const isActive = station.id === selectedStation.id;
              const healthyCount = station.bins.filter(
                (bin) => bin.status === "Healthy",
              ).length;

              return (
                <button
                  key={station.id}
                  type="button"
                  onClick={() => setSelectedStationId(station.id)}
                  className={`w-full rounded-2xl border p-4 text-left transition-colors ${
                    isActive
                      ? "border-emerald-200 bg-emerald-50/60 dark:border-emerald-900/60 dark:bg-emerald-950/20"
                      : "border-zinc-200 bg-zinc-50/70 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900/30 dark:hover:border-zinc-700"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-zinc-900 dark:text-zinc-50">
                        {station.name}
                      </p>
                      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                        {station.location}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyles[station.status]}`}
                    >
                      {station.status}
                    </span>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 dark:bg-zinc-950/80">
                      <SignalHigh className="h-3.5 w-3.5" />
                      {station.bins.length} bins
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 dark:bg-zinc-950/80">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {healthyCount} healthy
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 dark:bg-zinc-950/80">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      {
                        station.bins.filter((bin) => bin.status !== "Healthy")
                          .length
                      }{" "}
                      attention
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                {selectedStation.name}
              </h2>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                {selectedStation.location}
              </p>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyles[selectedStation.status]}`}
            >
              {selectedStation.status}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-zinc-50 p-4 dark:bg-zinc-900/60">
              <p className="text-xs uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                District
              </p>
              <p className="mt-1 text-sm font-medium text-zinc-900 dark:text-zinc-50">
                {selectedStation.district}
              </p>
            </div>
            <div className="rounded-xl bg-zinc-50 p-4 dark:bg-zinc-900/60">
              <p className="text-xs uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                Supervisor
              </p>
              <p className="mt-1 text-sm font-medium text-zinc-900 dark:text-zinc-50">
                {selectedStation.supervisor}
              </p>
            </div>
            <div className="rounded-xl bg-zinc-50 p-4 dark:bg-zinc-900/60">
              <p className="text-xs uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                Live bins
              </p>
              <p className="mt-1 text-sm font-medium text-zinc-900 dark:text-zinc-50">
                {visibleBins.length}
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {visibleBins.map((bin) => (
              <div
                key={bin.id}
                className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-900/40"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-zinc-900 dark:text-zinc-50">
                      {bin.name}
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      {bin.id}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${statusStyles[bin.status]}`}
                  >
                    {bin.status}
                  </span>
                </div>

                <div className="mt-4 space-y-2">
                  <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                    <span>Fill level</span>
                    <span>{bin.fillLevel}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-zinc-200 dark:bg-zinc-800">
                    <div
                      className={`h-2 rounded-full ${
                        bin.fillLevel >= 90
                          ? "bg-rose-500"
                          : bin.fillLevel >= 75
                            ? "bg-amber-500"
                            : "bg-emerald-500"
                      }`}
                      style={{ width: `${bin.fillLevel}%` }}
                    />
                  </div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Last updated {bin.lastUpdated}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
        <div className="border-b border-zinc-200 px-6 py-4 dark:border-zinc-800">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            All stations in the current location set
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-zinc-200 dark:divide-zinc-800">
            <thead className="bg-zinc-50 dark:bg-zinc-900/60">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Station
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Location
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Bins
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Alerts
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {filteredStations.map((station) => {
                const alerts = station.bins.filter(
                  (bin) => bin.status !== "Healthy",
                ).length;

                return (
                  <tr
                    key={station.id}
                    className="hover:bg-zinc-50 dark:hover:bg-zinc-900/40"
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300">
                          <Trash2 className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="font-medium text-zinc-900 dark:text-zinc-50">
                            {station.name}
                          </p>
                          <p className="text-sm text-zinc-500 dark:text-zinc-400">
                            Supervisor {station.supervisor}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-zinc-600 dark:text-zinc-400">
                      {station.location}
                    </td>
                    <td className="px-6 py-4 text-sm text-zinc-600 dark:text-zinc-400">
                      {station.bins.length}
                    </td>
                    <td className="px-6 py-4 text-sm text-zinc-600 dark:text-zinc-400">
                      {alerts}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
