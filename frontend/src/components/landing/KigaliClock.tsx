"use client";

import { useEffect, useState } from "react";

const TIME = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Africa/Kigali" });
const DATE = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Africa/Kigali" });

/** Kigali's time on one line ("14:05 · Mon 2 Nov"), rendered in the browser only so the server and client never disagree. */
export function KigaliClock() {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(timer);
  }, []);

  return (
    <span className="tabular-nums" aria-live="off">
      {now ? `${TIME.format(now)} · ${DATE.format(now)}` : "Kigali"}
    </span>
  );
}
