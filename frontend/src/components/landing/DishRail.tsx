"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Flame, Leaf, Plus, Sparkles } from "lucide-react";
import { Price } from "@/components/shop/Currency";
import { IconCircle } from "@/components/ui/IconCircle";
import { categoryIcon } from "@/lib/shop";
import type { HighlightDish } from "@/lib/shop";
import { RoundButton } from "./HeroSlides";

export type RailDish = HighlightDish & { href: string; where: string };

/**
 * The popular dishes, in a row along the bottom of the landing page: each a
 * card with its round photo rising over the top edge, its price in the
 * customer's currency, and a button that opens it on the branch's menu. The
 * row scrolls sideways (arrows on wide screens, a swipe on phones).
 */
export function DishRail({ dishes }: { dishes: RailDish[] }) {
  const row = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  useEffect(() => {
    const el = row.current;
    if (!el) return;
    const update = () => setEdges({ start: el.scrollLeft < 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  const scroll = (direction: number) => {
    const el = row.current;
    if (!el) return;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: smooth ? "smooth" : "auto" });
  };

  return (
    <section aria-labelledby="popular-title" className="hd-glass hd-float rounded-[28px] border border-line/60 px-3 pt-3 pb-3 shadow-card sm:px-4">
      <div className="flex items-center justify-between gap-3 px-1">
        <h2 id="popular-title" className="flex items-center gap-2 text-sm font-semibold text-ink">
          <IconCircle icon={Sparkles} size="sm" tone="brand" />
          Popular right now
        </h2>
        <div className="hidden gap-1.5 sm:flex">
          <RoundButton label="Earlier dishes" onClick={() => scroll(-1)} disabled={edges.start}>
            <ArrowLeft className="size-4" aria-hidden />
          </RoundButton>
          <RoundButton label="More dishes" onClick={() => scroll(1)} disabled={edges.end}>
            <ArrowRight className="size-4" aria-hidden />
          </RoundButton>
        </div>
      </div>
      <ul ref={row} className="hd-stagger -mx-1 flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pt-11 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {dishes.map((dish) => {
          const Icon = categoryIcon(dish.categoryIcon);
          return (
            <li key={dish.id} className="w-[168px] shrink-0 snap-start">
              <Link
                href={dish.href}
                className="group relative flex h-full flex-col items-center rounded-[22px] bg-surface px-3 pt-12 pb-3 text-center shadow-card ring-1 ring-line/70 transition-transform hover:-translate-y-0.5 active:scale-[0.98]"
              >
                <span className="absolute -top-9 flex size-[84px] items-center justify-center overflow-hidden rounded-full bg-brand-soft ring-4 ring-surface shadow-pop">
                  {dish.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={dish.photoUrl} alt="" loading="lazy" className="size-full object-cover transition-transform duration-500 group-hover:scale-110" />
                  ) : (
                    <Icon className="size-8 text-brand-strong" aria-hidden />
                  )}
                </span>
                <span className="line-clamp-1 text-sm font-semibold text-ink">{dish.name}</span>
                <span className="mt-0.5 flex h-5 items-center gap-1 truncate text-[11px] text-muted">
                  {dish.isVegetarian && <IconCircle icon={Leaf} size="xs" tone="success" />}
                  {dish.isSpicy && <IconCircle icon={Flame} size="xs" tone="danger" />}
                  <span className="truncate">{dish.where}</span>
                </span>
                <span className="mt-2 flex w-full items-center justify-between gap-2">
                  <Price amount={dish.price} className="truncate text-sm font-semibold text-ink tabular-nums" />
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand text-on-brand transition-transform group-active:scale-90" aria-hidden>
                    <Plus className="size-4" />
                  </span>
                </span>
                <span className="sr-only">: order it</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
