"use client";

import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  useMapEvents,
  useMap,
} from "react-leaflet";
import {
  MapPin,
  Crosshair,
  Search,
  Loader2,
  Trash2,
  Sparkles,
  Check,
  Building,
} from "lucide-react";

// Fix Leaflet default icon paths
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

// Custom SVG marker for live pin
const pinIcon = L.divIcon({
  className: "custom-pin-icon",
  html: `
    <div style="
      position: relative;
      width: 34px;
      height: 34px;
      display: flex;
      align-items: center;
      justify-content: center;
      transform: translate(-50%, -100%);
    ">
      <div style="
        position: absolute;
        width: 34px;
        height: 34px;
        border-radius: 50%;
        background: rgba(16, 185, 129, 0.3);
        animation: ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite;
      "></div>
      <div style="
        position: relative;
        width: 26px;
        height: 26px;
        background: #10b981;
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

export interface PinnedLocationDetails {
  latitude: number;
  longitude: number;
  fullAddress?: string;
  district?: string;
  street?: string;
  landmarkName?: string;
  city?: string;
}

interface LocationPickerMapProps {
  latitude?: number | null;
  longitude?: number | null;
  onChange: (details: PinnedLocationDetails) => void;
  onApplyAddress?: (details: PinnedLocationDetails) => void;
  onClear?: () => void;
  height?: string;
  defaultCenter?: [number, number];
  defaultZoom?: number;
}

// Reverse geocode helper via OpenStreetMap Nominatim
async function reverseGeocodeCoords(
  lat: number,
  lon: number,
): Promise<PinnedLocationDetails> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=18&addressdetails=1&accept-language=en`,
      {
        headers: {
          "Accept-Language": "en",
        },
      },
    );
    if (!res.ok) throw new Error("Reverse geocode failed");
    const data = await res.json();
    const addr = data.address || {};

    const fullAddress = data.display_name || "";
    const district =
      addr.city_district ||
      addr.suburb ||
      addr.town ||
      addr.borough ||
      addr.neighbourhood ||
      addr.county ||
      "";
    const street =
      addr.road || addr.pedestrian || addr.footway || addr.residential || "";
    const landmarkName =
      (data.name && data.name !== addr.road ? data.name : "") ||
      addr.building ||
      addr.amenity ||
      addr.tourism ||
      "";
    const city = addr.city || addr.state || "";

    return {
      latitude: lat,
      longitude: lon,
      fullAddress,
      district,
      street,
      landmarkName,
      city,
    };
  } catch {
    return {
      latitude: lat,
      longitude: lon,
    };
  }
}

// Controller to smoothly pan/zoom to target positions
function MapViewController({
  center,
  zoom,
}: {
  center: [number, number];
  zoom?: number;
}) {
  const map = useMap();
  useEffect(() => {
    map.flyTo(center, zoom ?? map.getZoom(), { duration: 0.8 });
  }, [center, zoom, map]);
  return null;
}

