"use client";

import { useEffect, useRef } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { Map as LeafletMap, Marker, TileLayer } from "leaflet";
import "leaflet/dist/leaflet.css";
import { useTheme } from "@/components/theme/ThemeProvider";
import { ATTRIBUTION, TILES, removeMap } from "@/lib/map";
import { cn } from "@/lib/cn";
import { STATUS_LOOK } from "@/lib/staffOrders";
import type { StaffOrder } from "@/lib/staffOrders";

type Placed = StaffOrder & { deliveryLatitude: number; deliveryLongitude: number };
const placed = (o: StaffOrder): o is Placed => o.deliveryLatitude !== null && o.deliveryLongitude !== null;

/** Amber while it is still cooking, green when it is ready to go, the accent when it is on the way. */
const toneOf = (o: StaffOrder) => (o.status === "ready" ? "cleared" : o.status === "on_the_way" ? "working" : "waiting");

function pinHtml(o: StaffOrder, selected: boolean) {
  const Icon = STATUS_LOOK[o.status].icon;
  const svg = renderToStaticMarkup(<Icon width={18} height={18} strokeWidth={2.2} aria-hidden />);
  const pulse = o.status === "ready" && !o.riderId;
  return `<div class="ra-pin ra-pin--${toneOf(o)}${selected ? " is-selected" : ""}">${pulse ? '<span class="ra-pin-ring"></span>' : ""}<span class="ra-pin-dot">${svg}</span></div>`;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const tip = (o: StaffOrder) => `<strong>${esc(o.reference)}</strong> · ${esc(STATUS_LOOK[o.status].label)}${o.deliveryAddress ? `<br>${esc(o.deliveryAddress.slice(0, 60))}` : ""}`;

/**
 * The deliveries on a map: one pin per order, by where it stands; a ready
 * one without a rider pulses. A tap selects the order (the map flies to it);
 * `fitSignal` changing frames them all.
 */
export function DeliveryMap({
  orders,
  selectedId,
  fitSignal,
  onSelect,
  className,
}: {
  orders: StaffOrder[];
  selectedId: number | null;
  fitSignal: number;
  onSelect: (id: number) => void;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const tiles = useRef<TileLayer | null>(null);
  const markers = useRef(new Map<number, { marker: Marker; html: string }>());
  const L = useRef<typeof import("leaflet") | null>(null);
  const fitted = useRef(false);
  const { dark } = useTheme();
  const darkRef = useRef(dark);
  darkRef.current = dark;
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const latest = useRef({ orders, selectedId });
  latest.current = { orders, selectedId };

  const fit = () => {
    const m = map.current;
    const leaflet = L.current;
    const shown = latest.current.orders.filter(placed);
    if (!m || !leaflet || !shown.length) return;
    if (shown.length === 1) m.setView([shown[0].deliveryLatitude, shown[0].deliveryLongitude], 15);
    else m.fitBounds(leaflet.latLngBounds(shown.map((o) => [o.deliveryLatitude, o.deliveryLongitude])), { padding: [60, 60], maxZoom: 15 });
  };

  const sync = () => {
    const m = map.current;
    const leaflet = L.current;
    if (!m || !leaflet) return;
    const seen = new Set<number>();
    for (const o of latest.current.orders.filter(placed)) {
      seen.add(o.id);
      const sel = o.id === latest.current.selectedId;
      const html = pinHtml(o, sel);
      const icon = () => leaflet.divIcon({ html, className: "ra-pin-wrap", iconSize: [40, 40], iconAnchor: [20, 20] });
      const z = sel ? 1000 : o.status === "ready" ? 200 : 0;
      const known = markers.current.get(o.id);
      if (known) {
        known.marker.setLatLng([o.deliveryLatitude, o.deliveryLongitude]);
        if (known.html !== html) {
          known.marker.setIcon(icon());
          known.html = html;
        }
        known.marker.setZIndexOffset(z);
        known.marker.setTooltipContent(tip(o));
      } else {
        const marker = leaflet
          .marker([o.deliveryLatitude, o.deliveryLongitude], { icon: icon(), zIndexOffset: z, keyboard: true, title: `Order ${o.reference}` })
          .bindTooltip(tip(o), { direction: "top", offset: [0, -18], className: "ra-tip" })
          .on("click", () => onSelectRef.current(o.id))
          .addTo(m);
        markers.current.set(o.id, { marker, html });
      }
    }
    for (const [id, { marker }] of markers.current) {
      if (!seen.has(id)) {
        marker.remove();
        markers.current.delete(id);
      }
    }
  };

  useEffect(() => {
    let cancelled = false;
    let resize: ResizeObserver | null = null;
    import("leaflet").then((leaflet) => {
      if (cancelled || !box.current || map.current) return;
      L.current = leaflet;
      const m = leaflet.map(box.current, { zoomControl: false });
      m.attributionControl.setPrefix(false);
      leaflet.control.zoom({ position: "bottomright" }).addTo(m);
      m.setView([-1.944072, 30.061885], 13);
      tiles.current = leaflet.tileLayer((darkRef.current && TILES.dark) || TILES.light, { attribution: ATTRIBUTION, maxZoom: 19 }).addTo(m);
      map.current = m;
      resize = new ResizeObserver(() => m.invalidateSize());
      resize.observe(box.current);
      sync();
      if (latest.current.orders.some(placed)) {
        fit();
        fitted.current = true;
      }
    });
    const pins = markers.current;
    return () => {
      cancelled = true;
      resize?.disconnect();
      removeMap(map.current);
      map.current = null;
      pins.clear();
    };
    // made once; the effects below keep it in step
     
  }, []);

  useEffect(() => {
    sync();
    if (!fitted.current && orders.some(placed) && map.current) {
      fit();
      fitted.current = true;
    }
     
  }, [orders, selectedId]);

  useEffect(() => {
    if (fitSignal) fit();
     
  }, [fitSignal]);

  useEffect(() => {
    const o = orders.find((x) => x.id === selectedId);
    if (!o || !placed(o) || !map.current) return;
    map.current.flyTo([o.deliveryLatitude, o.deliveryLongitude], Math.max(map.current.getZoom(), 16), { duration: 0.7 });
    // only when the choice changes, not on every refresh
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  useEffect(() => {
    tiles.current?.setUrl((dark && TILES.dark) || TILES.light);
  }, [dark]);

  return (
    <div className={cn("relative isolate overflow-hidden bg-subtle", dark && !TILES.dark && "ra-map-dark", className)}>
      <div ref={box} className="absolute inset-0 z-0" role="application" aria-label="Map of the deliveries" />
    </div>
  );
}
