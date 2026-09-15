"use client";

import React, { useState, useMemo, useRef, useEffect } from "react";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import {
  MapPin,
  ExternalLink,
  Pencil,
  Eye,
  AlertTriangle,
  Battery,
  Layers,
  Check,
  Copy,
} from "lucide-react";
import { SmartBinRecord, BinStatusEnum } from "@/services/bin.service";
import { initLeaflet } from "@/utils/leaflet.utils";
import {
  getStatusBadgeStyle,
  getFillLevelColor,
  getBatteryIconStyle,
  deriveOperationalStatus,
} from "./binUtils";

// Initialize Leaflet defaults and DOM safety guards
initLeaflet();

interface BinFleetMapViewProps {
  bins: SmartBinRecord[];
  onViewDetails: (bin: SmartBinRecord) => void;
  onEdit: (bin: SmartBinRecord) => void;
  onLocateOnMap: (bin: SmartBinRecord) => void;
}

// Marker color definitions matching operational status
const STATUS_MARKER_COLORS: Record<BinStatusEnum, string> = {
  [BinStatusEnum.AVAILABLE]: "#10b981", // Emerald
  [BinStatusEnum.WARNING]: "#f59e0b", // Amber
  [BinStatusEnum.FULL]: "#ef4444", // Red
  [BinStatusEnum.OFFLINE]: "#64748b", // Slate
  [BinStatusEnum.MAINTENANCE]: "#f97316", // Orange
};

function MapBoundsController({
  mappedBins,
  focusedBinId,
  markerRefs,
}: {
  mappedBins: SmartBinRecord[];
  focusedBinId: string | null;
  markerRefs: React.MutableRefObject<Record<string, L.Marker | null>>;
}) {
  const map = useMap();
  const fittedRef = useRef(false);

  useEffect(() => {
    if (!map || mappedBins.length === 0) return;

    let timerId: NodeJS.Timeout | null = null;

    if (focusedBinId) {
      const target = mappedBins.find((b) => b.id === focusedBinId);
      if (
        target &&
        target.latitude != null &&
        target.longitude != null &&
        !isNaN(Number(target.latitude)) &&
        !isNaN(Number(target.longitude))
      ) {
        try {
          map.flyTo([Number(target.latitude), Number(target.longitude)], 16, {
            duration: 1.2,
          });
        } catch {
          // ignore unmounted error
        }
        timerId = setTimeout(() => {
          markerRefs.current[target.id]?.openPopup();
        }, 1300);
        return () => {
          if (timerId) clearTimeout(timerId);
          try {
            if (
              typeof map.stop === "function" &&
              (map as unknown as { _mapPane?: unknown })._mapPane
            ) {
              map.stop();
            }
          } catch {
            // Guard against calling stop when map has already been destroyed/unmounted
          }
        };
      }
    }

    if (!fittedRef.current && mappedBins.length > 0) {
      try {
        const bounds = L.latLngBounds(
          mappedBins.map(
            (b) =>
              [Number(b.latitude), Number(b.longitude)] as [number, number],
          ),
        );
        if (bounds.isValid()) {
          map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
          fittedRef.current = true;
        }
      } catch (err) {
        console.warn("Could not fit fleet bounds:", err);
      }
    }

    return () => {
      if (timerId) clearTimeout(timerId);
    };
  }, [map, mappedBins, focusedBinId, markerRefs]);

  return null;
}

