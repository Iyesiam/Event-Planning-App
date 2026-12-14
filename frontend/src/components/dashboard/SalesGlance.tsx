"use client";

import { useEffect, useState } from "react";
import { ArrowRight, ChartColumn } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { DailyChart } from "@/components/ui/Charts";
import { Bone } from "@/components/ui/Skeleton";
import { api, query } from "@/lib/api";
import { formatMoney, formatNumber } from "@/lib/format";

type Glance = {
  kpis: { orders: number; completed: number; sales: number; averageOrder: number | null; cancelled: number };
  byDay: { day: string; orders: number; sales: number }[];
  topDishes: { name: string; quantity: number }[];
};

const localToday = () => new Date(Date.now() + 2 * 3600_000).toISOString().slice(0, 10);
const rwf = (v: number) => formatMoney(v, "RWF");

/** Head office's home: the last seven days' sales, the best sellers, and the way to the full statistics. */
export function SalesGlance({ branchId }: { branchId: number | null }) {
  const [data, setData] = useState<Glance | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const to = localToday();
    const from = new Date(Date.parse(`${to}T00:00:00Z`) - 6 * 86400_000).toISOString().slice(0, 10);
    api<Glance>(`/admin/statistics${query({ from, to, branchId: branchId ?? undefined })}`, { quiet: true })
      .then(setData)
      .catch(() => setFailed(true));
  }, [branchId]);
  if (failed) return null;

  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <CardHeader icon={ChartColumn} title="The last 7 days" hint="Sales from completed orders, by the day they were placed." />
        <ButtonLink href="/statistics" variant="secondary" icon={ArrowRight}>
          All statistics
        </ButtonLink>
      </div>
      {!data ? (
        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_260px]">
          <Bone className="h-64 rounded-panel" />
          <Bone className="h-64 rounded-panel" />
        </div>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_260px]">
          <DailyChart
            data={data.byDay.map((d) => ({ day: d.day, value: d.sales, detail: `${formatNumber(d.orders)} order${d.orders === 1 ? "" : "s"}` }))}
            label="Sales per day, the last 7 days"
            format={rwf}
            emptyText="No order was completed in the last 7 days."
          />
          <div className="space-y-3">
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div className="col-span-2 rounded-panel bg-ink p-4 text-on-ink">
                <dt className="text-xs text-on-ink/70">Sales</dt>
                <dd className="mt-0.5 text-2xl font-semibold tabular-nums">{rwf(data.kpis.sales)}</dd>
              </div>
              <div className="rounded-panel bg-subtle p-3">
                <dt className="text-xs text-muted">Orders</dt>
                <dd className="mt-0.5 font-semibold text-ink tabular-nums">{formatNumber(data.kpis.orders)}</dd>
              </div>
              <div className="rounded-panel bg-subtle p-3">
                <dt className="text-xs text-muted">Average</dt>
                <dd className="mt-0.5 font-semibold whitespace-nowrap text-ink tabular-nums">{data.kpis.averageOrder === null ? "–" : rwf(data.kpis.averageOrder)}</dd>
              </div>
            </dl>
            <div className="rounded-panel border border-line p-3">
              <p className="text-xs font-medium text-muted">Best sellers</p>
              {data.topDishes.length === 0 ? (
                <p className="mt-1 text-sm text-muted">Nothing sold yet.</p>
              ) : (
                <ol className="mt-1 space-y-1 text-sm">
                  {data.topDishes.slice(0, 3).map((d, i) => (
                    <li key={d.name} className="flex justify-between gap-2">
                      <span className="truncate text-ink-2">
                        {i + 1}. {d.name}
                      </span>
                      <span className="shrink-0 font-semibold text-ink tabular-nums">{formatNumber(d.quantity)}</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
