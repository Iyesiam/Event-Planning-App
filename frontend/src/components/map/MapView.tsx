"use client";

import { useEffect, useRef } from "react";
import type { Map as LeafletMap, TileLayer } from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapPin } from "lucide-react";
import { useTheme } from "@/components/theme/ThemeProvider";
import { ATTRIBUTION, TILES, removeMap } from "@/lib/map";
import { cn } from "@/lib/cn";

/**
 * A small map that only shows a place, with the pin in the middle. It does not
 * move under a finger, so scrolling the page on a phone never gets caught by it.
 */
export function MapView({ latitude, longitude, zoom = 16, className, label }: { latitude: number; longitude: number; zoom?: number; className?: string; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const tiles = useRef<TileLayer | null>(null);
  const { dark } = useTheme();
  const darkRef = useRef(dark);
  darkRef.current = dark;

  useEffect(() => {
    let cancelled = false;
    import("leaflet").then((L) => {
      if (cancelled || !box.current || map.current) return;
      const m = L.map(box.current, {
        zoomControl: false,
        dragging: false,
        touchZoom: false,
        scrollWheelZoom: false,
        doubleClickZoom: false,
        boxZoom: false,
        keyboard: false,
      });
      m.attributionControl.setPrefix(false);
      m.setView([latitude, longitude], zoom);
      tiles.current = L.tileLayer((darkRef.current && TILES.dark) || TILES.light, { attribution: ATTRIBUTION, maxZoom: 19 }).addTo(m);
      map.current = m;
    });
    return () => {
      cancelled = true;
      removeMap(map.current);
      map.current = null;
    };
    // made once; the place moves it below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    map.current?.setView([latitude, longitude], map.current.getZoom());
  }, [latitude, longitude]);

  useEffect(() => {
    tiles.current?.setUrl((dark && TILES.dark) || TILES.light);
  }, [dark]);

  return (
    <div className={cn("relative isolate overflow-hidden bg-subtle", dark && !TILES.dark && "ra-map-dark", className)} role="img" aria-label={label}>
      <div ref={box} className="absolute inset-0 z-0" />
      <div className="pointer-events-none absolute top-1/2 left-1/2 z-[500] -translate-x-1/2 -translate-y-full" aria-hidden>
        <div className="flex flex-col items-center">
          <span className="flex size-10 items-center justify-center rounded-full bg-brand text-on-brand shadow-pop ring-4 ring-surface">
            <MapPin className="size-5" />
          </span>
          <span className="h-2.5 w-0.5 bg-brand" />
        </div>
      </div>
    </div>
  );
}
