"use client";

import type { LucideIcon } from "lucide-react";
import { Bike, ChefHat, Inbox, PackageCheck } from "lucide-react";
import { IconCircle } from "@/components/ui/IconCircle";
import type { IconTone } from "@/components/ui/IconCircle";
import { Bone } from "@/components/ui/Skeleton";
import { nextStep } from "@/lib/staffOrders";
import type { OrderStatus, StaffOrder } from "@/lib/staffOrders";
import { OrderCard } from "./OrderCard";

type Column = { key: string; title: string; icon: LucideIcon; tone: IconTone; statuses: OrderStatus[]; empty: string };

const COLUMNS: Column[] = [
  { key: "new", title: "New", icon: Inbox, tone: "warning", statuses: ["placed"], empty: "No new orders. They appear here, with a sound." },
  { key: "kitchen", title: "In the kitchen", icon: ChefHat, tone: "brand", statuses: ["accepted", "preparing"], empty: "Nothing cooking right now." },
  { key: "ready", title: "Ready", icon: PackageCheck, tone: "success", statuses: ["ready"], empty: "Nothing waiting to be served or collected." },
  { key: "out", title: "On the way", icon: Bike, tone: "brand", statuses: ["on_the_way"], empty: "No deliveries out." },
];

/**
 * The open orders in columns by where they stand, oldest first in each (the
 * API sorts them so). On phones the columns stack; each card moves its order
 * one step with a tap.
 */
export function OrdersBoard({
  orders,
  now,
  fresh,
  showBranch,
  onMove,
}: {
  orders: StaffOrder[] | null;
  now: number;
  fresh: Set<number>;
  showBranch: boolean;
  onMove: (order: StaffOrder, status: OrderStatus) => Promise<unknown>;
}) {
  return (
    <div className="grid items-start gap-4 md:grid-cols-2 2xl:grid-cols-4">
      {COLUMNS.map((c) => {
        const list = orders?.filter((o) => c.statuses.includes(o.status)) ?? null;
        return (
          <section key={c.key} className="rounded-card bg-subtle/60 p-3" aria-label={c.title}>
            <h2 className="flex items-center gap-2 px-1 pb-3 text-sm font-semibold text-ink">
              <IconCircle icon={c.icon} size="md" tone={c.tone} /> {c.title}
              <span className="ml-auto rounded-full bg-surface px-2 py-0.5 text-xs text-ink-2 tabular-nums">{list?.length ?? "…"}</span>
            </h2>
            {!list ? (
              <div className="space-y-3">
                {[0, 1].map((i) => (
                  <Bone key={i} className="h-44 rounded-panel" />
                ))}
              </div>
            ) : list.length === 0 ? (
              <p className="rounded-panel border border-dashed border-line px-4 py-6 text-center text-sm text-muted">{c.empty}</p>
            ) : (
              <div className="hd-stagger space-y-3">
                {list.map((o) => (
                  <OrderCard
                    key={o.id}
                    order={o}
                    now={now}
                    fresh={fresh.has(o.id)}
                    showBranch={showBranch}
                    onMove={(order) => {
                      const next = nextStep(order);
                      return next ? onMove(order, next) : Promise.resolve();
                    }}
                  />
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
