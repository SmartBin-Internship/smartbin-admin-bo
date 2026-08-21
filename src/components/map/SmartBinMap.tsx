"use client";

import React from "react";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import { MapPin } from "lucide-react";

if (typeof window !== "undefined") {
  // Merge Leaflet default icon options to resolve path issues in Next.js bundle
  L.Icon.Default.mergeOptions({
    iconRetinaUrl:
      "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png",
    iconUrl:
      "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png",
    shadowUrl:
      "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
  });
}

export type AdminHardwareStatus =
  "online" | "offline" | "unprovisioned" | "maintenance" | string;

export interface BinMarker {
  id: string;
  latitude: number;
  longitude: number;
  status: AdminHardwareStatus;
  name: string;
  locationName?: string;
  batteryPct?: number | null;
  recordedAt?: string | null;
}

interface SmartBinMapProps {
  bins: BinMarker[];
  center?: [number, number];
  zoom?: number;
}

export interface HardwareStatusConfig {
  label: string;
  focus: string;
  description: string;
  color: string;
  badgeBg: string;
  badgeText: string;
  border: string;
  focusBg: string;
  focusText: string;
}

export const HARDWARE_STATUS_MAP: Record<
  "online" | "offline" | "unprovisioned" | "maintenance",
  HardwareStatusConfig
> = {
  online: {
    label: "Active / Online",
    focus: "Telemetry",
    description: "Bin sensor is registered and actively sending pings.",
    color: "#22c55e", // Green
    badgeBg: "bg-emerald-50 dark:bg-emerald-950/40",
    badgeText: "text-emerald-700 dark:text-emerald-300",
    border: "border-emerald-200 dark:border-emerald-800",
    focusBg: "bg-emerald-100 dark:bg-emerald-900/50",
    focusText: "text-emerald-800 dark:text-emerald-200",
  },
  offline: {
    label: "Offline / No Signal",
    focus: "Hardware Health",
    description:
      "Bin hasn't sent a telemetry ping in > 24 hours (hardware or battery issue).",
    color: "#ef4444", // Red
    badgeBg: "bg-rose-50 dark:bg-rose-950/40",
    badgeText: "text-rose-700 dark:text-rose-300",
    border: "border-rose-200 dark:border-rose-800",
    focusBg: "bg-rose-100 dark:bg-rose-900/50",
    focusText: "text-rose-800 dark:text-rose-200",
  },
  unprovisioned: {
    label: "Unprovisioned / Pending",
    focus: "Onboarding",
    description:
      "Bin is registered in the database but hasn't received its first ping yet.",
    color: "#a855f7", // Purple
    badgeBg: "bg-purple-50 dark:bg-purple-950/40",
    badgeText: "text-purple-700 dark:text-purple-300",
    border: "border-purple-200 dark:border-purple-800",
    focusBg: "bg-purple-100 dark:bg-purple-900/50",
    focusText: "text-purple-800 dark:text-purple-200",
  },
  maintenance: {
    label: "Maintenance / Disabled",
    focus: "Management",
    description:
      "Bin has been manually set to maintenance or disabled by an admin/owner.",
    color: "#f97316", // Orange
    badgeBg: "bg-orange-50 dark:bg-orange-950/40",
    badgeText: "text-orange-700 dark:text-orange-300",
    border: "border-orange-200 dark:border-orange-800",
    focusBg: "bg-orange-100 dark:bg-orange-900/50",
    focusText: "text-orange-800 dark:text-orange-200",
  },
};

