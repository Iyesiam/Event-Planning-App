import { ChartNoAxesColumn } from "lucide-react";
import { formatNumber } from "@/lib/format";
import { IconCircle } from "./IconCircle";

const DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const dayLabel = (iso: string) => DAY.format(new Date(`${iso}T00:00:00Z`));

/** A round, even axis maximum at or above the data maximum, so the middle tick is a whole number. */
function niceMax(max: number): number {
  if (max <= 4) return 4;
  const step = 10 ** Math.floor(Math.log10(max));
  for (const multiple of [1, 2, 4, 6, 8, 10]) {
    if (multiple * step >= max) return multiple * step;
  }
  return max;
}

/** 12500 → "12.5k", 2400000 → "2.4M": short enough for an axis. */
export function shortNumber(value: number): string {
  if (value >= 1e6) return `${+(value / 1e6).toFixed(1)}M`;
  if (value >= 1e3) return `${+(value / 1e3).toFixed(1)}k`;
  return formatNumber(value);
}

/** In words, when a chart has nothing to draw. */
export function EmptyChart({ text, className = "h-64" }: { text: string; className?: string }) {
  return (
    <div className={`flex flex-col items-center justify-center gap-3 rounded-panel border border-dashed border-line text-center ${className}`}>
      <IconCircle icon={ChartNoAxesColumn} size="2xl" />
      <p className="max-w-xs text-sm text-muted">{text}</p>
    </div>
  );
}

/**
 * One series per day as columns, in the accent (one series, one colour).
 * Many days stay readable: columns narrow, and only a few dates label the
 * axis. Each column says its value, and an optional detail line, on hover or
 * focus. Says so in words when every day is zero.
 */
