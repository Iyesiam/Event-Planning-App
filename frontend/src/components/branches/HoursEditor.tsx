"use client";

import { Copy, Plus, X } from "lucide-react";
import { Button, IconButton } from "@/components/ui/Button";
import { Toggle } from "@/components/ui/Toggle";
import { WEEKDAYS } from "@/lib/hours";
import type { Hours } from "@/lib/shop";

const MAX_PER_DAY = 3;
const TIME = "h-9 rounded-full border border-line bg-surface px-3 text-sm text-ink tabular-nums focus:border-ink focus:outline-none focus:ring-4 focus:ring-ink/5";

/**
 * Opening hours, a day per row: open or closed, and up to three openings a
 * day (lunch and dinner, say). An opening that closes before it opens runs
 * past midnight. Times are the restaurant's local time.
 */
export function HoursEditor({ value, onChange }: { value: Hours; onChange: (v: Hours) => void }) {
  const ofDay = (day: number) => value.filter((h) => h.weekday === day);
  const setDay = (day: number, openings: { opens: string; closes: string }[]) =>
    onChange([...value.filter((h) => h.weekday !== day), ...openings.map((o) => ({ weekday: day, ...o }))].sort((a, b) => a.weekday - b.weekday || (a.opens || "99").localeCompare(b.opens || "99")));
  const copyToAll = (day: number) => {
    const openings = ofDay(day);
    onChange(WEEKDAYS.flatMap((_, d) => openings.map((o) => ({ weekday: d, opens: o.opens, closes: o.closes }))));
  };

  return (
    <ul className="divide-y divide-line">
      {WEEKDAYS.map((name, day) => {
        const openings = ofDay(day);
        const open = openings.length > 0;
        return (
          <li key={day} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start">
            <div className="flex w-40 shrink-0 items-center gap-2.5 pt-1.5">
              <Toggle size="sm" state={open ? "on" : "off"} onChange={() => setDay(day, open ? [] : [{ opens: "08:00", closes: "22:00" }])} label={`Open on ${name}`} />
              <span className="text-sm font-medium text-ink">{name}</span>
            </div>
            {!open ? (
              <p className="pt-2 text-sm text-muted">Closed</p>
            ) : (
              <div className="flex flex-1 flex-wrap items-center gap-2">
                {openings.map((o, i) => (
                  <div key={i} className="flex items-center gap-1.5 rounded-full bg-subtle py-1 pr-1 pl-1">
                    <input type="time" aria-label={`${name}: opens`} className={TIME} value={o.opens} onChange={(e) => setDay(day, openings.map((x, j) => (j === i ? { ...x, opens: e.target.value } : x)))} required />
                    <span className="text-xs text-muted">to</span>
                    <input type="time" aria-label={`${name}: closes`} className={TIME} value={o.closes} onChange={(e) => setDay(day, openings.map((x, j) => (j === i ? { ...x, closes: e.target.value } : x)))} required />
                    {openings.length > 1 && <IconButton icon={X} label={`Remove this ${name} opening`} onClick={() => setDay(day, openings.filter((_, j) => j !== i))} />}
                  </div>
                ))}
                {openings.length < MAX_PER_DAY && <IconButton icon={Plus} label={`Add a ${name} opening`} onClick={() => setDay(day, [...openings, { opens: "", closes: "" }])} />}
                {day === 0 && (
                  <Button type="button" variant="ghost" size="sm" icon={Copy} onClick={() => copyToAll(0)}>
                    Same every day
                  </Button>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