// Map Click Listener
function MapClickCapture({
  onPick,
}: {
  onPick: (lat: number, lng: number) => void;
}) {
  useMapEvents({
    click(e) {
      onPick(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
    },
  });
  return null;
}

export default function LocationPickerMap({
  latitude,
  longitude,
  onChange,
  onApplyAddress,
  onClear,
  height = "210px",
  defaultCenter = [11.5564, 104.9282], // Default Phnom Penh center
  defaultZoom = 13,
}: LocationPickerMapProps) {
  const hasCoords =
    typeof latitude === "number" &&
    !isNaN(latitude) &&
    typeof longitude === "number" &&
    !isNaN(longitude);

  const activeCenter: [number, number] = useMemo(
    () => (hasCoords ? [latitude!, longitude!] : defaultCenter),
    [hasCoords, latitude, longitude, defaultCenter],
  );

  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [addressLoading, setAddressLoading] = useState(false);
  const [pinnedDetails, setPinnedDetails] =
    useState<PinnedLocationDetails | null>(null);
  const activePinnedDetails = hasCoords ? pinnedDetails : null;
  const [flyTarget, setFlyTarget] = useState<[number, number] | null>(null);
  const [appliedBadge, setAppliedBadge] = useState(false);

  const lastCoordsRef = useRef<string>("");

  // Quick preset zones for quick jump in Phnom Penh
  const PRESET_ZONES = [
    { label: "Daun Penh", coords: [11.5722, 104.9238] as [number, number] },
    { label: "Chamkar Mon", coords: [11.5435, 104.9281] as [number, number] },
    { label: "Toul Kork", coords: [11.5768, 104.8966] as [number, number] },
    { label: "Sen Sok", coords: [11.5898, 104.8687] as [number, number] },
  ];

  // Trigger reverse geocoding when latitude/longitude change
  useEffect(() => {
    if (!hasCoords) {
      lastCoordsRef.current = "";
      return;
    }

    const key = `${latitude},${longitude}`;
    if (lastCoordsRef.current === key) return;
    lastCoordsRef.current = key;

    let isMounted = true;
    setAddressLoading(true);

    reverseGeocodeCoords(latitude!, longitude!).then((details) => {
      if (!isMounted) return;
      setAddressLoading(false);
      setPinnedDetails(details);
      onChange(details);
    });

    return () => {
      isMounted = false;
    };
  }, [hasCoords, latitude, longitude, onChange]);

  // Handle setting new coordinates from map click/drag
  const handleCoordinateSelect = useCallback(
    async (lat: number, lng: number) => {
      setAddressLoading(true);
      const details = await reverseGeocodeCoords(lat, lng);
      setAddressLoading(false);
      setPinnedDetails(details);
      onChange(details);
    },
    [onChange],
  );

  // Drag pin handler
  const handleMarkerDragEnd = useCallback(
    (e: L.DragEndEvent) => {
      const marker = e.target;
      if (marker) {
        const pos = marker.getLatLng();
        handleCoordinateSelect(
          Number(pos.lat.toFixed(6)),
          Number(pos.lng.toFixed(6)),
        );
      }
    },
    [handleCoordinateSelect],
  );

  // Locate Me Geolocation handler
  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      alert("Geolocation is not supported by your browser.");
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        setLocating(false);
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setFlyTarget([lat, lng]);
        await handleCoordinateSelect(lat, lng);
      },
      (err) => {
        setLocating(false);
        alert(
          err.message ||
            "Unable to retrieve current location. Please allow location access.",
        );
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  // Search address with Nominatim
  const handleSearch = async (
    e?: React.FormEvent | React.KeyboardEvent | React.MouseEvent,
  ) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (!searchQuery.trim()) return;

    setSearching(true);
    try {
      const q = encodeURIComponent(searchQuery.trim());
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${q}&limit=1&accept-language=en`,
        {
          headers: {
            "Accept-Language": "en",
          },
        },
      );
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        const lat = Number(parseFloat(data[0].lat).toFixed(6));
        const lng = Number(parseFloat(data[0].lon).toFixed(6));
        setFlyTarget([lat, lng]);
        await handleCoordinateSelect(lat, lng);
      } else {
        alert(
          "Location not found. Try searching a nearby road, market, or district.",
        );
      }
    } catch {
      alert("Error searching location. Please click directly on the map.");
    } finally {
      setSearching(false);
    }
  };

  const handleApplyAddressClick = () => {
    if (activePinnedDetails) {
      onApplyAddress?.(activePinnedDetails);
      setAppliedBadge(true);
      setTimeout(() => setAppliedBadge(false), 2500);
    }
  };

  return (
    <div className="flex flex-col rounded-xl border border-zinc-200 bg-zinc-50/50 p-2 dark:border-zinc-800 dark:bg-zinc-900/50 space-y-2">
      {/* Top Controls: Search + Presets + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        {/* Search Bar */}
        <div className="flex flex-1 min-w-[170px] items-center rounded-lg border border-zinc-200 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-800">
          <Search className="h-3.5 w-3.5 text-zinc-400 shrink-0 mr-1.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                e.stopPropagation();
                handleSearch(e);
              }
            }}
            placeholder="Search address, road, or area..."
            className="w-full bg-transparent text-xs text-zinc-800 placeholder:text-zinc-400 outline-none dark:text-zinc-100"
          />
          {searching ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-500 shrink-0" />
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleSearch(e);
              }}
              disabled={!searchQuery.trim()}
              className="text-[10px] font-semibold text-blue-600 hover:text-blue-700 disabled:opacity-40 dark:text-blue-400"
            >
              Find
            </button>
          )}
        </div>

        {/* GPS Locate & Reset Buttons */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleLocateMe}
            disabled={locating}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2 py-1 text-[11px] font-medium text-zinc-700 shadow-2xs hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 transition-colors"
            title="Use current device GPS location"
          >
            {locating ? (
              <Loader2 className="h-3 w-3 animate-spin text-blue-600" />
            ) : (
              <Crosshair className="h-3 w-3 text-blue-600 dark:text-blue-400" />
            )}
            <span>GPS</span>
          </button>

          {hasCoords && onClear && (
            <button
              type="button"
              onClick={() => {
                setPinnedDetails(null);
                onClear();
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50/80 px-2 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 transition-colors"
              title="Remove pinned coordinates"
            >
              <Trash2 className="h-3 w-3" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Quick Preset Zone Jumpers */}
      <div className="flex items-center gap-1 overflow-x-auto text-[10px] pb-0.5 scrollbar-none">
        <span className="text-zinc-400 shrink-0 font-medium mr-0.5">
          Jump to:
        </span>
        {PRESET_ZONES.map((zone) => (
          <button
            key={zone.label}
            type="button"
            onClick={() => {
              setFlyTarget(zone.coords);
              handleCoordinateSelect(zone.coords[0], zone.coords[1]);
            }}
            className="rounded-md border border-zinc-200/80 bg-white px-1.5 py-0.5 text-zinc-600 hover:border-blue-400 hover:text-blue-600 dark:border-zinc-800 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:border-blue-500 whitespace-nowrap transition-colors"
          >
            {zone.label}
          </button>
        ))}
      </div>

      {/* DETECTED ADDRESS CARD: Shows address from pin and button to auto-fill */}
      {hasCoords && (
        <div className="flex items-center justify-between gap-2 rounded-lg bg-emerald-50/90 p-2 border border-emerald-200/80 text-xs dark:bg-emerald-950/40 dark:border-emerald-900/60 animate-in fade-in duration-150">
          <div className="flex items-start gap-1.5 flex-1 min-w-0">
            <MapPin className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-[9px] uppercase font-bold tracking-wider text-emerald-700 dark:text-emerald-300">
                  Detected Pin Address:
                </span>
                {addressLoading && (
                  <span className="inline-flex items-center gap-1 text-[9px] text-zinc-500">
                    <Loader2 className="h-2.5 w-2.5 animate-spin text-emerald-600" />
                    resolving...
                  </span>
                )}
              </div>
              <p className="text-xs font-semibold text-emerald-950 dark:text-emerald-100 truncate">
                {activePinnedDetails?.fullAddress ||
                  (addressLoading
                    ? "Looking up street name..."
                    : "Coordinates pinned")}
              </p>
              {activePinnedDetails?.district && (
                <div className="flex items-center gap-2 text-[10px] text-emerald-700 dark:text-emerald-300 mt-0.5">
                  <span>
                    <strong>Zone/District:</strong>{" "}
                    {activePinnedDetails.district}
                  </span>
                  {activePinnedDetails.street && (
                    <span>
                      • <strong>Street:</strong> {activePinnedDetails.street}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Auto-Fill / Apply to Inputs Button */}
          {onApplyAddress && activePinnedDetails && (
            <button
              type="button"
              onClick={handleApplyAddressClick}
              className="inline-flex items-center gap-1 shrink-0 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white shadow-2xs hover:bg-emerald-700 active:scale-[0.98] transition-all"
              title="Apply detected district and road into form inputs"
            >
              {appliedBadge ? (
                <>
                  <Check className="h-3 w-3" />
                  <span>Applied!</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3 w-3" />
                  <span>Fill Address</span>
                </>
              )}
            </button>
          )}
        </div>
      )}

      {/* Interactive Leaflet Map View */}
      <div
        style={{ height }}
        className="relative w-full overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-800 shadow-inner"
      >
        <MapContainer
          center={activeCenter}
          zoom={hasCoords ? 16 : defaultZoom}
          style={{ height: "100%", width: "100%" }}
          className="z-0"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <MapClickCapture onPick={handleCoordinateSelect} />

          {flyTarget && (
            <MapViewController
              center={flyTarget}
              zoom={hasCoords ? undefined : 15}
            />
          )}

          {hasCoords && (
            <Marker
              position={[latitude!, longitude!]}
              icon={pinIcon}
              draggable
              eventHandlers={{
                dragend: handleMarkerDragEnd,
              }}
            >
              <Popup className="text-xs">
                <div className="p-1 space-y-1">
                  <div className="flex items-center gap-1 font-bold text-zinc-900">
                    <Building className="h-3.5 w-3.5 text-blue-600" />
                    <span>
                      {activePinnedDetails?.landmarkName ||
                        activePinnedDetails?.district ||
                        "Smart Bin Pin"}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-600 max-w-[200px]">
                    {activePinnedDetails?.fullAddress || "Pinned Location"}
                  </p>
                  <p className="font-mono text-[10px] text-zinc-400">
                    {latitude?.toFixed(6)}, {longitude?.toFixed(6)}
                  </p>
                  {onApplyAddress && activePinnedDetails && (
                    <button
                      type="button"
                      onClick={handleApplyAddressClick}
                      className="w-full mt-1 rounded bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-emerald-700 text-center block"
                    >
                      Use in Input Fields
                    </button>
                  )}
                </div>
              </Popup>
            </Marker>
          )}
        </MapContainer>

        {/* Live Instruction / Status Overlay */}
        <div className="pointer-events-none absolute bottom-1.5 left-1.5 right-1.5 z-[1000] flex items-center justify-between">
          <div className="rounded-md bg-white/90 px-2 py-0.5 text-[10px] font-medium text-zinc-700 shadow-sm backdrop-blur-xs dark:bg-zinc-900/90 dark:text-zinc-300">
            {hasCoords ? (
              <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-mono font-bold">
                <MapPin className="h-3 w-3" />
                {latitude?.toFixed(6)}, {longitude?.toFixed(6)}
              </span>
            ) : (
              <span className="text-zinc-500 dark:text-zinc-400">
                Click map or drag pin to position bin
              </span>
            )}
          </div>

          <div className="rounded-md bg-black/60 px-1.5 py-0.5 text-[9px] text-white/90 backdrop-blur-xs font-mono">
            {hasCoords ? "Draggable" : "Click to Pin"}
          </div>
        </div>
      </div>
    </div>
  );
}