export function DailyChart({
  data,
  label,
  format = formatNumber,
  emptyText,
}: {
  data: { day: string; value: number; detail?: string }[];
  /** What the values are, for screen readers: "Sales per day" */
  label: string;
  format?: (value: number) => string;
  emptyText: string;
}) {
  if (data.every((d) => d.value === 0)) return <EmptyChart text={emptyText} />;
  const max = niceMax(Math.max(...data.map((d) => d.value)));
  const marks = data.length <= 10 ? data.map((_, i) => i) : [0, Math.floor(data.length / 4), Math.floor(data.length / 2), Math.floor((3 * data.length) / 4), data.length - 1];
  return (
    <div>
      <div className="flex gap-3">
        <div className="flex h-64 w-10 shrink-0 flex-col justify-between text-right text-xs text-muted tabular-nums" aria-hidden>
          {[max, max / 2, 0].map((tick) => (
            <span key={tick} className="-my-2 leading-4">
              {shortNumber(tick)}
            </span>
          ))}
        </div>
        <div className="relative h-64 min-w-0 flex-1">
          {[0, 50, 100].map((p) => (
            <span key={p} className="absolute inset-x-0 border-t border-line" style={{ top: `${p}%` }} aria-hidden />
          ))}
          <ol className="absolute inset-0 flex items-end gap-[2px]" aria-label={label}>
            {data.map((d, index) => (
              <li
                key={d.day}
                tabIndex={0}
                aria-label={`${dayLabel(d.day)}: ${format(d.value)}${d.detail ? `, ${d.detail}` : ""}`}
                className="group relative flex h-full flex-1 flex-col items-center justify-end rounded-t-md hover:bg-subtle/70 focus-visible:bg-subtle/70"
              >
                {d.value > 0 && <span className="w-full max-w-5 rounded-t-[4px] bg-brand" style={{ height: `${(d.value / max) * 100}%`, minHeight: 3 }} />}
                <span
                  role="tooltip"
                  className={`pointer-events-none absolute bottom-full z-10 mb-1 hidden rounded-xl bg-ink px-3 py-2 text-left text-xs whitespace-nowrap text-on-ink shadow-pop group-hover:block group-focus-visible:block ${
                    index < 2 ? "left-0" : index > data.length - 3 ? "right-0" : "left-1/2 -translate-x-1/2"
                  }`}
                >
                  <span className="block text-on-ink/70">{dayLabel(d.day)}</span>
                  <span className="block font-semibold">{format(d.value)}</span>
                  {d.detail && <span className="block">{d.detail}</span>}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <div className="relative mt-2 ml-[3.25rem] h-4 text-xs text-muted" aria-hidden>
        {marks.map((i) => (
          <span key={i} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${((i + 0.5) / data.length) * 100}%` }}>
            {dayLabel(data[i].day)}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Ranked horizontal bars with the value at the tip. One hue: the bars show size, not identity. */
export function RankedBars({ items, format = formatNumber }: { items: { label: string; value: number; detail?: string }[]; format?: (value: number) => string }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item.label} className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] items-center gap-3 text-sm">
          <span className="min-w-0">
            <span className="block truncate font-medium text-ink-2">{item.label}</span>
            {item.detail && <span className="block truncate text-xs text-muted">{item.detail}</span>}
          </span>
          <span className="flex min-w-0 items-center gap-2" title={`${item.label}: ${format(item.value)}`}>
            <span className="h-3 rounded-r-[4px] bg-brand" style={{ width: `${(item.value / max) * 85}%`, minWidth: item.value > 0 ? 3 : 0 }} aria-hidden />
            <span className="shrink-0 font-semibold whitespace-nowrap text-ink tabular-nums">{format(item.value)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const WEEKDAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/**
 * When things happen: weekdays down, hours of the day across. One hue, light
 * to dark (more is darker), in five steps; every cell says its count on
 * hover. Says so in words when there is nothing to place.
 */
export function WeekHourHeatmap({ grid, unit, emptyText }: { grid: number[][]; unit: [string, string]; emptyText: string }) {
  const max = Math.max(0, ...grid.flat());
  if (max === 0) return <EmptyChart text={emptyText} className="h-56" />;
  const step = (v: number) => (v === 0 ? 0 : Math.min(5, Math.ceil((v / max) * 5)));
  const SHADES = ["bg-subtle", "bg-brand/20", "bg-brand/40", "bg-brand/60", "bg-brand/80", "bg-brand"];
  const busiest = grid.flatMap((hours, d) => hours.map((v, h) => ({ v, d, h }))).sort((a, b) => b.v - a.v)[0];
  const words = (v: number) => `${v} ${v === 1 ? unit[0] : unit[1]}`;
  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] table-fixed border-separate border-spacing-[3px]" aria-label={`${unit[1]} by weekday and hour of the day`}>
          <colgroup>
            <col className="w-12" />
          </colgroup>
          <thead>
            <tr>
              <th />
              {Array.from({ length: 24 }, (_, h) => (
                <th key={h} scope="col" className="text-[10px] font-medium text-muted">
                  {h % 3 === 0 ? `${String(h).padStart(2, "0")}h` : <span className="sr-only">{h}h</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grid.map((hours, d) => (
              <tr key={d}>
                <th scope="row" className="pr-2 text-left text-xs font-medium text-ink-2">
                  {WEEKDAYS[d]}
                </th>
                {hours.map((v, h) => (
                  <td
                    key={h}
                    tabIndex={v ? 0 : -1}
                    title={`${WEEKDAY_NAMES[d]}, ${String(h).padStart(2, "0")}:00–${String(h).padStart(2, "0")}:59: ${words(v)}`}
                    className={`h-7 rounded-[5px] ${SHADES[step(v)]} transition-transform hover:scale-110`}
                  >
                    <span className="sr-only">{v}</span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
        <p>
          Busiest: <span className="font-semibold text-ink">{WEEKDAY_NAMES[busiest.d]}s around {String(busiest.h).padStart(2, "0")}:00</span> ({words(busiest.v)})
        </p>
        <span className="flex items-center gap-1.5" aria-hidden>
          Fewer
          {SHADES.slice(1).map((c) => (
            <span key={c} className={`size-3 rounded-[3px] ${c}`} />
          ))}
          More
        </span>
      </div>
    </div>
  );
}
