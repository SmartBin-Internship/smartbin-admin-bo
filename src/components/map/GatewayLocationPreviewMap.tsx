"use client";

import React, { useEffect, useMemo } from "react";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Circle,
  useMap,
} from "react-leaflet";
import { Radio, ExternalLink, MapPin, Trash2, Wifi } from "lucide-react";
import { initLeaflet } from "@/utils/leaflet.utils";

// Initialize Leaflet defaults and DOM safety guards
initLeaflet();

// Custom pulsing Gateway Pin Icon
function createGatewayPinIcon(isOnline: boolean) {
  const pulseColor = isOnline
    ? "rgba(16, 185, 129, 0.35)"
    : "rgba(244, 63, 94, 0.3)";
  const bgColor = isOnline ? "#059669" : "#e11d48";

  return L.divIcon({
    className: "custom-gateway-pin-icon",
    html: `
      <div style="
        position: relative;
        width: 38px;
        height: 38px;
        display: flex;
        align-items: center;
        justify-content: center;
        transform: translate(-50%, -100%);
      ">
        <div style="
          position: absolute;
          width: 38px;
          height: 38px;
          border-radius: 50%;
          background: ${pulseColor};
          animation: ping 1.8s cubic-bezier(0, 0, 0.2, 1) infinite;
        "></div>
        <div style="
          position: relative;
          width: 30px;
          height: 30px;
          background: ${bgColor};
          border: 2.5px solid white;
          border-radius: 50% 50% 50% 0;
          transform: rotate(-45deg);
          box-shadow: 0 4px 14px rgba(0, 0, 0, 0.35);
          display: flex;
          align-items: center;
          justify-content: center;
        ">
          <svg
            style="width: 15px; height: 15px; color: white; transform: rotate(45deg);"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            stroke-width="2.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9" />
            <path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5" />
            <circle cx="12" cy="12" r="2" />
            <path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5" />
            <path d="M19.1 4.9C23 8.8 23 15.2 19.1 19.1" />
          </svg>
        </div>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

// Mini SmartBin Pin Icon
function createBinPinIcon(isFull = false) {
  const bg = isFull ? "#ef4444" : "#3b82f6";
  return L.divIcon({
    className: "custom-connected-bin-icon",
    html: `
      <div style="
        position: relative;
        width: 22px;
        height: 22px;
        background: ${bg};
        border: 2px solid white;
        border-radius: 50%;
        box-shadow: 0 2px 8px rgba(0,0,0,0.3);
        display: flex;
        align-items: center;
        justify-content: center;
        transform: translate(-50%, -50%);
      ">
        <div style="width: 6px; height: 6px; background: white; border-radius: 50%;"></div>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export interface ConnectedBinMarker {
  id: string;
  name: string;
  latitude?: number | string | null;
  longitude?: number | string | null;
  status?: {
    fillLevelPct?: number;
    status?: string;
  };
}

export interface GatewayLocationPreviewMapProps {
  latitude: number;
  longitude: number;
  gatewayName: string;
  eui?: string;
  locationName?: string | null;
  district?: string | null;
  isOnline?: boolean;
  connectedBins?: ConnectedBinMarker[];
  height?: string;
  zoom?: number;
  showCoverageRadius?: boolean;
}

function MapViewController({
  center,
  zoom,
}: {
  center: [number, number];
  zoom: number;
}) {
  const map = useMap();
  useEffect(() => {
    try {
      map.setView(center, zoom);
    } catch {
      // Guard against race conditions during fast unmount
    }
  }, [center, zoom, map]);
  return null;
}

export default function GatewayLocationPreviewMap({
  latitude,
  longitude,
  gatewayName,
  eui,
  locationName,
  district,
  isOnline = false,
  connectedBins = [],
  height = "210px",
  zoom = 15,
  showCoverageRadius = true,
}: GatewayLocationPreviewMapProps) {
  const center: [number, number] = useMemo(
    () => [latitude, longitude],
    [latitude, longitude],
  );
  const googleMapsUrl = `https://www.google.com/maps?q=${latitude},${longitude}`;

  const gatewayIcon = useMemo(() => createGatewayPinIcon(isOnline), [isOnline]);

  // Filter valid bins that have coordinates
  const validBins = useMemo(() => {
    return connectedBins.filter(
      (b) =>
        b.latitude !== null &&
        b.latitude !== undefined &&
        b.longitude !== null &&
        b.longitude !== undefined &&
        !isNaN(Number(b.latitude)) &&
        !isNaN(Number(b.longitude)),
    );
  }, [connectedBins]);

  return (
    <div className="space-y-1.5 w-full">
      {/* Map Window */}
      <div
        style={{ height }}
        className="relative w-full overflow-hidden rounded-2xl border border-zinc-200/90 shadow-inner dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900"
      >
        <MapContainer
          center={center}
          zoom={zoom}
          style={{ height: "100%", width: "100%" }}
          className="z-0"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <MapViewController center={center} zoom={zoom} />

          {/* LoRa Radio Coverage Simulated Radius (~450m) */}
          {showCoverageRadius && (
            <Circle
              center={center}
              radius={450}
              pathOptions={{
                color: isOnline ? "#059669" : "#64748b",
                fillColor: isOnline ? "#10b981" : "#94a3b8",
                fillOpacity: isOnline ? 0.12 : 0.06,
                weight: 1.5,
                dashArray: "4 4",
              }}
            />
          )}

          {/* Gateway Marker */}
          <Marker position={center} icon={gatewayIcon}>
            <Popup className="text-xs">
              <div className="p-1 space-y-1.5 min-w-[180px]">
                <div className="flex items-center justify-between gap-2 border-b pb-1">
                  <span className="font-bold text-zinc-900 flex items-center gap-1">
                    <Radio className="h-3.5 w-3.5 text-blue-600" />
                    {gatewayName}
                  </span>
                  <span
                    className={`text-[9px] font-bold px-1.5 py-0.2 rounded-full ${
                      isOnline
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-rose-100 text-rose-700"
                    }`}
                  >
                    {isOnline ? "Online" : "Offline"}
                  </span>
                </div>

                {eui && (
                  <p className="font-mono text-[10px] text-zinc-600 tracking-wider">
                    EUI: {eui}
                  </p>
                )}

                {district && (
                  <p className="text-[10px] text-blue-600 font-semibold">
                    District: {district}
                  </p>
                )}

                {locationName && (
                  <p className="text-[10px] text-zinc-600 truncate">
                    {locationName}
                  </p>
                )}

                <div className="flex items-center justify-between pt-1 border-t text-[10px]">
                  <span className="text-zinc-500 font-mono">
                    {latitude.toFixed(5)}, {longitude.toFixed(5)}
                  </span>
                  <a
                    href={googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 text-blue-600 hover:underline font-semibold"
                  >
                    <span>Google Maps</span>
                    <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                </div>
              </div>
            </Popup>
          </Marker>

          {/* Connected SmartBins Markers */}
          {validBins.map((bin) => {
            const binLat = Number(bin.latitude);
            const binLng = Number(bin.longitude);
            const isFull =
              (bin.status?.fillLevelPct ?? 0) >= 80 ||
              bin.status?.status === "FULL";
            const binIcon = createBinPinIcon(isFull);

            return (
              <Marker key={bin.id} position={[binLat, binLng]} icon={binIcon}>
                <Popup className="text-xs">
                  <div className="p-0.5 space-y-1 min-w-[140px]">
                    <div className="flex items-center gap-1 font-bold text-zinc-900">
                      <Trash2 className="h-3 w-3 text-blue-600" />
                      <span>{bin.name}</span>
                    </div>
                    {bin.status?.fillLevelPct !== undefined && (
                      <p
                        className={`text-[10px] font-semibold ${
                          isFull ? "text-rose-600" : "text-blue-600"
                        }`}
                      >
                        Fill Level: {bin.status.fillLevelPct}%
                      </p>
                    )}
                    <span className="text-[9px] text-zinc-400 font-mono block">
                      Connected to this Hub
                    </span>
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>

        {/* HUD Overlay: Coordinate Chip */}
        <div className="pointer-events-none absolute bottom-2 left-2 z-[1000] flex items-center gap-1.5 rounded-lg bg-white/90 px-2.5 py-1 text-[10px] font-mono font-bold text-zinc-800 shadow-sm backdrop-blur-xs dark:bg-zinc-900/90 dark:text-zinc-200 border border-zinc-200/60 dark:border-zinc-800/60">
          <MapPin className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
          <span>
            {latitude.toFixed(5)}, {longitude.toFixed(5)}
          </span>
        </div>

        {/* HUD Overlay: Coverage Chip */}
        {showCoverageRadius && (
          <div className="pointer-events-none absolute top-2 right-2 z-[1000] flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[9px] font-semibold shadow-xs backdrop-blur-xs dark:bg-zinc-900/90 border border-zinc-200/60 dark:border-zinc-800/60 text-zinc-600 dark:text-zinc-300">
            <Wifi className="h-2.5 w-2.5 text-blue-600 dark:text-blue-400" />
            <span>LoRa ~450m</span>
          </div>
        )}

        {/* HUD Overlay: Bins Count Chip */}
        {validBins.length > 0 && (
          <div className="pointer-events-none absolute top-2 left-2 z-[1000] flex items-center gap-1 rounded-full bg-blue-500/90 text-white px-2 py-0.5 text-[9px] font-bold shadow-xs backdrop-blur-xs">
            <Trash2 className="h-2.5 w-2.5" />
            <span>{validBins.length} linked</span>
          </div>
        )}
      </div>

      {/* External Map Link Footer */}
      <div className="flex items-center justify-between text-[11px] px-1 text-zinc-500 dark:text-zinc-400">
        <span className="truncate max-w-[220px]">
          {locationName || `${district || "Phnom Penh"} Gateway Site`}
        </span>
        <a
          href={googleMapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline dark:text-blue-400 shrink-0"
        >
          <span>Open in Google Maps</span>
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </div>
  );
}
