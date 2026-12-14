"use client";

import { useEffect, useState } from "react";
import { Banknote, Clock, RotateCcw, Store, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Select } from "@/components/ui/Field";
import { MODE_ICON } from "@/components/shop/BranchBits";
import { cn } from "@/lib/cn";
import type { Mode } from "@/lib/shop";
import { STATUS_LOOK, ageInWords, doneLabel, whereLabel } from "@/lib/staffOrders";
import type { OrderStatus, StaffOrder } from "@/lib/staffOrders";
import type { BranchOption } from "@/components/branches/useBranchList";

export function OrderStatusBadge({ status, mode }: { status: OrderStatus; mode: Mode }) {
  const look = STATUS_LOOK[status];
  return (
    <Badge icon={look.icon} tone={look.tone}>
      {status === "completed" ? doneLabel(mode) : look.label}
    </Badge>
  );
}

export function PaymentBadge({ order }: { order: Pick<StaffOrder, "paymentStatus" | "paymentMethod"> }) {
  if (order.paymentStatus === "paid") return <Badge icon={Banknote} tone="success">Paid</Badge>;
  if (order.paymentStatus === "refunded") return <Badge icon={RotateCcw}>Refunded</Badge>;
  return (
    <Badge icon={Wallet} tone="warning">
      {order.paymentMethod === "on_delivery" ? "Pay on delivery" : "Pay at the counter"}
    </Badge>
  );
}

export function WhereBadge({ order }: { order: Pick<StaffOrder, "mode" | "tableLabel"> }) {
  return (
    <Badge icon={MODE_ICON[order.mode]} tone={order.mode === "dine_in" ? "ink" : "neutral"}>
      {whereLabel(order)}
    </Badge>
  );
}

/** A clock that keeps itself current: re-renders every 30 seconds. */
export function useNow(every = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(t);
  }, [every]);
  return now;
}

/** "12 min ago", amber once late. */
export function Age({ iso, late, now, className }: { iso: string; late?: boolean; now: number; className?: string }) {
  const words = ageInWords(iso, now);
  return (
    <span className={cn("inline-flex items-center gap-1 text-xs font-medium tabular-nums", late ? "text-warning" : "text-muted", className)}>
      <Clock className="size-3.5" aria-hidden />
      {words === "just now" ? words : `${words} ago`}
    </span>
  );
}

/** Head office's branch picker; staff see their branch's name. */
export function BranchScopePicker({
  headOffice,
  branches,
  branchId,
  branchName,
  onChange,
}: {
  headOffice: boolean;
  branches: BranchOption[];
  branchId: number | null;
  branchName: string | null;
  onChange: (id: number | null) => void;
}) {
  if (!headOffice) return branchName ? <Badge icon={Store}>{branchName}</Badge> : null;
  return (
    <Select label="Branch" icon={Store} value={branchId ?? ""} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)} className="min-w-48">
      <option value="">Every branch</option>
      {branches.map((b) => (
        <option key={b.id} value={b.id}>
          {b.isActive ? b.name : `${b.name} (inactive)`}
        </option>
      ))}
    </Select>
  );
}
