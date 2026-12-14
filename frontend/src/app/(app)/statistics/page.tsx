"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Ban,
  Banknote,
  CalendarDays,
  CalendarRange,
  ChartColumn,
  Clock,
  FileSpreadsheet,
  FileType2,
  Filter,
  Layers,
  ReceiptText,
  RotateCcw,
  ShoppingBag,
  Store,
  Tag,
  Timer,
  TimerReset,
  UtensilsCrossed,
} from "lucide-react";
import { RequirePermission } from "@/components/auth/AuthProvider";
import { useBranchList } from "@/components/branches/useBranchList";
import { Tile } from "@/components/dashboard/DashboardBits";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { DailyChart, RankedBars, WeekHourHeatmap } from "@/components/ui/Charts";
import { Select, TextField } from "@/components/ui/Field";
import { PageHeader } from "@/components/ui/PageHeader";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Tabs } from "@/components/ui/Tabs";
import type { TabOption } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";
import { ApiError, api, errorMessage, query } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatMoney, formatNumber } from "@/lib/format";
import { P } from "@/lib/permissions";
import { MODE_LABEL } from "@/lib/shop";
import type { Mode } from "@/lib/shop";

type Statistics = {
  period: { from: string; to: string; days: number };
  kpis: {
    orders: number;
    completed: number;
    cancelled: number;
    cancelledPercent: number | null;
    stillOpen: number;
    sales: number;
    averageOrder: number | null;
    deliveryFees: number;
    unpaidDone: number;
    refunded: number;
    dishesSold: number;
    customers: number;
    toAcceptMinutes: number | null;
    toPrepareMinutes: number | null;
    toCompleteMinutes: number | null;
    onTimePercent: number | null;
  };
  byDay: { day: string; orders: number; completed: number; sales: number }[];
  byWeekHour: number[][];
  byMode: { mode: Mode; orders: number; completed: number; cancelled: number; sales: number }[];
  byBranch: { id: number; name: string; orders: number; completed: number; cancelled: number; sales: number; toPrepareMinutes: number | null }[];
  byCategory: { id: number | null; name: string; icon: string | null; quantity: number; sales: number }[];
  topDishes: { dishId: number | null; name: string; quantity: number; sales: number; orders: number }[];
  cancelReasons: { reason: string; orders: number }[];
  filters: string[];
};

type Preset = "today" | "7" | "30" | "90" | "month" | "custom";
const PRESETS: TabOption<Preset>[] = [
  { id: "today", label: "Today", icon: CalendarDays },
  { id: "7", label: "7 days", icon: CalendarDays },
  { id: "30", label: "30 days", icon: CalendarDays },
  { id: "90", label: "90 days", icon: CalendarDays },
  { id: "month", label: "This month", icon: CalendarRange },
  { id: "custom", label: "Custom", icon: Filter },
];

// days in Rwanda's local time, which the statistics use
const localToday = () => new Date(Date.now() + 2 * 3600_000).toISOString().slice(0, 10);
function rangeOf(preset: Preset, custom: { from: string; to: string }) {
  if (preset === "custom") return custom;
  const to = localToday();
  if (preset === "today") return { from: to, to };
  if (preset === "month") return { from: `${to.slice(0, 8)}01`, to };
  return { from: new Date(Date.parse(`${to}T00:00:00Z`) - (Number(preset) - 1) * 86400_000).toISOString().slice(0, 10), to };
}

const rwf = (v: number) => formatMoney(v, "RWF");
const plural = (n: number, one: string, many = `${one}s`) => `${formatNumber(n)} ${n === 1 ? one : many}`;

/** "8 min", "2 h 5 min" or "–" */
function mins(v: number | null) {
  if (v === null) return "–";
  if (v < 60) return `${v} min`;
  return `${Math.floor(v / 60)} h${v % 60 ? ` ${v % 60} min` : ""}`;
}

function Quiet({ children }: { children: React.ReactNode }) {
  return <p className="mt-4 rounded-panel bg-subtle p-4 text-sm text-muted">{children}</p>;
}

const NO_FILTERS = { branchId: "", mode: "" };

