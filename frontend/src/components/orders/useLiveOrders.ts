"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, errorMessage, query } from "@/lib/api";
import type { OrderList, OrderSummary, StaffOrder } from "@/lib/staffOrders";

const SOUND_KEY = "servia:order-sound";

/** A short two-note chime for a new order, made in the browser (no file). */
function chime() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    [880, 1320].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const start = ctx.currentTime + i * 0.18;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.25, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.35);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.4);
    });
    setTimeout(() => ctx.close(), 1000);
  } catch {
    // no sound on this device: the board still shows the order
  }
}

/** Whether new orders chime on this device (on unless turned off). */
export function useOrderSound() {
  const [on, setOn] = useState(true);
  useEffect(() => setOn(localStorage.getItem(SOUND_KEY) !== "off"), []);
  const toggle = () =>
    setOn((v) => {
      localStorage.setItem(SOUND_KEY, v ? "off" : "on");
      if (!v) chime();
      return !v;
    });
  return { on, toggle };
}

/**
 * The open orders of a branch (or every branch), kept current: asked again
 * every 10 seconds and when the tab comes back. Orders that arrived since the
 * last look are `fresh` for a minute, and chime when `sound` is on.
 */
export function useLiveOrders({ branchId, enabled = true, sound = false, extra = {} }: { branchId: number | null; enabled?: boolean; sound?: boolean; extra?: Record<string, string> }) {
  const [orders, setOrders] = useState<StaffOrder[] | null>(null);
  const [summary, setSummary] = useState<OrderSummary | null>(null);
  const [error, setError] = useState("");
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);
  const [fresh, setFresh] = useState<Set<number>>(new Set());
  const known = useRef<Set<number> | null>(null);
  const soundRef = useRef(sound);
  soundRef.current = sound;
  const extraKey = JSON.stringify(extra);

  const load = useCallback(async () => {
    try {
      const params = { status: "active", sort: "board", limit: 100, branchId: branchId ?? undefined, ...JSON.parse(extraKey) };
      const [list, sum] = await Promise.all([
        api<OrderList>(`/admin/orders${query(params)}`, { quiet: true }),
        api<{ summary: OrderSummary }>(`/admin/orders/summary${query({ branchId: branchId ?? undefined })}`, { quiet: true }),
      ]);
      // what is new since the last look (nothing is "new" on the first one)
      if (known.current) {
        const arrived = list.orders.filter((o) => o.status === "placed" && !known.current!.has(o.id)).map((o) => o.id);
        if (arrived.length) {
          if (soundRef.current) chime();
          setFresh((f) => new Set([...f, ...arrived]));
          setTimeout(() => setFresh((f) => new Set([...f].filter((id) => !arrived.includes(id)))), 60_000);
        }
      }
      known.current = new Set(list.orders.map((o) => o.id));
      setOrders(list.orders);
      setSummary(sum.summary);
      setError("");
      setCheckedAt(new Date());
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [branchId, extraKey]);

  // a new branch starts afresh
  useEffect(() => {
    known.current = null;
    setOrders(null);
    setFresh(new Set());
  }, [branchId, extraKey]);

  useEffect(() => {
    if (!enabled) return;
    load();
    const t = setInterval(() => document.visibilityState === "visible" && load(), 10_000);
    const onShow = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onShow);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [enabled, load]);

  /** Puts a changed order in place at once, before the next look. */
  const replace = useCallback((order: StaffOrder) => {
    setOrders((list) => (list ? list.map((o) => (o.id === order.id ? order : o)) : list));
  }, []);

  return { orders, summary, error, checkedAt, fresh, reload: load, replace };
}
