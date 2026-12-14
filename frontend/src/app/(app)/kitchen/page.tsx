"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff, ChefHat, CircleCheck, Expand, MessageSquareText, Minimize, PackageCheck, Store } from "lucide-react";
import { RequireAnyPermission } from "@/components/auth/AuthProvider";
import { Age, BranchScopePicker, WhereBadge, useNow } from "@/components/orders/OrderBits";
import { useBranchScope } from "@/components/orders/useBranchScope";
import { useLiveOrders, useOrderSound } from "@/components/orders/useLiveOrders";
import { useOrderActions } from "@/components/orders/useOrderActions";
import { Badge } from "@/components/ui/Badge";
import { Button, IconButton } from "@/components/ui/Button";
import { IconCircle } from "@/components/ui/IconCircle";
import { PageHeader } from "@/components/ui/PageHeader";
import { Bone } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/States";
import { cn } from "@/lib/cn";
import { timeInWords } from "@/lib/hours";
import { P } from "@/lib/permissions";
import { isLate } from "@/lib/staffOrders";
import type { StaffOrder } from "@/lib/staffOrders";

/** One ticket: what to cook, big enough to read from the pass. */
function Ticket({ order, now, onMove }: { order: StaffOrder; now: number; onMove: (o: StaffOrder) => Promise<unknown> }) {
  const [busy, setBusy] = useState(false);
  const cooking = order.status === "preparing";
  const late = isLate(order, now);
  const later = order.scheduledFor && new Date(order.scheduledFor).getTime() > now + 15 * 60_000;
  const go = async () => {
    setBusy(true);
    await onMove(order);
    setBusy(false);
  };
  return (
    <article className={cn("flex flex-col rounded-card border-2 bg-surface p-4 shadow-card", late ? "border-warning" : cooking ? "border-brand" : "border-transparent")}>
      <header className="flex items-start justify-between gap-2">
        <div>
          <p className="font-mono text-lg font-semibold text-ink">{order.reference}</p>
          <Age iso={order.acceptedAt ?? order.createdAt} late={late} now={now} />
        </div>
        <WhereBadge order={order} />
      </header>
      {later && <Badge icon={ChefHat} tone="brand" className="mt-2 self-start">For {timeInWords(order.scheduledFor!)}</Badge>}
      <ul className="mt-3 flex-1 space-y-2.5 border-t border-line pt-3">
        {order.items.map((i) => (
          <li key={i.id} className="flex gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-ink text-base font-bold text-on-ink tabular-nums">{i.quantity}</span>
            <div className="min-w-0 pt-1">
              <p className="text-lg leading-snug font-semibold text-ink">{i.name}</p>
              {i.optionsText && <p className="text-base text-ink-2">{i.optionsText}</p>}
              {i.note && <p className="text-base font-medium text-warning">“{i.note}”</p>}
            </div>
          </li>
        ))}
      </ul>
      {order.note && (
        <p className="mt-3 flex gap-2 rounded-panel bg-warning-soft px-3 py-2 text-sm font-medium text-ink">
          <MessageSquareText className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden /> {order.note}
        </p>
      )}
      <button
        type="button"
        onClick={go}
        disabled={busy}
        className={cn(
          "mt-4 flex h-14 items-center justify-center gap-2 rounded-full text-base font-semibold transition-transform active:scale-[0.98] disabled:opacity-60",
          cooking ? "bg-success text-on-success" : "bg-brand text-on-brand",
        )}
      >
        <IconCircle icon={cooking ? PackageCheck : ChefHat} size="md" tone="inherit" spinning={busy} />
        {cooking ? "Ready" : "Start cooking"}
      </button>
    </article>
  );
}

function KitchenPage() {
  const scope = useBranchScope();
  const sound = useOrderSound();
  const live = useLiveOrders({ branchId: scope.branchId, enabled: scope.ready && !scope.noBranch, sound: sound.on });
  const actions = useOrderActions((d) => live.replace(d.order));
  const now = useNow(15_000);
  const [full, setFull] = useState(false);

  useEffect(() => {
    const onChange = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);
  const toggleFull = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});

  if (scope.noBranch) return <EmptyState icon={Store} title="You are not in a branch yet" hint="Ask head office to put you in a branch; its kitchen then shows here." />;

  // the kitchen cooks what was accepted; new orders wait on the board
  const tickets = live.orders?.filter((o) => o.status === "accepted" || o.status === "preparing") ?? null;
  const waiting = live.orders?.filter((o) => o.status === "placed").length ?? 0;
  const cooking = tickets?.filter((o) => o.status === "preparing").length ?? 0;

  return (
    <>
      <PageHeader
        icon={ChefHat}
        title="Kitchen"
        subtitle={tickets ? `${tickets.length} to cook · ${cooking} on the fire${waiting ? ` · ${waiting} new waiting on the board` : ""}` : (scope.branchName ?? "Every branch")}
        actions={
          <>
            <BranchScopePicker headOffice={scope.headOffice} branches={scope.branches} branchId={scope.branchId} branchName={scope.branchName} onChange={scope.setBranchId} />
            <IconButton label={sound.on ? "Sound on for new orders: turn off" : "Sound off: turn on"} icon={sound.on ? Bell : BellOff} tone="surface" onClick={sound.toggle} aria-pressed={sound.on} />
            <Button variant="secondary" icon={full ? Minimize : Expand} onClick={toggleFull}>
              {full ? "Leave full screen" : "Full screen"}
            </Button>
          </>
        }
      />
      {!tickets ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {[0, 1, 2].map((i) => (
            <Bone key={i} className="h-80 rounded-card" />
          ))}
        </div>
      ) : tickets.length === 0 ? (
        <EmptyState icon={CircleCheck} title="Nothing to cook right now" hint={waiting ? `${waiting} new order${waiting === 1 ? "" : "s"} waiting to be accepted on the board.` : "Accepted orders appear here, oldest first."} />
      ) : (
        <div className="hd-stagger grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {tickets.map((o) => (
            <Ticket key={o.id} order={o} now={now} onMove={(order) => actions.move(order, order.status === "preparing" ? "ready" : "preparing")} />
          ))}
        </div>
      )}
    </>
  );
}

export default function Page() {
  return (
    <RequireAnyPermission permissions={[P.WORK_ORDERS, P.MANAGE_ORDERS]}>
      <KitchenPage />
    </RequireAnyPermission>
  );
}
