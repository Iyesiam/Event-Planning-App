// Map tiles and place names. The defaults are OpenStreetMap's own services,
// which need no key: its tiles, and Nominatim for turning a point into words.
// Both ask for light use and an attribution. In dark mode the standard tiles
// are darkened by a filter (.ra-map-dark in globals.css) unless a dark tile
// server is set. For heavy use, point NEXT_PUBLIC_MAP_TILES / _DARK at a paid
// or self-hosted tile server (documented in .env.example).

export const TILES = {
  light: process.env.NEXT_PUBLIC_MAP_TILES || "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
  /** null: darken the light tiles instead */
  dark: process.env.NEXT_PUBLIC_MAP_TILES_DARK || null,
};
export const ATTRIBUTION =
  process.env.NEXT_PUBLIC_MAP_ATTRIBUTION || '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

const GEOCODER = process.env.NEXT_PUBLIC_GEOCODER_URL || "https://nominatim.openstreetmap.org";

/** "KN 3 Rd, Nyarugenge" for a point, or null when the service does not know or cannot be reached. */
export async function placeName(latitude: number, longitude: number, signal?: AbortSignal): Promise<string | null> {
  try {
    const res = await fetch(`${GEOCODER}/reverse?format=jsonv2&zoom=17&lat=${latitude}&lon=${longitude}`, { signal, headers: { Accept: "application/json" } });
    if (!res.ok) return null;
    const data = await res.json();
    const a = data?.address ?? {};
    const street = a.road ?? a.pedestrian ?? a.footway ?? null;
    const area = a.suburb ?? a.neighbourhood ?? a.quarter ?? a.village ?? a.town ?? a.city_district ?? a.city ?? null;
    const words = [street, area].filter(Boolean).join(", ");
    return words || data?.display_name?.split(",").slice(0, 2).join(",").trim() || null;
  } catch {
    return null;
  }
}

export type Fix = { latitude: number; longitude: number; accuracy: number };

/** The phone's position, or why it could not be had, in words a person can act on. */
export function locate(): Promise<Fix> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return reject(new Error("This browser cannot share its location. Move the map to the place instead."));
    if (typeof window !== "undefined" && !window.isSecureContext) return reject(new Error("Location only works on a secure (https) address. Move the map to the place instead."));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ latitude: p.coords.latitude, longitude: p.coords.longitude, accuracy: Math.round(p.coords.accuracy) }),
      (err) =>
        reject(
          new Error(
            err.code === err.PERMISSION_DENIED
              ? "Location is blocked for this site. Allow it in the browser's settings, or move the map to the place."
              : "The phone could not find where it is. Move the map to the place.",
          ),
        ),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 },
    );
  });
}

export type PlaceHit = { name: string; latitude: number; longitude: number };

/**
 * Places matching what a caller said ("Nyabugogo bus park"), nearest Rwanda
 * first. Empty when nothing matches or the service cannot be reached.
 */
export async function findPlaces(text: string, signal?: AbortSignal): Promise<PlaceHit[]> {
  const q = text.trim();
  if (q.length < 3) return [];
  try {
    const country = process.env.NEXT_PUBLIC_GEOCODER_COUNTRY ?? "rw";
    const res = await fetch(`${GEOCODER}/search?format=jsonv2&limit=6&q=${encodeURIComponent(q)}${country ? `&countrycodes=${country}` : ""}`, {
      signal,
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return [];
    const rows: { display_name: string; lat: string; lon: string }[] = await res.json();
    return rows.map((r) => ({ name: r.display_name.split(",").slice(0, 3).join(",").trim(), latitude: Number(r.lat), longitude: Number(r.lon) }));
  } catch {
    return [];
  }
}

/**
 * Removes a Leaflet map even mid-animation. Leaflet finishes a zoom with a
 * timer that still runs after remove() and then fails on the missing map
 * ("_leaflet_pos"). That step returns at once when no zoom is animating, so
 * the flag is cleared first.
 */
export function removeMap(map: import("leaflet").Map | null) {
  if (!map) return;
  map.stop();
  (map as unknown as { _animatingZoom: boolean })._animatingZoom = false;
  map.remove();
}
