"use client";

import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowRight, Clock, ReceiptText, Sparkles, Store } from "lucide-react";
import { MODE_ICON } from "@/components/shop/BranchBits";
import { Price } from "@/components/shop/Currency";
import { IconCircle } from "@/components/ui/IconCircle";
import { stateInWords } from "@/lib/hours";
import { categoryIcon } from "@/lib/shop";
import type { HighlightDish, Mode, PublicBranch } from "@/lib/shop";
import { DishRail } from "./DishRail";
import type { RailDish } from "./DishRail";
import { HeroSlides } from "./HeroSlides";
import type { HeroSlide } from "./HeroSlides";
import { LandingHeader } from "./LandingHeader";
import { DeliveryArt, PickupArt, TableArt } from "./SlideArt";

// Warm glows for the page behind each slide, in turn (decoration, not status)
const TINTS: [string, string, string][] = [
  ["#3a1408", "#e5480f", "#f5a524"],
  ["#2f1b0a", "#c26a12", "#f2c14e"],
  ["#14261a", "#3f8f4f", "#f59e0b"],
  ["#36101b", "#d9465f", "#f6a04d"],
  ["#1e1a33", "#7c5cd6", "#e5480f"],
];

/** Where a dish's "order" goes: its menu at a branch taking orders now (or the first that serves it), opened on the dish. */
function placeFor(dish: HighlightDish, branches: PublicBranch[]) {
  const serving = dish.branchSlugs.map((s) => branches.find((b) => b.slug === s)).filter((b): b is PublicBranch => !!b);
  const best = serving.find((b) => b.state.acceptingOrders) ?? serving[0];
  if (!best) return { href: "/order", where: "" };
  const others = serving.length - 1;
  return {
    href: `/b/${best.slug}?dish=${dish.id}`,
    where: branches.length < 2 ? (dish.description ?? "") : serving.length === branches.length ? "At every branch" : others ? `${best.name} and ${others} more` : best.name,
  };
}

/** What the branches together offer, for the "ways to order" card. */
function waysToOrder(branches: PublicBranch[]) {
  const fees = branches.filter((b) => b.modes.delivery && b.delivery).map((b) => b.delivery!.fee);
  const any = (key: "dineIn" | "pickup" | "delivery") => branches.length === 0 || branches.some((b) => b.modes[key]);
  const ways: { mode: Mode; title: string; text: React.ReactNode }[] = [];
  if (any("dineIn")) ways.push({ mode: "dine_in", title: "At the table", text: "Scan the code on your table. We bring it over." });
  if (any("pickup")) ways.push({ mode: "pickup", title: "Pick-up", text: "Order ahead. It is ready when you arrive." });
  if (any("delivery"))
    ways.push({
      mode: "delivery",
      title: "Delivery",
      text: fees.length && Math.min(...fees) > 0 ? <>To your door, from <Price amount={Math.min(...fees)} /></> : "To your door, wherever you are.",
    });
  return ways;
}

/**
 * The front door: one screen on a computer (nothing to scroll), like a lobby
 * screen. Left, what Servia is and the way in; right, the dishes turning on a
 * big plate; along the bottom, what people order most. On a phone the same,
 * one under the other, the order button first.
 */
