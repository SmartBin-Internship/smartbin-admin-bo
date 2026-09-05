"use client";

import React, { useEffect } from "react";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import { MapPin, ExternalLink } from "lucide-react";

// Fix Leaflet icons in Next.js bundle
if (typeof window !== "undefined") {
  delete (L.Icon.Default.prototype as unknown as { _getIconUrl?: unknown })
    ._getIconUrl;
  L.Icon.Default.mergeOptions({
    iconRetinaUrl:
      "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png",
    iconUrl:
      "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png",
    shadowUrl:
      "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
  });
}

// Custom pulsing pin icon for the viewer
const viewerPinIcon = L.divIcon({
  className: "custom-viewer-pin-icon",
  html: `
    <div style="
      position: relative;
      width: 32px;
      height: 32px;
      display: flex;
      align-items: center;
      justify-content: center;
      transform: translate(-50%, -100%);
    ">
      <div style="
        position: absolute;
        width: 32px;
        height: 32px;
        border-radius: 50%;
        background: rgba(59, 130, 246, 0.35);
        animation: ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite;
      "></div>
      <div style="
        position: relative;
        width: 26px;
        height: 26px;
        background: #2563eb;
        border: 2.5px solid white;
        border-radius: 50% 50% 50% 0;
        transform: rotate(-45deg);
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.35);
        display: flex;
        align-items: center;
        justify-content: center;
      ">
        <div style="
          width: 8px;
          height: 8px;
          background: white;
          border-radius: 50%;
          transform: rotate(45deg);
        "></div>
      </div>
    </div>
  `,
  iconSize: [0, 0],
  iconAnchor: [0, 0],
});

interface BinLocationPreviewMapProps {
  latitude: number;
  longitude: number;
  binName: string;
  locationName?: string | null;
  fillLevelPct?: number | null;
  height?: string;
  zoom?: number;
}

function MapCenterController({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, map.getZoom());
  }, [center, map]);
  return null;
}

export default function BinLocationPreviewMap({
  latitude,
  longitude,
  binName,
  locationName,
  fillLevelPct,
  height = "180px",
  zoom = 16,
}: BinLocationPreviewMapProps) {
  const center: [number, number] = [latitude, longitude];
  const googleMapsUrl = `https://www.google.com/maps?q=${latitude},${longitude}`;

  return (
    <div className="space-y-1.5 w-full">
      {/* Map Window */}
      <div
        style={{ height }}
        className="relative w-full overflow-hidden rounded-xl border border-zinc-200 shadow-inner dark:border-zinc-800"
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

          <MapCenterController center={center} />

          <Marker position={center} icon={viewerPinIcon}>
            <Popup className="text-xs">
              <div className="p-1 space-y-1">
                <p className="font-bold text-zinc-900">{binName}</p>
                {locationName && (
                  <p className="text-[11px] text-zinc-600">{locationName}</p>
                )}
                {fillLevelPct != null && (
                  <p className="text-[10px] font-semibold text-blue-600">
                    Fill Level: {fillLevelPct}%
                  </p>
                )}
                <p className="font-mono text-[9px] text-zinc-400">
                  {latitude.toFixed(6)}, {longitude.toFixed(6)}
                </p>
                <a
                  href={googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[10px] text-blue-600 hover:underline pt-0.5"
                >
                  <span>Google Maps</span>
                  <ExternalLink className="h-2.5 w-2.5" />
                </a>
              </div>
            </Popup>
          </Marker>
        </MapContainer>

        {/* Live Coordinate Tag */}
        <div className="pointer-events-none absolute bottom-1.5 left-1.5 z-[1000] flex items-center gap-1 rounded-md bg-white/90 px-2 py-0.5 text-[10px] font-mono font-semibold text-blue-600 shadow-sm backdrop-blur-xs dark:bg-zinc-900/90 dark:text-blue-400">
          <MapPin className="h-3 w-3" />
          <span>
            {latitude.toFixed(5)}, {longitude.toFixed(5)}
          </span>
        </div>
      </div>

      {/* External Map Action Link */}
      <div className="flex items-center justify-between text-[11px] px-1 text-zinc-500 dark:text-zinc-400">
        <span className="truncate max-w-[240px]">
          {locationName || "Pinned Location"}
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
