"use client";

import { useEffect, useRef, useState } from "react";
import type { Circle, Map as LeafletMap, TileLayer } from "leaflet";
import "leaflet/dist/leaflet.css";
import { LocateFixed, MapPin, Minus, Plus } from "lucide-react";
import { useTheme } from "@/components/theme/ThemeProvider";
import { ATTRIBUTION, TILES, removeMap } from "@/lib/map";
import type { Fix } from "@/lib/map";
import { cn } from "@/lib/cn";

type Point = { latitude: number; longitude: number };

/**
 * Picks a point the way ride apps do: the pin stays in the middle and the map
 * moves under it. `fix` (the phone's position) recentres the map and shows
 * how sure the phone is as a circle; `onChange` gets the point under the pin
 * whenever the map stops moving.
 */
export function MapPicker({
  center,
  fix,
  onChange,
  onLocate,
  locating = false,
  target = null,
  className,
}: {
  center: Point;
  fix: Fix | null;
  onChange: (point: Point, byHand: boolean) => void;
  /** Shows the "use my location" button */
  onLocate?: () => void;
  locating?: boolean;
  /** A place chosen another way (a search): the map flies there */
  target?: Point | null;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const tiles = useRef<TileLayer | null>(null);
  const circle = useRef<Circle | null>(null);
  const moving = useRef(false);
  const [lifted, setLifted] = useState(false);
  const { dark } = useTheme();
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const fixRef = useRef(fix);
  fixRef.current = fix;

  // Leaflet touches window: load it in the browser only
  useEffect(() => {
    let cancelled = false;
    import("leaflet").then((L) => {
      if (cancelled || !box.current || map.current) return;
      const m = L.map(box.current, { zoomControl: false, attributionControl: true });
      m.attributionControl.setPrefix(false);
      m.on("movestart", () => setLifted(true));
      m.on("moveend", () => {
        setLifted(false);
        const c = m.getCenter();
        onChangeRef.current({ latitude: c.lat, longitude: c.lng }, !moving.current);
        moving.current = false;
      });
      // the first view is set by the app, not by the person
      moving.current = true;
      m.setView([center.latitude, center.longitude], 16);
      tiles.current = L.tileLayer((dark && TILES.dark) || TILES.light, { attribution: ATTRIBUTION, maxZoom: 19 }).addTo(m);
      // the phone's position was known before the map opened
      const known = fixRef.current;
      if (known) circle.current = L.circle([known.latitude, known.longitude], { radius: known.accuracy, className: "ra-accuracy", weight: 1, interactive: false }).addTo(m);
      map.current = m;
    });
    return () => {
      cancelled = true;
      removeMap(map.current);
      map.current = null;
    };
    // the map is made once; center and fix move it below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // light or dark tiles, with the theme
  useEffect(() => {
    tiles.current?.setUrl((dark && TILES.dark) || TILES.light);
  }, [dark]);

  // a new fix from the phone: fly there and show how sure it is
  useEffect(() => {
    if (!fix) return;
    import("leaflet").then((L) => {
      const m = map.current;
      if (!m) return;
      moving.current = true;
      m.flyTo([fix.latitude, fix.longitude], Math.max(m.getZoom(), fix.accuracy > 300 ? 15 : 17), { duration: 0.8 });
      circle.current?.remove();
      // coloured by the theme (.ra-accuracy in globals.css): SVG attributes cannot read CSS variables
      circle.current = L.circle([fix.latitude, fix.longitude], { radius: fix.accuracy, className: "ra-accuracy", weight: 1, interactive: false }).addTo(m);
    });
  }, [fix]);

  // a place found by searching: fly there, the pin lands on it
  useEffect(() => {
    if (!target || !map.current) return;
    moving.current = true;
    map.current.flyTo([target.latitude, target.longitude], 17, { duration: 0.8 });
  }, [target]);

  const zoom = (by: number) => map.current?.setZoom((map.current?.getZoom() ?? 16) + by);

  return (
    <div className={cn("relative isolate overflow-hidden bg-subtle", dark && !TILES.dark && "ra-map-dark", className)}>
      <div ref={box} className="absolute inset-0 z-0" aria-label="Map: move it so the pin is on the place" role="application" />

      {/* the pin, always in the middle: it lifts while the map moves */}
      <div className="pointer-events-none absolute top-1/2 left-1/2 z-[500] -translate-x-1/2 -translate-y-full" aria-hidden>
        <div className={cn("flex flex-col items-center transition-transform duration-200", lifted && "-translate-y-2")}>
          <span className="flex size-12 items-center justify-center rounded-full bg-brand text-on-brand shadow-pop ring-4 ring-surface">
            <MapPin className="size-6" />
          </span>
          <span className="h-3 w-0.5 bg-brand" />
        </div>
      </div>
      <span className={cn("pointer-events-none absolute top-1/2 left-1/2 z-[499] size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink/40 transition-transform", lifted && "scale-150")} aria-hidden />

      <div className="absolute right-3 bottom-3 z-[500] flex flex-col gap-2">
        <button type="button" onClick={() => zoom(1)} aria-label="Zoom in" className="flex size-11 items-center justify-center rounded-full bg-surface text-ink shadow-pop active:scale-95">
          <Plus className="size-4" aria-hidden />
        </button>
        <button type="button" onClick={() => zoom(-1)} aria-label="Zoom out" className="flex size-11 items-center justify-center rounded-full bg-surface text-ink shadow-pop active:scale-95">
          <Minus className="size-4" aria-hidden />
        </button>
        {onLocate && (
        <button
          type="button"
          onClick={onLocate}
          aria-label="Use my location"
          className="flex size-11 items-center justify-center rounded-full bg-brand text-on-brand shadow-pop active:scale-95"
        >
          <LocateFixed className={cn("size-5", locating && "animate-pulse")} aria-hidden />
        </button>
        )}
      </div>
    </div>
  );
}
