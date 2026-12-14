"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { LayoutDashboard, LogIn, Moon, ReceiptText, ShoppingBag, Store, Sun, UtensilsCrossed } from "lucide-react";
import { Logo } from "@/components/layout/Logo";
import { useTheme } from "@/components/theme/ThemeProvider";
import { IconButton } from "@/components/ui/Button";
import { IconCircle } from "@/components/ui/IconCircle";
import { cn } from "@/lib/cn";
import { isStaff } from "@/lib/permissions";
import { useCart } from "./Cart";
import { CurrencySwitcher, Price } from "./Currency";
import { useSignedIn } from "./useSignedIn";

/** Where the menu tab goes: the table's menu, the branch's, or the branches. */
function menuHref(cart: ReturnType<typeof useCart>) {
  if (cart.table) return `/t/${cart.table.key}`;
  if (cart.branch) return `/b/${cart.branch.slug}`;
  return "/order";
}

/**
 * The customer pages' frame. On top, a slim bar: the name, the branch being
 * ordered from, prices' currency, light or dark, and sign in. On phones, a
 * floating pill tab bar at the bottom (branches, menu, cart, orders), in
 * reach of the thumb, clear of the home bar, as an app has.
 */
export function ShopChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const cart = useCart();
  const user = useSignedIn();
  const { dark, setMode } = useTheme();

  const tabs: { href: string; label: string; icon: LucideIcon; active: boolean; badge?: number }[] = [
    { href: "/order", label: "Branches", icon: Store, active: pathname === "/order" },
    { href: menuHref(cart), label: "Menu", icon: UtensilsCrossed, active: pathname.startsWith("/b/") || pathname.startsWith("/t/") },
    { href: "/checkout", label: "Cart", icon: ShoppingBag, active: pathname === "/checkout", badge: cart.ready ? cart.count : 0 },
    { href: "/orders", label: "Orders", icon: ReceiptText, active: pathname === "/orders" || pathname.startsWith("/o/") || pathname === "/track" },
  ];

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b border-line/70 bg-canvas/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-2 px-4 sm:h-16 sm:px-6">
          <Link href="/order" className="shrink-0 rounded-full" aria-label="Servia: the branches">
            <Logo />
          </Link>
          {cart.branch && (
            <Link
              href={menuHref(cart)}
              className="ml-1 hidden min-w-0 items-center gap-1.5 rounded-full bg-subtle py-1 pr-3 pl-1 text-sm font-semibold text-ink-2 hover:text-ink md:flex"
            >
              <IconCircle icon={cart.table ? UtensilsCrossed : Store} size="sm" tone="surface" />
              <span className="truncate">
                {cart.branch.name}
                {cart.table ? ` · ${cart.table.label}` : ""}
              </span>
            </Link>
          )}
          <div className="ml-auto flex items-center gap-1.5">
            <CurrencySwitcher />
            <IconButton label={dark ? "Switch to light mode" : "Switch to dark mode"} icon={dark ? Sun : Moon} onClick={() => setMode(dark ? "light" : "dark")} />
            {user === null && (
              <Link href="/login" className="hidden h-10 items-center gap-1.5 rounded-full bg-subtle pr-3.5 pl-1.5 text-sm font-semibold text-ink-2 hover:text-ink sm:flex">
                <IconCircle icon={LogIn} size="md" tone="surface" /> Sign in
              </Link>
            )}
            {user && isStaff(user) && (
              <Link href="/dashboard" className="hidden h-10 items-center gap-1.5 rounded-full bg-ink pr-3.5 pl-1.5 text-sm font-semibold text-on-ink sm:flex">
                <IconCircle icon={LayoutDashboard} size="md" tone="inherit" /> Staff
              </Link>
            )}
            {/* the cart, on wide screens: on phones it is in the tab bar */}
            <Link
              href="/checkout"
              className={cn(
                "hidden h-10 items-center gap-2 rounded-full pr-3.5 pl-1.5 text-sm font-semibold lg:flex",
                cart.count ? "bg-brand text-on-brand" : "bg-subtle text-ink-2",
              )}
            >
              <IconCircle icon={ShoppingBag} size="md" tone="inherit" />
              {cart.count ? (
                <>
                  {cart.count} · <Price amount={cart.subtotal} />
                </>
              ) : (
                "Cart"
              )}
            </Link>
          </div>
        </div>
      </header>

      {/* room below for the tab bar on phones */}
      <main className="flex-1 pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-10">{children}</main>

      <nav
        aria-label="Servia"
        className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-md rounded-full border border-line/70 bg-surface/90 p-1.5 shadow-pop backdrop-blur-xl lg:hidden"
      >
        <ul className="grid grid-cols-4">
          {tabs.map((t) => (
            <li key={t.label}>
              <Link
                href={t.href}
                aria-current={t.active ? "page" : undefined}
                className={cn(
                  "relative flex h-[3.75rem] flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-semibold transition-colors active:scale-95",
                  t.active ? "bg-brand text-on-brand" : "text-muted",
                )}
              >
                <IconCircle icon={t.icon} size="md" tone={t.active ? "inherit" : "subtle"} />
                {t.label}
                {!!t.badge && (
                  <span className="absolute top-1.5 right-[calc(50%-1.35rem)] flex h-5 min-w-5 items-center justify-center rounded-full bg-ink px-1 text-[10px] font-bold text-on-ink tabular-nums ring-2 ring-surface">
                    {t.badge}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