export default function BinFleetMapView({
  bins,
  onViewDetails,
  onEdit,
  onLocateOnMap,
}: BinFleetMapViewProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [focusedBinId, setFocusedBinId] = useState<string | null>(null);
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const markerRefs = useRef<Record<string, L.Marker | null>>({});
  const mapInstanceRef = useRef<L.Map | null>(null);

  // Partition mapped vs unmapped bins
  const { mappedBins, unmappedBins } = useMemo(() => {
    const mapped: SmartBinRecord[] = [];
    const unmapped: SmartBinRecord[] = [];

    bins.forEach((b) => {
      if (
        b.latitude != null &&
        b.longitude != null &&
        !isNaN(Number(b.latitude)) &&
        !isNaN(Number(b.longitude))
      ) {
        mapped.push(b);
      } else {
        unmapped.push(b);
      }
    });

    return { mappedBins: mapped, unmappedBins: unmapped };
  }, [bins]);

  // Filter mapped bins by status filter tab if selected
  const displayedMappedBins = useMemo(() => {
    if (selectedStatus === "all") return mappedBins;
    return mappedBins.filter(
      (b) => deriveOperationalStatus(b) === selectedStatus,
    );
  }, [mappedBins, selectedStatus]);

  const handleCopyEui = (eui: string, id: string) => {
    navigator.clipboard.writeText(eui);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleFitAll = () => {
    if (!mapInstanceRef.current || mappedBins.length === 0) return;
    try {
      const bounds = L.latLngBounds(
        mappedBins.map(
          (b) => [Number(b.latitude), Number(b.longitude)] as [number, number],
        ),
      );
      if (bounds.isValid()) {
        mapInstanceRef.current.fitBounds(bounds, {
          padding: [50, 50],
          maxZoom: 15,
        });
      }
    } catch (err) {
      console.warn("Could not fit bounds:", err);
    }
  };

  const handleFocusBin = (bin: SmartBinRecord) => {
    setFocusedBinId(bin.id);
    if (
      mapInstanceRef.current &&
      bin.latitude != null &&
      bin.longitude != null
    ) {
      mapInstanceRef.current.flyTo(
        [Number(bin.latitude), Number(bin.longitude)],
        16,
        { duration: 1 },
      );
      setTimeout(() => {
        markerRefs.current[bin.id]?.openPopup();
      }, 1100);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Map Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white p-3.5 shadow-xs dark:border-zinc-800 dark:bg-zinc-950">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200 mr-1">
            Status Filter:
          </span>
          {[
            { id: "all", label: `All (${mappedBins.length})` },
            { id: BinStatusEnum.AVAILABLE, label: "Available" },
            { id: BinStatusEnum.WARNING, label: "Warning" },
            { id: BinStatusEnum.FULL, label: "Full" },
            { id: BinStatusEnum.OFFLINE, label: "Offline" },
            { id: BinStatusEnum.MAINTENANCE, label: "Maintenance" },
          ].map((tab) => {
            const isSelected = selectedStatus === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedStatus(tab.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                  isSelected
                    ? "bg-blue-600 text-white shadow-2xs"
                    : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          {mappedBins.length > 0 && (
            <button
              type="button"
              onClick={handleFitAll}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 shadow-2xs hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 transition cursor-pointer"
            >
              <MapPin className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              <span>Fit All Mapped</span>
            </button>
          )}

          <a
            href="/dashboard#smartbin-map-section"
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 dark:bg-blue-950/50 dark:text-blue-300 dark:hover:bg-blue-900/60 transition"
          >
            <span>Open Dashboard Map</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      {/* Main Grid: Map & Unmapped Bins Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {/* Interactive Map */}
        <div className="lg:col-span-3 rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden bg-white dark:bg-zinc-950 shadow-xs">
          <div className="relative w-full h-[450px] sm:h-[500px] md:h-[560px]">
            <MapContainer
              center={[11.5564, 104.9282]}
              zoom={13}
              style={{ height: "100%", width: "100%" }}
              className="z-0"
              ref={(m) => {
                if (m) mapInstanceRef.current = m;
              }}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />

              <MapBoundsController
                mappedBins={mappedBins}
                focusedBinId={focusedBinId}
                markerRefs={markerRefs}
              />

              {displayedMappedBins.map((bin) => {
                const opStatus = deriveOperationalStatus(bin);
                const color =
                  STATUS_MARKER_COLORS[opStatus] ||
                  STATUS_MARKER_COLORS[BinStatusEnum.AVAILABLE];
                const isFocused = focusedBinId === bin.id;
                const iconSize = isFocused ? 36 : 24;

                const markerHtml = `
                  <div style="
                    position: relative;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    width: ${iconSize}px;
                    height: ${iconSize}px;
                  ">
                    <span style="
                      position: absolute;
                      width: 100%;
                      height: 100%;
                      border-radius: 50%;
                      background-color: ${color};
                      opacity: ${isFocused ? "0.6" : "0.35"};
                      animation: ping ${isFocused ? "1.2s" : "2.2s"} cubic-bezier(0, 0, 0.2, 1) infinite;
                    "></span>
                    <span style="
                      position: relative;
                      width: ${isFocused ? "18px" : "14px"};
                      height: ${isFocused ? "18px" : "14px"};
                      border-radius: 50%;
                      background-color: ${color};
                      border: 2.5px solid white;
                      box-shadow: 0 0 ${isFocused ? "14px" : "6px"} ${color};
                    "></span>
                  </div>
                `;

                const statusInfo = getStatusBadgeStyle(opStatus);
                const fillPct = bin.status?.fillLevelPct ?? 0;
                const fillInfo = getFillLevelColor(fillPct);
                const batteryPct = bin.status?.batteryPct;
                const batteryInfo = getBatteryIconStyle(batteryPct);

                return (
                  <Marker
                    key={bin.id}
                    position={[Number(bin.latitude), Number(bin.longitude)]}
                    ref={(r) => {
                      markerRefs.current[bin.id] = r;
                    }}
                    icon={L.divIcon({
                      className: "custom-div-icon",
                      html: markerHtml,
                      iconSize: [iconSize, iconSize],
                      iconAnchor: [iconSize / 2, iconSize / 2],
                    })}
                  >
                    <Popup className="custom-leaflet-popup">
                      <div className="p-1 min-w-[230px] space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2 border-b border-zinc-100 pb-2 dark:border-zinc-800">
                          <h4 className="font-bold text-sm text-zinc-900 dark:text-white truncate">
                            {bin.name}
                          </h4>
                          <span
                            className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusInfo.className}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${statusInfo.dotColor}`}
                            />
                            {statusInfo.label}
                          </span>
                        </div>

                        <div className="flex items-center gap-1 font-mono text-[11px] text-zinc-500">
                          <span>{bin.deviceEui}</span>
                          <button
                            type="button"
                            onClick={() => handleCopyEui(bin.deviceEui, bin.id)}
                            className="p-0.5 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                          >
                            {copiedId === bin.id ? (
                              <Check className="h-2.5 w-2.5 text-emerald-500" />
                            ) : (
                              <Copy className="h-2.5 w-2.5" />
                            )}
                          </button>
                        </div>

                        {bin.locationName && (
                          <div className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400">
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-blue-500" />
                            <span className="truncate">{bin.locationName}</span>
                          </div>
                        )}

                        <div className="grid grid-cols-2 gap-2 pt-1 border-t border-zinc-100 dark:border-zinc-800">
                          <div>
                            <span className="text-[10px] text-zinc-400 uppercase font-semibold">
                              Fill Level
                            </span>
                            <p className={`font-bold ${fillInfo.textClass}`}>
                              {bin.status?.fillLevelPct != null
                                ? `${bin.status.fillLevelPct}%`
                                : "N/A"}
                            </p>
                          </div>
                          <div>
                            <span className="text-[10px] text-zinc-400 uppercase font-semibold">
                              Battery
                            </span>
                            <div className="flex items-center gap-1">
                              <Battery
                                className={`h-3.5 w-3.5 ${batteryInfo.colorClass}`}
                              />
                              <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                                {batteryPct != null ? `${batteryPct}%` : "N/A"}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Popup Action Buttons */}
                        <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-1.5">
                          <button
                            type="button"
                            onClick={() => onViewDetails(bin)}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800 transition cursor-pointer"
                          >
                            <Eye className="h-3 w-3" />
                            <span>Details</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onEdit(bin)}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800 transition cursor-pointer"
                          >
                            <Pencil className="h-3 w-3" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onLocateOnMap(bin)}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/50 transition cursor-pointer"
                          >
                            <ExternalLink className="h-3 w-3" />
                            <span>Dashboard</span>
                          </button>
                        </div>
                      </div>
                    </Popup>
                  </Marker>
                );
              })}
            </MapContainer>
          </div>
        </div>

        {/* Sidebar: Unmapped Bins & Map Guide */}
        <div className="space-y-4">
          {/* Unmapped Bins Card */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs dark:border-zinc-800 dark:bg-zinc-950 flex flex-col h-[300px]">
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-zinc-100 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-500" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-900 dark:text-white">
                  Unmapped Bins ({unmappedBins.length})
                </h4>
              </div>
            </div>

            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mb-2">
              Bins without GPS coordinates do not appear on city maps. Click
              &ldquo;Drop Pin&rdquo; to set their location.
            </p>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1 scrollbar-thin">
              {unmappedBins.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center text-xs text-zinc-400">
                  <span className="text-emerald-500 font-bold mb-1">
                    ✓ All Bins Mapped!
                  </span>
                  <span>Every smart bin has valid GPS coordinates.</span>
                </div>
              ) : (
                unmappedBins.map((bin) => (
                  <div
                    key={bin.id}
                    className="flex flex-col justify-between rounded-xl border border-zinc-100 bg-zinc-50 p-2.5 dark:border-zinc-800/80 dark:bg-zinc-900/60 transition hover:border-amber-200 dark:hover:border-amber-900"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-xs text-zinc-900 dark:text-zinc-100 truncate">
                        {bin.name}
                      </p>
                      <p className="text-[10px] text-zinc-500 truncate mt-0.5">
                        {bin.locationName || "No location name assigned"}
                      </p>
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="font-mono text-[10px] text-zinc-400 truncate">
                        {bin.deviceEui}
                      </span>
                      <button
                        type="button"
                        onClick={() => onEdit(bin)}
                        className="inline-flex items-center gap-1 rounded-md bg-amber-500 hover:bg-amber-600 px-2 py-1 text-[11px] font-bold text-white shadow-2xs transition active:scale-95 cursor-pointer"
                      >
                        <MapPin className="h-3 w-3" />
                        <span>Drop Pin</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Quick Mapped Bin Navigator */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs dark:border-zinc-800 dark:bg-zinc-950 flex flex-col h-[245px]">
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-zinc-100 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-blue-500" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-900 dark:text-white">
                  Mapped Pins ({mappedBins.length})
                </h4>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 scrollbar-thin">
              {mappedBins.map((bin) => {
                const opStatus = deriveOperationalStatus(bin);
                const statusInfo = getStatusBadgeStyle(opStatus);
                const isFocused = focusedBinId === bin.id;

                return (
                  <button
                    key={bin.id}
                    type="button"
                    onClick={() => handleFocusBin(bin)}
                    className={`w-full flex items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-xs transition cursor-pointer ${
                      isFocused
                        ? "bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800"
                        : "hover:bg-zinc-100 dark:hover:bg-zinc-900"
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <p className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                        {bin.name}
                      </p>
                      <p className="text-[10px] text-zinc-400 truncate">
                        {bin.locationName || "Location set"}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-semibold ${statusInfo.className}`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${statusInfo.dotColor}`}
                      />
                      {statusInfo.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
