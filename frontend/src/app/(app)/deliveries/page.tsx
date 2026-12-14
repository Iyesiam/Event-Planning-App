"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Bike, ChefHat, Focus, MapPin, Navigation, PackageCheck, Phone, Store, UserRound } from "lucide-react";
import { RequireAnyPermission, useAuth } from "@/components/auth/AuthProvider";
import { Age, BranchScopePicker, useNow } from "@/components/orders/OrderBits";
import { useBranchScope } from "@/components/orders/useBranchScope";
import { useLiveOrders } from "@/components/orders/useLiveOrders";
import { useOrderActions } from "@/components/orders/useOrderActions";
import { Badge } from "@/components/ui/Badge";
import { Button, IconButton } from "@/components/ui/Button";
import { Select } from "@/components/ui/Field";
import { IconCircle } from "@/components/ui/IconCircle";
import { PageHeader } from "@/components/ui/PageHeader";
import { ControlCenterSkeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/States";
import { ToggleRow } from "@/components/ui/Toggle";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/format";
import { P } from "@/lib/permissions";
import { STATUS_LOOK } from "@/lib/staffOrders";
import type { StaffOrder } from "@/lib/staffOrders";

const DeliveryMap = dynamic(() => import("@/components/map/DeliveryMap").then((m) => m.DeliveryMap), { ssr: false, loading: () => <div className="size-full animate-pulse bg-subtle" /> });

type Rider = { id: number; fullName: string };

const GROUPS = [
  { key: "ready", title: "Ready to go", icon: PackageCheck, tone: "success" as const, has: (o: StaffOrder) => o.status === "ready" },
  { key: "out", title: "On the way", icon: Bike, tone: "brand" as const, has: (o: StaffOrder) => o.status === "on_the_way" },
  { key: "cooking", title: "Still in the kitchen", icon: ChefHat, tone: "warning" as const, has: (o: StaffOrder) => ["placed", "accepted", "preparing"].includes(o.status) },
];

/** One delivery in the list: where, who, the rider, and its next step. */
function Delivery({
  order,
  now,
  selected,
  riders,
  onSelect,
  onRider,
  onMove,
}: {
  order: StaffOrder;
  now: number;
  selected: boolean;
  riders: Rider[] | null;
  onSelect: () => void;
  onRider: (id: number | null) => Promise<unknown>;
  onMove: (status: "on_the_way" | "completed") => Promise<unknown>;
}) {
  const [busy, setBusy] = useState(false);
  const run = async (p: Promise<unknown>) => {
    setBusy(true);
    await p;
    setBusy(false);
  };
  return (
    <li
      className={cn("rounded-panel border bg-surface p-3.5 transition-colors", selected ? "border-ink shadow-pop" : "border-line hover:border-faint")}
      onClick={(e) => !(e.target as HTMLElement).closest("a, button, [role=listbox], [role=option]") && onSelect()}
    >
      <div className="flex items-start gap-3">
        <IconCircle icon={STATUS_LOOK[order.status].icon} size="xl" tone={order.status === "ready" ? "success" : order.status === "on_the_way" ? "brand" : "warning"} />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2">
            <Link href={`/board/${order.id}`} className="font-mono text-sm font-semibold text-ink hover:text-brand-strong">
              {order.reference}
            </Link>
            <Age iso={order.readyAt ?? order.createdAt} now={now} className="ml-auto" />
          </p>
          <p className="mt-0.5 flex items-start gap-1 text-sm text-ink-2">
            <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden /> <span className="line-clamp-2">{order.deliveryAddress ?? "On the map"}</span>
          </p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-muted">
            <span className="inline-flex items-center gap-1">
              <UserRound className="size-3.5" aria-hidden /> {order.customerName ?? "Guest"}
            </span>
            {order.customerPhone && (
              <a href={`tel:${order.customerPhone}`} className="inline-flex items-center gap-1 text-brand-strong hover:underline">
                <Phone className="size-3.5" aria-hidden /> {order.customerPhone}
              </a>
            )}
            <span className="font-semibold text-ink tabular-nums">{formatMoney(order.total, "RWF")}</span>
            {order.paymentStatus === "unpaid" && <span className="text-warning">to collect</span>}
          </p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {order.status === "on_the_way" || !riders ? (
          <Badge icon={Bike} tone={order.riderName ? "neutral" : "warning"}>
            {order.riderName ?? "No rider yet"}
          </Badge>
        ) : (
          <Select label={`Rider for ${order.reference}`} icon={Bike} value={order.riderId ?? ""} onChange={(e) => run(onRider(e.target.value ? Number(e.target.value) : null))} className="min-w-40">
            <option value="">No rider yet</option>
            {riders.map((r) => (
              <option key={r.id} value={r.id}>
                {r.fullName}
              </option>
            ))}
          </Select>
        )}
        {order.deliveryLatitude !== null && (
          <IconButton
            label="Directions"
            icon={Navigation}
            tone="surface"
            onClick={() => window.open(`https://www.google.com/maps/dir/?api=1&destination=${order.deliveryLatitude},${order.deliveryLongitude}`, "_blank", "noopener")}
          />
        )}
        {order.status === "ready" && (
          <Button size="sm" icon={Bike} className="ml-auto" disabled={!order.riderId} loading={busy} onClick={() => run(onMove("on_the_way"))} title={order.riderId ? undefined : "Choose the rider first"}>
            Send out
          </Button>
        )}
        {order.status === "on_the_way" && (
          <Button size="sm" variant="dark" icon={PackageCheck} className="ml-auto" loading={busy} onClick={() => run(onMove("completed"))}>
            Delivered
          </Button>
        )}
      </div>
    </li>
  );
}

function DeliveriesPage() {
  const { user } = useAuth();
  const scope = useBranchScope();
  const [mine, setMine] = useState(false);
  const extra = useMemo<Record<string, string>>(() => ({ mode: "delivery", ...(mine ? { rider: "me" } : {}) }), [mine]);
  const live = useLiveOrders({ branchId: scope.branchId, enabled: scope.ready && !scope.noBranch, extra });
  const actions = useOrderActions((d) => live.replace(d.order));
  const now = useNow();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [fitSignal, setFitSignal] = useState(0);
  const [riders, setRiders] = useState<Rider[] | null>(null);

  // riders are chosen per branch: with every branch shown, on each order's page
  useEffect(() => {
    if (!scope.branchId) return setRiders(null);
    api<{ riders: Rider[] }>(`/admin/orders/riders?branchId=${scope.branchId}`, { quiet: true })
      .then((r) => setRiders(r.riders))
      .catch(() => setRiders(null));
  }, [scope.branchId]);

  if (scope.noBranch) return <EmptyState icon={Store} title="You are not in a branch yet" hint="Ask head office to put you in a branch; its deliveries then show here." />;

  const orders = live.orders;
  return (
    <>
      <PageHeader
        icon={Bike}
        title="Deliveries"
        subtitle={scope.branchName ?? "Every branch"}
        actions={
          <>
            <BranchScopePicker headOffice={scope.headOffice} branches={scope.branches} branchId={scope.branchId} branchName={scope.branchName} onChange={scope.setBranchId} />
            <ToggleRow state={mine ? "on" : "off"} onChange={() => setMine((m) => !m)} label="Only mine" hint={`Deliveries ${user.fullName.split(" ")[0]} rides`} />
          </>
        }
      />
      {!orders ? (
        <ControlCenterSkeleton />
      ) : (
        <div className="grid gap-4 lg:h-[calc(100dvh-12rem)] lg:min-h-[520px] lg:grid-cols-[minmax(0,1fr)_400px]">
          <div className="relative h-72 overflow-hidden rounded-card shadow-card sm:h-96 lg:h-full">
            <DeliveryMap orders={orders} selectedId={selectedId} fitSignal={fitSignal} onSelect={setSelectedId} className="size-full" />
            <div className="pointer-events-none absolute inset-x-3 top-3 z-[500] flex flex-wrap items-center gap-2">
              {GROUPS.filter((g) => orders.some(g.has)).map((g) => (
                <span key={g.key} className="pointer-events-auto">
                  <Badge icon={g.icon} tone={g.tone}>
                    {orders.filter(g.has).length} {g.title.toLowerCase()}
                  </Badge>
                </span>
              ))}
              <span className="pointer-events-auto ml-auto">
                <IconButton label="Show every delivery" icon={Focus} tone="surface" onClick={() => setFitSignal((n) => n + 1)} />
              </span>
            </div>
          </div>
          <div className="min-h-0 overflow-y-auto rounded-card bg-subtle/60 p-3">
            {orders.length === 0 ? (
              <EmptyState icon={Bike} title={mine ? "No deliveries for you right now" : "No deliveries right now"} hint="Delivery orders appear here from the moment they are placed." />
            ) : (
              GROUPS.map((g) => {
                const list = orders.filter(g.has);
                if (!list.length) return null;
                return (
                  <section key={g.key} className="mb-4 last:mb-0">
                    <h2 className="flex items-center gap-2 px-1 pb-2 text-sm font-semibold text-ink">
                      <IconCircle icon={g.icon} size="md" tone={g.tone} /> {g.title}
                      <span className="ml-auto text-xs text-muted tabular-nums">{list.length}</span>
                    </h2>
                    <ul className="space-y-2.5">
                      {list.map((o) => (
                        <Delivery
                          key={o.id}
                          order={o}
                          now={now}
                          selected={o.id === selectedId}
                          riders={riders}
                          onSelect={() => setSelectedId(o.id)}
                          onRider={(id) => actions.assignRider(o, id)}
                          onMove={(s) => actions.move(o, s)}
                        />
                      ))}
                    </ul>
                  </section>
                );
              })
            )}
          </div>
        </div>
      )}
    </>
  );
}

export default function Page() {
  return (
    <RequireAnyPermission permissions={[P.WORK_ORDERS, P.MANAGE_ORDERS]}>
      <DeliveriesPage />
    </RequireAnyPermission>
  );
}