export function Landing({ branches, dishes }: { branches: PublicBranch[]; dishes: HighlightDish[] }) {
  const open = branches.filter((b) => b.state.acceptingOrders);
  const rail: RailDish[] = dishes.map((d) => ({ ...d, ...placeFor(d, branches) }));
  const ways = waysToOrder(branches);

  const photoSlides: HeroSlide[] = rail
    .filter((d) => d.photoUrl)
    .slice(0, 5)
    .map((d, i) => ({
      key: `dish-${d.id}`,
      eyebrow: d.isFeatured ? "Popular" : "On the menu",
      icon: d.isFeatured ? Sparkles : categoryIcon(d.categoryIcon),
      title: d.name,
      text: d.description ?? "",
      photo: d.photoUrl,
      price: d.price,
      where: branches.length > 1 ? d.where : undefined,
      tint: TINTS[i % TINTS.length],
      cta: { label: "Order", href: d.href },
    }));
  // until the restaurant uploads dish photos, drawn scenes of the ways to order
  const ART = { dine_in: <TableArt />, pickup: <PickupArt />, delivery: <DeliveryArt /> };
  const TEXT = {
    dine_in: { title: "Order from your table", text: "Scan the QR code on the table, choose, and send it to the kitchen.", cta: { label: "See the menus", href: "/order" } },
    pickup: { title: "Order ahead, collect it", text: "We tell you when it will be ready, and when it is.", cta: { label: "Order for pick-up", href: "/order" } },
    delivery: { title: "Delivered to your door", text: "Follow your order from the kitchen to your door.", cta: { label: "Order a delivery", href: "/order" } },
  };
  const slides: HeroSlide[] = photoSlides.length
    ? photoSlides
    : ways.map((w, i) => ({ key: w.mode, eyebrow: w.title, icon: MODE_ICON[w.mode], ...TEXT[w.mode], art: ART[w.mode], tint: TINTS[i] }));

  return (
    <div className="relative flex min-h-dvh flex-col lg:h-dvh lg:overflow-hidden">
      <div className="hd-backdrop" aria-hidden />
      <LandingHeader />

      <main className="mx-auto flex min-h-0 w-full max-w-[1440px] flex-1 flex-col gap-6 px-4 pt-6 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6 lg:gap-4 lg:pt-3 lg:pb-5">
        <div className="grid min-h-0 flex-1 items-center gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-10">
          <div className="hd-stagger flex min-w-0 flex-col gap-5 lg:gap-[clamp(0.75rem,2.4vh,1.5rem)]">
            <OpenNow branches={branches} open={open} />
            <h1 className="max-w-[16ch] text-[clamp(2.4rem,min(5.4vw,7vh),4.5rem)] leading-[1.03] font-semibold tracking-tight text-balance text-ink">
              Good food, <span className="text-brand-strong">ordered</span> from <span className="text-brand-strong">your phone</span>.
            </h1>
            <p className="max-w-[46ch] text-base text-muted sm:text-lg [@media(max-height:820px)]:lg:hidden">
              Scan the code on your table, or order ahead for pick-up or delivery
              {branches.length > 1 ? ` from any of our ${branches.length} branches` : ""}. No account needed.
            </p>
            <div className="flex flex-wrap gap-2.5">
              <Link
                href="/order"
                className="flex h-12 items-center gap-2.5 rounded-full bg-brand pr-6 pl-2 text-base font-semibold text-on-brand shadow-card transition-transform active:scale-[0.97]"
              >
                <IconCircle icon={Store} size="lg" tone="inherit" />
                Order now
                <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link
                href="/track"
                className="hd-glass flex h-12 items-center gap-2.5 rounded-full border border-ink/60 pr-6 pl-2 text-base font-semibold text-ink transition-[background-color,transform] hover:bg-subtle active:scale-[0.97]"
              >
                <IconCircle icon={ReceiptText} size="lg" tone="subtle" />
                Find my order
              </Link>
            </div>
            <ul className="hd-glass hd-float grid max-w-2xl gap-1 rounded-[24px] border border-line/60 p-2 shadow-card sm:grid-cols-3">
              {ways.map((w) => (
                <li key={w.mode} className="flex items-start gap-3 rounded-[18px] p-2.5 lg:flex-col lg:gap-2 xl:flex-row xl:gap-3">
                  <IconCircle icon={MODE_ICON[w.mode]} size="xl" tone="brand" />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-ink">{w.title}</span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-muted">{w.text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex min-h-0 items-center justify-center lg:h-full">
            <HeroSlides slides={slides} />
          </div>
        </div>

        {rail.length > 0 && <DishRail dishes={rail} />}
      </main>
    </div>
  );
}

/** "3 of 4 branches taking orders", in green with a live dot, or when the first one opens, in grey. */
function OpenNow({ branches, open }: { branches: PublicBranch[]; open: PublicBranch[] }) {
  if (!branches.length) return null;
  let icon: LucideIcon | null = null;
  let words: string;
  if (open.length) {
    words = branches.length === 1 ? "Open now, taking orders" : open.length === branches.length ? `All ${branches.length} branches taking orders` : `${open.length} of ${branches.length} branches taking orders`;
  } else {
    icon = Clock;
    // the branch that opens first says when
    const soonest = [...branches].filter((b) => b.state.opensAt).sort((a, b) => Date.parse(a.state.opensAt!) - Date.parse(b.state.opensAt!))[0];
    words = soonest ? stateInWords(soonest.state) : "Closed now";
  }
  return (
    <p className="inline-flex w-fit items-center gap-2 rounded-full border border-line/60 bg-surface/70 py-1 pr-3.5 pl-1 text-sm font-semibold text-ink-2 shadow-card">
      {icon ? (
        <IconCircle icon={icon} size="sm" tone="subtle" />
      ) : (
        <span className="flex size-6 items-center justify-center rounded-full bg-success-soft" aria-hidden>
          <span className="hd-live-dot" />
        </span>
      )}
      {words}
    </p>
  );
}