export function getHardwareStatusKey(
  rawStatus: string,
): "online" | "offline" | "unprovisioned" | "maintenance" {
  const s = (rawStatus || "").toLowerCase().trim();

  // 1. Unprovisioned / Pending Setup
  if (
    s === "unprovisioned" ||
    s === "pending" ||
    s === "not_provisioned" ||
    s === "registered"
  ) {
    return "unprovisioned";
  }

  // 2. Maintenance / Manually Disabled
  if (
    s === "maintenance" ||
    s === "disabled" ||
    s === "inactive" ||
    s === "under_repair"
  ) {
    return "maintenance";
  }

  // 3. Offline / Communication Loss
  if (
    s === "offline" ||
    s === "no_signal" ||
    s === "disconnected" ||
    s === "timeout"
  ) {
    return "offline";
  }

  // 4. Default: Any bin sending valid telemetry (whether empty, warning, or full) is "Online" for Admin
  return "online";
}

const SmartBinMap: React.FC<SmartBinMapProps> = ({
  bins,
  center = [11.5564, 104.9282],
  zoom = 13,
}) => {
  const [activeFilter, setActiveFilter] = React.useState<string | null>(null);

  // Compute status counts for the legend cards
  const statusCounts = React.useMemo(() => {
    const counts: Record<string, number> = {
      online: 0,
      offline: 0,
      unprovisioned: 0,
      maintenance: 0,
    };
    bins.forEach((b) => {
      const key = getHardwareStatusKey(b.status);
      counts[key] = (counts[key] || 0) + 1;
    });
    return counts;
  }, [bins]);

  const handleCardClick = (statusKey: string) => {
    setActiveFilter((prev) => (prev === statusKey ? null : statusKey));
  };

  return (
    <div className="space-y-4 w-full">
      <div className="relative w-full h-[280px] sm:h-[340px] md:h-[380px] lg:h-[420px] xl:h-[460px] rounded-2xl overflow-hidden shadow-inner border border-zinc-200 dark:border-zinc-800">
        <MapContainer
          center={center}
          zoom={zoom}
          style={{ height: "100%", width: "100%" }}
          className="z-0"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {bins.map((bin) => {
            const key = getHardwareStatusKey(bin.status);
            const config = HARDWARE_STATUS_MAP[key];
            const isMatch = activeFilter === null || activeFilter === key;
            const isHighlighted = activeFilter === key;

            // Generate dynamic marker HTML based on filter state
            const iconSize = isHighlighted ? 32 : 22;
            const markerHtml = isHighlighted
              ? `
              <div style="
                position: relative;
                display: flex;
                align-items: center;
                justify-content: center;
                width: 32px;
                height: 32px;
                z-index: 999;
              ">
                <span style="
                  position: absolute;
                  width: 100%;
                  height: 100%;
                  border-radius: 50%;
                  background-color: ${config.color};
                  opacity: 0.6;
                  animation: ping 1s cubic-bezier(0, 0, 0.2, 1) infinite;
                "></span>
                <span style="
                  position: absolute;
                  width: 70%;
                  height: 70%;
                  border-radius: 50%;
                  background-color: ${config.color};
                  opacity: 0.4;
                  animation: ping 1.8s cubic-bezier(0, 0, 0.2, 1) infinite;
                "></span>
                <span style="
                  position: relative;
                  width: 16px;
                  height: 16px;
                  border-radius: 50%;
                  background-color: ${config.color};
                  border: 3px solid white;
                  box-shadow: 0 0 16px ${config.color};
                "></span>
              </div>
            `
              : `
              <div style="
                position: relative;
                display: flex;
                align-items: center;
                justify-content: center;
                width: 22px;
                height: 22px;
                opacity: ${isMatch ? "1" : "0.25"};
                transition: opacity 0.3s ease;
              ">
                <span style="
                  position: absolute;
                  width: 100%;
                  height: 100%;
                  border-radius: 50%;
                  background-color: ${config.color};
                  opacity: 0.35;
                  animation: ping 2s cubic-bezier(0, 0, 0.2, 1) infinite;
                "></span>
                <span style="
                  position: relative;
                  width: 14px;
                  height: 14px;
                  border-radius: 50%;
                  background-color: ${config.color};
                  border: 2px solid white;
                  box-shadow: 0 0 8px rgba(0,0,0,0.35);
                "></span>
              </div>
            `;

            return (
              <Marker
                key={bin.id}
                position={[bin.latitude, bin.longitude]}
                icon={L.divIcon({
                  className: "custom-div-icon",
                  html: markerHtml,
                  iconSize: [iconSize, iconSize],
                  iconAnchor: [iconSize / 2, iconSize / 2],
                })}
              >
                <Popup className="custom-leaflet-popup">
                  <div className="p-1 min-w-[210px]">
                    <div className="flex items-center justify-between gap-2 border-b border-zinc-100 pb-2 mb-2 dark:border-zinc-800">
                      <h4 className="font-bold text-sm text-zinc-900 dark:text-white">
                        {bin.name}
                      </h4>
                    </div>

                    <div className="space-y-2 text-xs text-zinc-600 dark:text-zinc-300">
                      {bin.locationName && (
                        <p className="flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                          <span>{bin.locationName}</span>
                        </p>
                      )}

                      <div className="pt-1.5 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-2">
                        <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
                          Bin Status
                        </span>
                        <span
                          className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold text-white shadow-sm"
                          style={{ backgroundColor: config.color }}
                        >
                          {config.label}
                        </span>
                      </div>

                      {bin.batteryPct !== undefined &&
                        bin.batteryPct !== null && (
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-zinc-500 dark:text-zinc-400">
                              Battery Level
                            </span>
                            <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                              {bin.batteryPct}%
                            </span>
                          </div>
                        )}
                    </div>
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>
      </div>

      {/* ADMIN HARDWARE LEGEND BANNER UNDER MAP (INTERACTIVE SIGNAL FILTER) */}
      <div className="rounded-2xl border border-zinc-200 bg-zinc-50/80 p-4 dark:border-zinc-800 dark:bg-zinc-900/60">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-zinc-900 dark:text-white">
              Technical & Operational Status Legend
            </p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
              Click any status card to focus signal pings on the map
            </p>
          </div>

          {activeFilter && (
            <button
              onClick={() => setActiveFilter(null)}
              className="text-[11px] font-semibold text-sky-600 dark:text-sky-400 hover:underline bg-sky-50 dark:bg-sky-950/40 px-2.5 py-1 rounded-lg border border-sky-200 dark:border-sky-800 transition"
            >
              Show All Markers
            </button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Object.entries(HARDWARE_STATUS_MAP).map(([statusKey, info]) => {
            const isSelected = activeFilter === statusKey;
            const count = statusCounts[statusKey] || 0;

            return (
              <button
                key={statusKey}
                onClick={() => handleCardClick(statusKey)}
                type="button"
                className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition-all duration-200 cursor-pointer ${
                  isSelected
                    ? "ring-2 ring-sky-500 dark:ring-sky-400 shadow-md scale-[1.02] bg-white dark:bg-zinc-800"
                    : `${info.badgeBg} ${info.border} hover:scale-[1.01] hover:shadow-sm`
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-1 mb-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`h-3 w-3 rounded-full shrink-0 shadow-sm ${
                          isSelected ? "animate-ping" : ""
                        }`}
                        style={{ backgroundColor: info.color }}
                      />
                      <p
                        className={`text-xs font-bold leading-tight ${info.badgeText}`}
                      >
                        {info.label}
                      </p>
                    </div>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/80 dark:bg-zinc-800/80 text-zinc-700 dark:text-zinc-300 shadow-xs border border-zinc-200/60 dark:border-zinc-700/60">
                      {count}
                    </span>
                  </div>

                  <div className="mb-2">
                    <span
                      className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-md ${info.focusBg} ${info.focusText}`}
                    >
                      Focus: {info.focus}
                    </span>
                  </div>

                  <p className="text-[11px] leading-snug text-zinc-600 dark:text-zinc-400">
                    {info.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default SmartBinMap;
