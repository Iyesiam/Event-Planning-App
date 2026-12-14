"use client";

import Link from "next/link";
import { LayoutDashboard, LogIn, Moon, ReceiptText, Store, Sun } from "lucide-react";
import { Logo } from "@/components/layout/Logo";
import { CurrencySwitcher } from "@/components/shop/Currency";
import { useSignedIn } from "@/components/shop/useSignedIn";
import { useTheme } from "@/components/theme/ThemeProvider";
import { IconButton } from "@/components/ui/Button";
import { IconCircle } from "@/components/ui/IconCircle";
import { isStaff } from "@/lib/permissions";
import { KigaliClock } from "./KigaliClock";

/** The floating bar over the landing page: the name, Kigali's time, prices' currency, light or dark, find an order, sign in, order. */
export function LandingHeader() {
  const { dark, setMode } = useTheme();
  const user = useSignedIn();
  return (
    <header className="relative z-30 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-5 sm:pt-4">
      <div className="hd-glass hd-float mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-2 rounded-full border border-line/60 pr-2 pl-2 shadow-card">
        <Link href="/" className="shrink-0 rounded-full pr-2" aria-label="Servia, home">
          <Logo />
        </Link>
        <p className="hidden items-center gap-2 text-xs font-semibold tracking-[0.18em] text-muted uppercase xl:flex">
          Kigali <span className="text-faint">·</span> <KigaliClock />
        </p>
        <div className="flex items-center gap-1.5">
          <CurrencySwitcher className="hidden sm:block" />
          <IconButton label={dark ? "Switch to light mode" : "Switch to dark mode"} icon={dark ? Sun : Moon} onClick={() => setMode(dark ? "light" : "dark")} />
          <Link href="/track" className="hidden h-10 items-center gap-2 rounded-full bg-subtle pr-4 pl-1.5 text-sm font-semibold text-ink-2 transition-colors hover:bg-line md:flex">
            <IconCircle icon={ReceiptText} size="md" tone="surface" />
            Find my order
          </Link>
          {user && isStaff(user) ? (
            <Link href="/dashboard" className="flex h-10 items-center gap-2 rounded-full bg-subtle pr-4 pl-1.5 text-sm font-semibold text-ink-2 transition-colors hover:bg-line">
              <IconCircle icon={LayoutDashboard} size="md" tone="surface" />
              Staff
            </Link>
          ) : (
            user === null && (
              <Link href="/login" className="flex h-10 items-center gap-2 rounded-full bg-subtle pr-4 pl-1.5 text-sm font-semibold text-ink-2 transition-colors hover:bg-line">
                <IconCircle icon={LogIn} size="md" tone="surface" />
                Sign in
              </Link>
            )
          )}
          <Link
            href="/order"
            className="hidden h-10 items-center gap-2 rounded-full bg-brand pr-4 pl-1.5 text-sm font-semibold text-on-brand transition-transform active:scale-[0.97] sm:flex"
          >
            <IconCircle icon={Store} size="md" tone="inherit" />
            Order now
          </Link>
        </div>
      </div>
    </header>
  );
}
