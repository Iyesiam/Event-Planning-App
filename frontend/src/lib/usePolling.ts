"use client";

import { useEffect, useRef } from "react";

/**
 * Calls `fn` now and then every `ms` while `enabled`, skipping while the tab is
 * hidden. The app polls instead of keeping a socket open: simple, and enough
 * at a few seconds' delay.
 */
export function usePolling(fn: () => unknown, ms: number, enabled = true) {
  const latest = useRef(fn);
  latest.current = fn;

  useEffect(() => {
    if (!enabled) return;
    latest.current();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") latest.current();
    }, ms);
    return () => clearInterval(timer);
  }, [ms, enabled]);
}