/** Sales and orders over a chosen period: the headline numbers, when customers order, what sells, each branch. With Excel and PDF. */
function StatisticsPage() {
  const toast = useToast();
  const branches = useBranchList();
  const [preset, setPreset] = useState<Preset>("30");
  const [custom, setCustom] = useState(() => rangeOf("30", { from: "", to: "" }));
  const [filters, setFilters] = useState(NO_FILTERS);
  const [stats, setStats] = useState<Statistics | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState<"xlsx" | "pdf" | null>(null);

  const range = rangeOf(preset, custom);
  const params = useMemo(() => query({ ...range, ...filters }), [range.from, range.to, filters]); // eslint-disable-line react-hooks/exhaustive-deps

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setStats(await api<Statistics>(`/admin/statistics${params}`));
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [params]);
  useEffect(() => {
    load();
  }, [load]);

  /** Downloads the export; errors come back as JSON and are shown as a toast. */
  const download = async (kind: "xlsx" | "pdf") => {
    setExporting(kind);
    try {
      const res = await fetch(`/api/admin/statistics/export.${kind}${params}`, { credentials: "same-origin" });
      if (!res.ok) throw new ApiError(res.status, (await res.json().catch(() => null))?.message ?? "The export failed. Try again.");
      const blob = await res.blob();
      const name = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? `sales.${kind}`;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = name;
      link.click();
      URL.revokeObjectURL(url);
      toast.success(kind === "pdf" ? "PDF downloaded" : "Excel file downloaded");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setExporting(null);
    }
  };

  const setFilter = (key: keyof typeof filters) => (e: { target: { value: string } }) => setFilters((f) => ({ ...f, [key]: e.target.value }));
  const filtered = Object.values(filters).some(Boolean);
  const k = stats?.kpis;

  return (
    <>
      <PageHeader
        icon={ChartColumn}
        title="Statistics"
        subtitle="Sales and orders over a period: how much, when customers order, what sells, and how each branch does. Times are Rwanda's."
        actions={
          <>
            <Button variant="secondary" icon={FileSpreadsheet} loading={exporting === "xlsx"} disabled={!!exporting || !stats} onClick={() => download("xlsx")}>
              Excel
            </Button>
            <Button icon={FileType2} loading={exporting === "pdf"} disabled={!!exporting || !stats} onClick={() => download("pdf")}>
              PDF
            </Button>
          </>
        }
      />

      <Card className="mb-4 p-4">
        <Tabs label="Period" options={PRESETS} value={preset} onChange={setPreset} />
        <div className="mt-3 flex flex-wrap items-end gap-2">
          {preset === "custom" && (
            <>
              <TextField label="From" icon={CalendarDays} type="date" value={custom.from} max={custom.to} onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))} className="w-44" />
              <TextField label="To" icon={CalendarDays} type="date" value={custom.to} min={custom.from} max={localToday()} onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))} className="w-44" />
            </>
          )}
          <Select label="Branch" icon={Store} value={filters.branchId} onChange={setFilter("branchId")} className="w-52">
            <option value="">Every branch</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
          <Select label="Way of ordering" icon={ShoppingBag} value={filters.mode} onChange={setFilter("mode")} className="w-52">
            <option value="">Every way of ordering</option>
            {(Object.keys(MODE_LABEL) as Mode[]).map((m) => (
              <option key={m} value={m}>
                {MODE_LABEL[m]}
              </option>
            ))}
          </Select>
          {filtered && (
            <Button variant="ghost" icon={RotateCcw} onClick={() => setFilters(NO_FILTERS)}>
              Clear
            </Button>
          )}
        </div>
      </Card>

      {error && !stats ? (
        <Card>
          <ErrorState message={error} onRetry={load} />
        </Card>
      ) : !stats || !k ? (
        <DashboardSkeleton label="Working out the statistics" />
      ) : k.orders === 0 ? (
        // nothing to count: say so, instead of a page of zeros and flat charts
        <Card>
          <EmptyState
            icon={ReceiptText}
            title={filtered ? "No orders match these filters" : preset === "today" ? "No orders yet today" : "No orders in this period"}
            hint={filtered ? `${stats.filters.join(" · ")}, from ${stats.period.from} to ${stats.period.to}.` : "Choose a longer period to see more."}
            action={
              filtered ? (
                <Button variant="secondary" icon={RotateCcw} onClick={() => setFilters(NO_FILTERS)}>
                  Clear the filters
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <div className={cn("space-y-4 transition-opacity", loading && "opacity-60")}>
          <div className="hd-stagger grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Tile icon={Banknote} label="Sales" value={rwf(k.sales)} note={`${plural(k.completed, "completed order")}`} tone="ink" className="col-span-2 lg:col-span-1" />
            <Tile icon={ReceiptText} label="Orders" value={k.orders} note={k.stillOpen ? `${formatNumber(k.stillOpen)} still in progress` : "All finished"} />
            <Tile icon={Banknote} label="Average order" value={k.averageOrder === null ? "–" : rwf(k.averageOrder)} note="Per completed order" />
            <Tile icon={Ban} label="Cancelled" value={k.cancelled} note={k.cancelledPercent === null ? "" : `${k.cancelledPercent}% of the orders`} />
            <Tile icon={UtensilsCrossed} label="Dishes sold" value={k.dishesSold} note={`To ${plural(k.customers, "customer")}`} />
            <Tile icon={Timer} label="To accept" value={mins(k.toAcceptMinutes)} note="Average, from placing" />
            <Tile icon={TimerReset} label="To prepare" value={mins(k.toPrepareMinutes)} note="Average, accepted to ready" />
            <Tile icon={Clock} label="Ready on time" value={k.onTimePercent === null ? "–" : `${k.onTimePercent}%`} note="By the time the customer was told" />
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
            <Card className="min-w-0 p-6 xl:col-span-3">
              <CardHeader icon={ChartColumn} title="Sales, day by day" hint={`Completed orders, by the day they were placed${stats.filters.length ? ` · ${stats.filters.join(" · ")}` : ""}`} />
              <div className="mt-6">
                <DailyChart
                  data={stats.byDay.map((d) => ({ day: d.day, value: d.sales, detail: plural(d.orders, "order") }))}
                  label="Sales per day"
                  format={rwf}
                  emptyText="No order was completed in this period yet."
                />
              </div>
            </Card>
            <Card className="min-w-0 p-6 xl:col-span-2">
              <CardHeader icon={ShoppingBag} title="How customers order" hint="Sales by way of ordering." />
              <div className="mt-5">
                <RankedBars items={stats.byMode.map((m) => ({ label: MODE_LABEL[m.mode], value: m.sales, detail: plural(m.orders, "order") }))} format={rwf} />
              </div>
              <dl className="mt-6 grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-panel bg-subtle p-3">
                  <dt className="text-xs text-muted">Delivery fees</dt>
                  <dd className="mt-0.5 font-semibold text-ink tabular-nums">{rwf(k.deliveryFees)}</dd>
                </div>
                <div className="rounded-panel bg-subtle p-3">
                  <dt className="text-xs text-muted">Done, not marked paid</dt>
                  <dd className="mt-0.5 font-semibold text-ink tabular-nums">{rwf(k.unpaidDone)}</dd>
                </div>
              </dl>
            </Card>
          </div>

          <Card className="p-6">
            <CardHeader icon={Clock} title="When customers order" hint="Orders by weekday and hour of the day, cancelled ones left out. The darker, the more." />
            <div className="mt-5">
              <WeekHourHeatmap grid={stats.byWeekHour} unit={["order", "orders"]} emptyText="No orders to place in the week for this period." />
            </div>
          </Card>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <Card className="p-6">
              <CardHeader icon={UtensilsCrossed} title="Best-selling dishes" hint="From completed orders, by how many were sold." />
              {stats.topDishes.length === 0 ? (
                <Quiet>No dish was sold in this period yet.</Quiet>
              ) : (
                <div className="mt-5">
                  <RankedBars items={stats.topDishes.slice(0, 10).map((d) => ({ label: d.name, value: d.quantity, detail: rwf(d.sales) }))} format={(v) => plural(v, "sold", "sold")} />
                </div>
              )}
            </Card>
            <Card className="p-6">
              <CardHeader icon={Tag} title="By category" hint="Sales from completed orders." />
              {stats.byCategory.length === 0 ? (
                <Quiet>No dish was sold in this period yet.</Quiet>
              ) : (
                <div className="mt-5">
                  <RankedBars items={stats.byCategory.map((c) => ({ label: c.name, value: c.sales, detail: plural(c.quantity, "dish", "dishes") }))} format={rwf} />
                </div>
              )}
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
            <Card className="min-w-0 p-6 xl:col-span-3">
              <CardHeader icon={Store} title="By branch" hint="Orders placed in the period; sales and preparation from the finished ones." />
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-subtle text-xs text-muted">
                      <th className="rounded-l-full px-3 py-2 text-left font-semibold">Branch</th>
                      <th className="px-3 py-2 text-right font-semibold">Orders</th>
                      <th className="px-3 py-2 text-right font-semibold">Cancelled</th>
                      <th className="px-3 py-2 text-right font-semibold">Sales</th>
                      <th className="rounded-r-full px-3 py-2 text-right font-semibold whitespace-nowrap">To prepare</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {stats.byBranch.map((b) => (
                      <tr key={b.id}>
                        <td className="px-3 py-2.5">
                          <Link href={`/branches/${b.id}`} className="font-medium text-ink hover:text-brand-strong">
                            {b.name}
                          </Link>
                        </td>
                        <td className="px-3 py-2.5 text-right text-ink-2 tabular-nums">{formatNumber(b.orders)}</td>
                        <td className="px-3 py-2.5 text-right text-ink-2 tabular-nums">{formatNumber(b.cancelled)}</td>
                        <td className="px-3 py-2.5 text-right font-semibold whitespace-nowrap text-ink tabular-nums">{rwf(b.sales)}</td>
                        <td className="px-3 py-2.5 text-right text-ink-2 tabular-nums">{mins(b.toPrepareMinutes)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
            <Card className="min-w-0 p-6 xl:col-span-2">
              <CardHeader icon={Layers} title="Why orders were cancelled" hint="The reasons the customers read." />
              {stats.cancelReasons.length === 0 ? (
                <Quiet>No order was cancelled in this period.</Quiet>
              ) : (
                <ul className="mt-4 divide-y divide-line">
                  {stats.cancelReasons.map((r) => (
                    <li key={r.reason} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                      <span className="min-w-0 text-ink-2">{r.reason}</span>
                      <span className="shrink-0 font-semibold text-ink tabular-nums">{plural(r.orders, "order")}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>
      )}
    </>
  );
}

export default function Page() {
  return (
    <RequirePermission permission={P.VIEW_STATISTICS}>
      <StatisticsPage />
    </RequirePermission>
  );
}
