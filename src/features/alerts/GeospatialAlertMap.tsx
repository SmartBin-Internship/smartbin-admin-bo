"use client";

import React, { useState, useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import {
  AlertItem,
  AlertSeverity,
  formatAlertProblemText,
} from "@/services/alert.service";
import { initLeaflet } from "@/utils/leaflet.utils";

// Initialize Leaflet defaults and DOM safety guards
initLeaflet();

interface GeospatialAlertMapProps {
  alerts: AlertItem[];
  allAlerts?: AlertItem[];
  selectedSeverity?: AlertSeverity | "all";
  onSelectSeverity?: (severity: AlertSeverity | "all") => void;
  onSelectAlert?: (alert: AlertItem) => void;
  center?: [number, number];
  zoom?: number;
}

export default function GeospatialAlertMap({
  alerts,
  allAlerts,
  selectedSeverity,
  onSelectSeverity,
  onSelectAlert,
  center = [11.5621, 104.9282],
  zoom = 13,
}: GeospatialAlertMapProps) {
  const [internalSeverity, setInternalSeverity] = useState<
    AlertSeverity | "all"
  >("all");

  const activeSeverity =
    selectedSeverity !== undefined ? selectedSeverity : internalSeverity;

  const handleSeverityChange = (sev: AlertSeverity | "all") => {
    if (onSelectSeverity) {
      onSelectSeverity(sev);
    } else {
      setInternalSeverity(sev);
    }
  };

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

  // Compute geocoded alerts for counts from allAlerts (or fallback to alerts)
  const sourceForCounts =
    allAlerts && allAlerts.length > 0 ? allAlerts : alerts;
  const safeSourceAlerts = Array.isArray(sourceForCounts)
    ? sourceForCounts
    : [];
  const geoAlertsForCounts = safeSourceAlerts.filter(
    (a) =>
      a.latitude != null &&
      a.longitude != null &&
      !isNaN(Number(a.latitude)) &&
      !isNaN(Number(a.longitude)) &&
      a.status !== "RESOLVED",
  );

  // Filter displayed alerts that have valid coordinates
  const safeAlerts = Array.isArray(alerts) ? alerts : [];
  const geoAlerts = safeAlerts.filter(
    (a) =>
      a.latitude != null &&
      a.longitude != null &&
      !isNaN(Number(a.latitude)) &&
      !isNaN(Number(a.longitude)) &&
      a.status !== "RESOLVED",
  );

  // If controlled externally and alerts is already filtered by page severity,
  // geoAlerts already matches activeSeverity. Otherwise filter by activeSeverity.
  const displayedAlerts = onSelectSeverity
    ? geoAlerts
    : geoAlertsForCounts.filter((a) =>
        activeSeverity === "all" ? true : a.severity === activeSeverity,
      );

  // Group stats by severity using full geocoded alert pool
  const totalGeoCount = geoAlertsForCounts.length;
  const criticalCount = geoAlertsForCounts.filter(
    (a) => a.severity === "CRITICAL" && a.status === "NEW",
  ).length;
  const warningCount = geoAlertsForCounts.filter(
    (a) => a.severity === "WARNING",
  ).length;
  const infoCount = geoAlertsForCounts.filter(
    (a) => a.severity === "INFO",
  ).length;

  const [centerLat, centerLng] = center;

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    const map = L.map(mapContainerRef.current, {
      zoomControl: true,
      attributionControl: true,
    }).setView([centerLat, centerLng], zoom);

    mapInstanceRef.current = map;

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);

    const markersGroup = L.layerGroup().addTo(map);
    markersLayerRef.current = markersGroup;

    // Responsive size watcher to maintain pixel-perfect sizing
    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined" && mapContainerRef.current) {
      resizeObserver = new ResizeObserver(() => {
        map.invalidateSize();
      });
      resizeObserver.observe(mapContainerRef.current);
    }

    return () => {
      resizeObserver?.disconnect();
      map.remove();
      mapInstanceRef.current = null;
      markersLayerRef.current = null;
    };
  }, [centerLat, centerLng, zoom]);

  // Update Markers
  useEffect(() => {
    if (!markersLayerRef.current || !mapInstanceRef.current) return;
    markersLayerRef.current.clearLayers();

    displayedAlerts.forEach((alert) => {
      const lat = Number(alert.latitude);
      const lng = Number(alert.longitude);
      if (isNaN(lat) || isNaN(lng)) {
        return;
      }

      const isCritical =
        alert.severity === "CRITICAL" && alert.status === "NEW";
      const isAck = alert.status === "ACK";
      const isWarning = alert.severity === "WARNING" && alert.status === "NEW";
      const color = isCritical
        ? "#ef4444"
        : isAck
          ? "#3b82f6"
          : isWarning
            ? "#f59e0b"
            : "#10b981";
      const iconSize = isCritical ? 28 : isAck ? 22 : 20;

      const markerHtml = `
        <div style="
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
          width: ${iconSize}px;
          height: ${iconSize}px;
        ">
          ${
            isCritical
              ? `<span style="
            position: absolute;
            width: 100%;
            height: 100%;
            border-radius: 50%;
            background-color: ${color};
            opacity: 0.5;
            animation: ping 1.2s cubic-bezier(0, 0, 0.2, 1) infinite;
          "></span>`
              : ""
          }
          <span style="
            position: relative;
            width: ${isCritical ? "14px" : "12px"};
            height: ${isCritical ? "14px" : "12px"};
            border-radius: 50%;
            background-color: ${color};
            border: 2px solid white;
            box-shadow: 0 0 ${isCritical ? "10px" : "4px"} ${color};
          "></span>
        </div>
      `;

      const customIcon = L.divIcon({
        className: "alert-map-marker",
        html: markerHtml,
        iconSize: [iconSize, iconSize],
        iconAnchor: [iconSize / 2, iconSize / 2],
      });

      const marker = L.marker([lat, lng], {
        icon: customIcon,
      });

      const popupContainer = document.createElement("div");
      popupContainer.className = "p-1 min-w-[220px] max-w-[260px] text-xs";

      const headerDiv = document.createElement("div");
      headerDiv.style.cssText =
        "display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #e4e4e7;padding-bottom:6px;margin-bottom:8px;";

      const badgeSpan = document.createElement("span");
      badgeSpan.style.cssText = `font-weight:bold;font-size:10px;padding:2px 8px;border-radius:9999px;background:${
        isCritical
          ? "#fee2e2;color:#b91c1c"
          : isWarning
            ? "#fef3c7;color:#b45309"
            : "#dbeafe;color:#1d4ed8"
      };`;
      badgeSpan.innerText = alert.severity;

      const timeSpan = document.createElement("span");
      timeSpan.style.cssText =
        "font-size:10px;color:#a1a1aa;font-family:monospace;";
      timeSpan.innerText = alert.timestamp || "Just now";

      headerDiv.appendChild(badgeSpan);
      headerDiv.appendChild(timeSpan);
      popupContainer.appendChild(headerDiv);

      const titleP = document.createElement("p");
      titleP.style.cssText =
        "font-weight:bold;color:#18181b;font-size:12px;margin:0 0 4px 0;";
      titleP.innerText = alert.title || "Alert Incident";
      popupContainer.appendChild(titleP);

      const descP = document.createElement("p");
      descP.style.cssText =
        "font-size:11px;color:#27272a;margin:0 0 8px 0;line-height:1.4;";
      const strongLabel = document.createElement("strong");
      strongLabel.style.cssText = "font-weight:700;color:#09090b;";
      strongLabel.innerText = "Problem: ";
      descP.appendChild(strongLabel);
      const textSpan = document.createElement("span");
      textSpan.style.cssText = "font-weight:600;color:#27272a;";
      textSpan.innerText =
        formatAlertProblemText(alert.description || "") ||
        "Telemetry threshold crossed or anomaly reported.";
      descP.appendChild(textSpan);
      popupContainer.appendChild(descP);

      if (alert.locationName) {
        const locDiv = document.createElement("div");
        locDiv.style.cssText =
          "font-size:10px;color:#71717a;margin-bottom:8px;display:flex;align-items:center;gap:4px;";
        locDiv.innerText = `📍 ${alert.locationName}`;
        popupContainer.appendChild(locDiv);
      }

      if (onSelectAlert) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.style.cssText =
          "width:100%;display:flex;align-items:center;justify-content:center;gap:6px;padding:6px 12px;background:#2563eb;color:#ffffff;border-radius:8px;font-size:12px;font-weight:bold;border:none;cursor:pointer;";
        btn.innerText = "Inspect Diagnostics";
        btn.onclick = () => onSelectAlert(alert);
        popupContainer.appendChild(btn);
      }

      marker.bindPopup(popupContainer);
      markersLayerRef.current?.addLayer(marker);
    });
  }, [displayedAlerts, onSelectAlert]);

  return (
    <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-xs flex flex-col justify-between h-full">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 shrink-0">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              GEOSPATIAL FAULT DENSITY & HARDWARE MAP
            </h2>
            <span className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase text-rose-500 tracking-wider bg-rose-50 dark:bg-rose-950/40 px-2 py-0.5 rounded-full border border-rose-200 dark:border-rose-900/40">
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
              LIVE TELEMETRY
            </span>
          </div>
          <p className="text-[11px] text-zinc-400 dark:text-zinc-500 mt-0.5">
            Real-time incident distribution rendered via OpenStreetMap
          </p>
        </div>

        {/* Severity Filter Badges */}
        <div className="flex items-center gap-1.5 self-start sm:self-auto flex-wrap">
          <button
            type="button"
            onClick={() => handleSeverityChange("all")}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
              activeSeverity === "all"
                ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 shadow-xs"
                : "bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-700"
            }`}
          >
            All ({totalGeoCount})
          </button>
          <button
            type="button"
            onClick={() => handleSeverityChange("CRITICAL")}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
              activeSeverity === "CRITICAL"
                ? "bg-rose-600 text-white shadow-xs"
                : "bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/60"
            }`}
          >
            Critical ({criticalCount})
          </button>
          <button
            type="button"
            onClick={() => handleSeverityChange("WARNING")}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
              activeSeverity === "WARNING"
                ? "bg-amber-600 text-white shadow-xs"
                : "bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-900/60"
            }`}
          >
            Warning ({warningCount})
          </button>
          {infoCount > 0 && (
            <button
              type="button"
              onClick={() => handleSeverityChange("INFO")}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                activeSeverity === "INFO"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/60"
              }`}
            >
              Info ({infoCount})
            </button>
          )}
        </div>
      </div>

      {/* Map Canvas */}
      <div className="relative w-full flex-1 min-h-[280px] sm:min-h-[300px] rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-800 shadow-inner z-0 flex flex-col">
        <div
          ref={mapContainerRef}
          className="w-full h-full flex-1 z-0"
          style={{ minHeight: "260px" }}
        />

        {/* Dynamic District Concentrated Banner */}
        <div className="absolute bottom-3 left-3 z-[1000] bg-zinc-950/85 text-zinc-200 border border-zinc-800 text-[11px] px-3 py-1.5 rounded-xl backdrop-blur-md flex items-center gap-2 shadow-lg pointer-events-none">
          <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></span>
          <span>
            {criticalCount > 0
              ? `High alert density detected in Daun Penh & Central Market`
              : `All systems operating within acceptable parameters`}
          </span>
        </div>
      </div>
    </div>
  );
}
