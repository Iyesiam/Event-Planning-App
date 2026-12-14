"use client";

import Link from "next/link";
import { ChevronRight, Clock, MapPin, QrCode, Store, TriangleAlert } from "lucide-react";
import { IconCircle } from "@/components/ui/IconCircle";
import type { PublicBranch } from "@/lib/shop";
import { ModeChips, StateBadge } from "./BranchBits";

/**
 * Where to order from: the branches, open ones first, each with how it takes
 * orders and how long it usually takes. A closed one still opens, to order
 * for later. Someone at a table is pointed to the QR code on it.
 */
export function BranchList({ branches, failed }: { branches: PublicBranch[]; failed: boolean }) {
  const sorted = [...branches].sort((a, b) => Number(b.state.acceptingOrders) - Number(a.state.acceptingOrders));
  return (
    <div className="mx-auto max-w-5xl px-4 pt-6 sm:px-6 sm:pt-10">
      <div className="animate-rise">
        <h1 className="text-[clamp(1.75rem,4vw,2.6rem)] leading-tight font-semibold tracking-tight text-ink">
          Where are you <span className="text-brand-strong">eating today?</span>
        </h1>
        <p className="mt-2 max-w-xl text-[15px] text-muted">Choose a branch to see its menu and order for pick-up or delivery.</p>
      </div>

      <div className="mt-5 flex animate-rise items-center gap-3 rounded-card bg-surface p-3.5 shadow-card [animation-delay:60ms]">
        <IconCircle icon={QrCode} size="xl" tone="brand" />
        <p className="text-sm text-ink-2">
          <span className="font-semibold text-ink">Sitting at a table?</span> Scan the QR code on it with your camera: your order comes straight to your table.
        </p>
      </div>

      {failed ? (
        <div className="mt-8 flex flex-col items-center rounded-card bg-surface p-10 text-center shadow-card">
          <IconCircle icon={TriangleAlert} size="2xl" tone="warning" />
          <p className="mt-3 font-semibold text-ink">The branches could not be loaded</p>
          <p className="mt-1 text-sm text-muted">Check your connection and pull to refresh.</p>
        </div>
      ) : sorted.length === 0 ? (
        <div className="mt-8 flex flex-col items-center rounded-card bg-surface p-10 text-center shadow-card">
          <IconCircle icon={Store} size="2xl" />
          <p className="mt-3 font-semibold text-ink">No branch takes orders online yet</p>
          <p className="mt-1 text-sm text-muted">Come back soon, or visit us in person.</p>
        </div>
      ) : (
        <ul className="hd-stagger mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sorted.map((b) => (
            <li key={b.id}>
              <Link href={`/b/${b.slug}`} className="group block overflow-hidden rounded-card bg-surface shadow-card transition-transform active:scale-[0.99]">
                <div className="relative h-32 overflow-hidden bg-[radial-gradient(120%_120%_at_0%_0%,var(--color-brand)_0%,transparent_60%),radial-gradient(120%_120%_at_100%_100%,color-mix(in_oklab,var(--color-brand)_60%,#f5a524)_0%,var(--color-night)_75%)]">
                  {b.photoUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={b.photoUrl} alt="" className="size-full object-cover transition-transform duration-500 group-hover:scale-105" />
                  )}
                  <span className="absolute top-3 left-3">
                    <StateBadge state={b.state} />
                  </span>
                </div>
                <div className="p-4">
                  <div className="flex items-center gap-2">
                    <p className="min-w-0 flex-1 truncate text-lg font-semibold text-ink">{b.name}</p>
                    <ChevronRight className="size-5 text-faint transition-transform group-hover:translate-x-0.5" aria-hidden />
                  </div>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
                    <IconCircle icon={MapPin} size="xs" />
                    <span className="truncate">{b.address ?? "Address to come"}</span>
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
                    <IconCircle icon={Clock} size="xs" />
                    Usually ready in about {b.prepMinutes} min
                  </p>
                  <div className="mt-3">
                    <ModeChips branch={b} />
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
