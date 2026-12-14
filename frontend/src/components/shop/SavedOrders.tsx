"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, ReceiptText, Search, Store } from "lucide-react";
import { IconCircle } from "@/components/ui/IconCircle";
import { savedOrders } from "@/lib/myOrders";
import type { SavedOrder } from "@/lib/myOrders";
import { MODE_LABEL } from "@/lib/shop";
import { MODE_ICON } from "./BranchBits";
import { Price } from "./Currency";

/** The orders placed from this phone, newest first, each opening its page; and the way to find another. */
export function SavedOrders() {
  const [orders, setOrders] = useState<SavedOrder[] | null>(null);
  useEffect(() => {
    setOrders(savedOrders());
  }, []);
  return (
    <div className="mx-auto max-w-2xl px-4 pt-6 sm:px-6 sm:pt-10">
      <h1 className="animate-rise text-[clamp(1.6rem,3.5vw,2.2rem)] leading-tight font-semibold tracking-tight text-ink">Your orders</h1>
      <p className="mt-1.5 text-[15px] text-muted">The orders placed from this phone.</p>
      {orders && orders.length === 0 && (
        <div className="mt-6 flex flex-col items-center rounded-card bg-surface p-10 text-center shadow-card">
          <IconCircle icon={ReceiptText} size="2xl" />
          <p className="mt-3 font-semibold text-ink">No orders on this phone yet</p>
          <p className="mt-1 text-sm text-muted">When you order, it shows here so you can follow it.</p>
          <Link href="/order" className="mt-5 inline-flex h-12 items-center gap-2 rounded-full bg-brand pr-5 pl-1.5 font-semibold text-on-brand">
            <IconCircle icon={Store} size="md" tone="inherit" /> Order now
          </Link>
        </div>
      )}
      {orders && orders.length > 0 && (
        <ul className="hd-stagger mt-5 divide-y divide-line overflow-hidden rounded-card bg-surface shadow-card">
          {orders.map((o) => (
            <li key={o.key}>
              <Link href={`/o/${o.key}`} className="flex items-center gap-3 p-4 active:bg-subtle">
                <IconCircle icon={MODE_ICON[o.mode]} size="xl" tone="brand" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold text-ink">{o.branchName}</span>
                  <span className="block text-xs text-muted">
                    <span className="font-mono">{o.reference}</span> · {MODE_LABEL[o.mode]} · {new Date(o.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
                  </span>
                </span>
                <Price amount={o.total} className="text-sm font-semibold text-ink tabular-nums" />
                <ChevronRight className="size-4 text-faint" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link href="/track" className="mt-5 flex items-center justify-center gap-1.5 py-2 text-sm font-semibold text-ink-2">
        <Search className="size-4" aria-hidden /> Find an order with its reference
      </Link>
    </div>
  );
}
