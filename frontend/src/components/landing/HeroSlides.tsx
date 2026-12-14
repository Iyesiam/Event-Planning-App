"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent, ReactNode } from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Pause, Play } from "lucide-react";
import { Price } from "@/components/shop/Currency";
import { IconCircle } from "@/components/ui/IconCircle";
import { cn } from "@/lib/cn";

// Each slide stays this long
const INTERVAL_MS = 6000;

export type HeroSlide = {
  key: string;
  eyebrow: string;
  icon: LucideIcon;
  title: string;
  text: string;
  /** The dish's own photo; without one the slide shows its drawn scene (`art`) in its colours */
  photo?: string | null;
  art?: ReactNode;
  /** RWF, shown in the customer's currency */
  price?: number;
  /** a short line under the price: "at Kimironko and Remera" */
  where?: string;
  /** colours for the glows behind the page */
  tint: [string, string, string];
  cta: { label: string; href: string };
};

/**
 * The landing page's hero: one big round plate at a time, a dish photo (or a
 * drawn scene), with a frosted card saying what it is and a way to order it.
 * It turns by itself (not with reduced motion, a hidden tab, or when paused),
 * by the arrows, the keyboard, a swipe or the dots. The page's glows take the
 * slide's colours.
 */
export function HeroSlides({ slides }: { slides: HeroSlide[] }) {
  const [index, setIndex] = useState(0);
  const [hiddenTab, setHiddenTab] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [still, setStill] = useState(false);
  const drag = useRef<number | null>(null);
  const count = slides.length;
  const current = slides[Math.min(index, count - 1)];

  const go = useCallback((step: number) => setIndex((i) => (i + step + count) % count), [count]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    setStill(media.matches);
    const onChange = () => setStill(media.matches);
    media.addEventListener("change", onChange);
    const onVisibility = () => setHiddenTab(document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      media.removeEventListener("change", onChange);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement.style;
    current.tint.forEach((c, i) => root.setProperty(`--land-${i + 1}`, c));
  }, [current]);

  const playing = count > 1 && !still && !userPaused && !hiddenTab;

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => go(1), INTERVAL_MS);
    return () => clearTimeout(timer);
  }, [index, playing, go]);

  const onPointerDown = (e: ReactPointerEvent) => {
    drag.current = e.clientX;
  };
  const onPointerUp = (e: ReactPointerEvent) => {
    const start = drag.current;
    drag.current = null;
    if (start === null) return;
    const dx = e.clientX - start;
    if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Dishes to try"
      className="flex min-h-0 w-full flex-col items-center"
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") go(1);
        if (e.key === "ArrowLeft") go(-1);
      }}
    >
      {/* The plate, with the card leaning on it */}
      <div className="relative w-full max-w-[340px] lg:max-w-[min(100%,calc(100dvh-26rem),500px)]">
      <div
        className="relative aspect-square w-full touch-pan-y select-none"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (drag.current = null)}
      >
        <span
          aria-hidden
          className="absolute inset-[6%] rounded-full blur-3xl transition-[background-color] duration-1000"
          style={{ backgroundColor: `color-mix(in oklab, ${current.tint[1]} 45%, transparent)` }}
        />
        {slides.map((slide, i) => {
          const on = i === index;
          return (
            <div
              key={slide.key}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${count}: ${slide.title}`}
              aria-hidden={!on}
              className="absolute inset-[4%] overflow-hidden rounded-full bg-night ring-8 ring-surface/70 shadow-pop"
              style={{
                opacity: on ? 1 : 0,
                transform: on ? "rotate(0deg) scale(1)" : "rotate(-28deg) scale(0.9)",
                transition: "opacity 0.9s ease, transform 1.1s cubic-bezier(0.65, 0, 0.35, 1)",
              }}
            >
              {slide.photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={slide.photo} alt="" draggable={false} loading={i === 0 ? "eager" : "lazy"} className="size-full object-cover" />
              ) : (
                <span
                  aria-hidden
                  className="flex size-full items-center justify-center"
                  style={{
                    background: `radial-gradient(120% 90% at 20% 15%, ${slide.tint[1]} 0%, transparent 55%), radial-gradient(110% 80% at 85% 90%, ${slide.tint[2]} 0%, transparent 60%), ${slide.tint[0]}`,
                  }}
                >
                  {slide.art}
                </span>
              )}
            </div>
          );
        })}

        {/* the counter, like a lobby screen's */}
        {count > 1 && (
          <span className="absolute top-[6%] right-[6%] rounded-full bg-night/55 px-2.5 py-1 text-xs font-semibold text-white tabular-nums backdrop-blur-sm" aria-hidden>
            {String(index + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}
          </span>
        )}
      </div>

        {/* what is on the plate: under the plate on phones, leaning on its side on computers */}
        <div
          key={current.key}
          className="hd-glass hd-float relative z-10 mx-auto -mt-12 w-[min(92%,320px)] animate-rise rounded-[22px] border border-line/60 p-3.5 shadow-pop lg:absolute lg:bottom-[4%] lg:-left-[30%] lg:mt-0 lg:w-[260px]"
          aria-live={playing ? "off" : "polite"}
        >
          <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.16em] text-brand-strong uppercase">
            <IconCircle icon={current.icon} size="xs" tone="brand" />
            {current.eyebrow}
          </p>
          <h2 className="mt-1.5 line-clamp-2 text-lg leading-snug font-semibold tracking-tight text-ink">{current.title}</h2>
          <p className="mt-0.5 line-clamp-2 text-xs text-muted">{current.text}</p>
          <div className="mt-3 flex items-end justify-between gap-2">
            <div className="min-w-0">
              {current.price !== undefined && <Price amount={current.price} className="block text-base font-semibold whitespace-nowrap text-ink tabular-nums" />}
              {current.where && <span className="block truncate text-[11px] text-muted">{current.where}</span>}
            </div>
            <Link
              href={current.cta.href}
              className="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-ink pr-3.5 pl-1 text-xs font-semibold whitespace-nowrap text-on-ink transition-transform active:scale-[0.96]"
            >
              <IconCircle icon={ArrowUpRight} size="sm" tone="inherit" />
              {current.cta.label}
            </Link>
          </div>
        </div>
      </div>

      {/* the controls */}
      {count > 1 && (
        <div className="mt-3 flex items-center gap-2">
          <RoundButton label="Previous" onClick={() => go(-1)}>
            <ArrowLeft className="size-4" aria-hidden />
          </RoundButton>
          <div className="flex">
            {slides.map((s, i) => (
              <button
                key={s.key}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Show ${s.title}`}
                aria-current={i === index ? "true" : undefined}
                className="group flex h-8 min-w-6 items-center justify-center px-0.5"
              >
                <span className={cn("relative block h-1.5 overflow-hidden rounded-full transition-all duration-500", i === index ? "w-7 bg-faint/40" : "w-1.5 bg-faint/60 group-hover:bg-faint")}>
                  {i === index && (
                    <span
                      key={`${index}-${playing}`}
                      className="absolute inset-y-0 left-0 rounded-full bg-ink"
                      style={playing ? { animation: `hd-fill ${INTERVAL_MS}ms linear forwards` } : { width: "100%" }}
                    />
                  )}
                </span>
              </button>
            ))}
          </div>
          {!still && (
            <RoundButton label={userPaused ? "Play" : "Pause"} onClick={() => setUserPaused((p) => !p)} subtle>
              {userPaused ? <Play className="size-3.5" aria-hidden /> : <Pause className="size-3.5" aria-hidden />}
            </RoundButton>
          )}
          <RoundButton label="Next" onClick={() => go(1)}>
            <ArrowRight className="size-4" aria-hidden />
          </RoundButton>
        </div>
      )}
    </section>
  );
}

export function RoundButton({ label, onClick, subtle, disabled, children }: { label: string; onClick: () => void; subtle?: boolean; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-full border text-ink transition-[background-color,transform,opacity] active:scale-95 disabled:opacity-35",
        subtle ? "border-transparent bg-subtle/80 hover:bg-line" : "hd-glass border-ink/60 hover:bg-subtle",
      )}
    >
      {children}
    </button>
  );
}
