import L from "leaflet";

let isInitialized = false;

/**
 * Ensures Leaflet is properly configured for Next.js and client-side rendering:
 * 1. Configures standard Leaflet marker icon asset URLs (avoiding Next.js asset bundler breakage).
 * 2. Monkey-patches L.DomUtil.getPosition and L.DomUtil.setPosition to protect against race conditions
 *    where DOM elements (marker icons, popups, map panes) are unmounted while Leaflet animations,
 *    drags, or events are still completing (preventing "Cannot read properties of undefined (reading '_leaflet_pos')").
 */
export function initLeaflet(): void {
  if (typeof window === "undefined" || isInitialized) {
    return;
  }
  isInitialized = true;

  // 1. Fix default icon path issues in Next.js bundler
  try {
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
  } catch {
    // Ignore if running in a stripped mock environment
  }

  // 2. Guard against Leaflet DOM positioning race conditions ('_leaflet_pos' on undefined element)
  if (L.DomUtil) {
    // Fix: "Cannot read properties of undefined (reading '_leaflet_pos')"
    if (typeof L.DomUtil.getPosition === "function") {
      const originalGetPosition = L.DomUtil.getPosition;
      L.DomUtil.getPosition = function (el: HTMLElement): L.Point {
        if (!el) {
          return new L.Point(0, 0);
        }
        return originalGetPosition.call(this, el) || new L.Point(0, 0);
      };
    }

    // Fix: "Cannot set properties of undefined (setting '_leaflet_pos')"
    if (typeof L.DomUtil.setPosition === "function") {
      const originalSetPosition = L.DomUtil.setPosition;
      L.DomUtil.setPosition = function (el: HTMLElement, point: L.Point): void {
        if (!el) return;
        return originalSetPosition.call(this, el, point);
      };
    }
  }
}

// Automatically invoke if running in browser environment
if (typeof window !== "undefined") {
  initLeaflet();
}
