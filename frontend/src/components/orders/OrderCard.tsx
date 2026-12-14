"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarClock, MessageSquareText, UserRound } from "lucide-react";
import { IconCircle } from "@/components/ui/IconCircle";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/format";
import { timeInWords } from "@/lib/hours";
import { STATUS_LOOK, isLate, nextStep, stepLabel } from "@/lib/staffOrders";
import type { StaffOrder } from "@/lib/staffOrders";
import { Age, PaymentBadge, WhereBadge } from "./OrderBits";

/**
 * An open order on the board: where it goes, how long it has waited, what is
 * in it, and the one button for its usual next step. The card opens the
 * order's page for everything else.
 */
export function OrderCard({
  order,
  now,
  fresh,
  showBranch,
  onMove,
}: {
  order: StaffOrder;
  now: number;
  fresh?: boolean;
  showBranch?: boolean;
  onMove: (order: StaffOrder) => Promise<unknown>;
}) {
  const [busy, setBusy] = useState(false);
  const next = nextStep(order);
  const late = isLate(order, now);
  // a delivery goes out only once a rider is chosen: on its page
  const needsRider = next === "on_the_way" && !order.riderId;
  const later = order.scheduledFor && new Date(order.scheduledFor).getTime() > now + 15 * 60_000;
  const lines = order.items.slice(0, 4);

  const go = async () => {
    setBusy(true);
    await onMove(order);
    setBusy(false);
  };

  return (
    <article
      className={cn(
        "relative rounded-panel border bg-surface p-3.5 shadow-card transition-shadow",
        fresh ? "border-brand ring-2 ring-brand/30" : late ? "border-warning/50" : "border-line",
      )}
    >
      <Link href={`/board/${order.id}`} className="block rounded-panel focus-visible:outline-2" aria-label={`Order ${order.reference}, open it`}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-mono text-sm font-semibold text-ink">{order.reference}</p>
            <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted">
              <UserRound className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">{order.customerName ?? "Guest"}</span>
              {showBranch && <span className="truncate">· {order.branchName}</span>}
            </p>
          </div>
          <WhereBadge order={order} />
        </div>

        <ul className="mt-2.5 space-y-1 text-sm">
          {lines.map((i) => (
            <li key={i.id} className="flex gap-2">
              <span className="w-6 shrink-0 font-semibold text-ink tabular-nums">{i.quantity}×</span>
              <span className="min-w-0 text-ink-2">
                {i.name}
                {i.optionsText && <span className="text-muted"> · {i.optionsText}</span>}
              </span>
            </li>
          ))}
          {order.items.length > lines.length && <li className="pl-8 text-xs text-muted">and {order.items.length - lines.length} more</li>}
        </ul>
        {order.note && (
          <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-subtle px-2.5 py-1.5 text-xs text-ink-2">
            <MessageSquareText className="mt-0.5 size-3.5 shrink-0" aria-hidden /> <span className="line-clamp-2">{order.note}</span>
          </p>
        )}

        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1">
          <Age iso={order.createdAt} late={late} now={now} />
          {later && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-brand-strong">
              <CalendarClock className="size-3.5" aria-hidden /> For {timeInWords(order.scheduledFor!)}
            </span>
          )}
          <span className="ml-auto text-sm font-semibold text-ink tabular-nums">{formatMoney(order.total, "RWF")}</span>
        </div>
      </Link>

      <div className="mt-3 flex items-center gap-2">
        <PaymentBadge order={order} />
        {next && (
          needsRider ? (
            <Link href={`/board/${order.id}`} className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-full border border-line pr-1 pl-3 text-sm font-semibold text-ink hover:bg-subtle">
              Choose a rider <IconCircle icon={ArrowRight} size="sm" />
            </Link>
          ) : (
            <button
              type="button"
              onClick={go}
              disabled={busy}
              className={cn(
                "ml-auto inline-flex h-9 items-center gap-1.5 rounded-full pr-3 pl-1 text-sm font-semibold transition-transform active:scale-95 disabled:opacity-60",
                order.status === "placed" ? "bg-brand text-on-brand" : "bg-ink text-on-ink",
              )}
            >
              <IconCircle icon={STATUS_LOOK[next].icon} size="md" tone="inherit" spinning={busy} />
              {stepLabel(next, order.mode)}
            </button>
          )
        )}
      </div>
    </article>
  );
}
