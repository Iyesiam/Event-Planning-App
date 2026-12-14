"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Flame, Info, LayoutGrid, Leaf, MapPin, Plus, Search, ShoppingBag, Sparkles, Store, Users, X, Zap } from "lucide-react";
import { Note } from "@/components/ui/Card";
import { useConfirm } from "@/components/ui/Confirm";
import { IconCircle } from "@/components/ui/IconCircle";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { stateInWords } from "@/lib/hours";
import { MODE_LABEL, categoryIcon } from "@/lib/shop";
import type { MenuCategory, MenuDish, Mode, PublicBranch } from "@/lib/shop";
import { MODE_ICON, StateBadge } from "./BranchBits";
import { unitPriceOf, useCart } from "./Cart";
import { CartPanel } from "./CartPanel";
import { Price } from "./Currency";
import { DishSheet } from "./DishSheet";
import { CategoryIcon } from "@/components/ui/CategoryIcon";

type Table = { key: string; label: string };

/** A dish as a card: the photo in a circle over the top edge, what it is, the price and a round + button. */
function DishCard({ dish, iconName, onOpen, onQuickAdd }: { dish: MenuDish; iconName: string; onOpen: () => void; onQuickAdd: () => void }) {
  // a dish with a choice to make opens; one without goes straight in
  const needsChoice = dish.optionGroups.some((g) => g.minChoices > 0);
  return (
    <li className="pt-10">
      <div
        className={cn(
          "group relative flex h-full flex-col rounded-card bg-surface px-3 pt-14 pb-3 text-center shadow-card transition-transform sm:px-4",
          dish.soldOut ? "opacity-60" : "hover:-translate-y-0.5",
        )}
      >
        <button type="button" onClick={onOpen} className="absolute -top-10 left-1/2 flex size-24 -translate-x-1/2 items-center justify-center overflow-hidden rounded-full bg-brand-soft shadow-pop ring-4 ring-surface" aria-label={`${dish.name}: see and choose`}>
          {dish.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={dish.photoUrl} alt="" loading="lazy" className="size-full object-cover transition-transform duration-500 group-hover:scale-105" />
          ) : (
            <CategoryIcon name={iconName} className="size-10 text-brand-strong" />
          )}
        </button>
        <button type="button" onClick={onOpen} className="min-w-0 text-center">
          <span className="line-clamp-2 text-[15px] leading-snug font-semibold text-ink">{dish.name}</span>
          {dish.description && <span className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted">{dish.description}</span>}
        </button>
        <div className="mt-1.5 flex flex-wrap justify-center gap-x-2 text-[11px] font-medium text-muted">
          {dish.isVegetarian && (
            <span className="inline-flex items-center gap-0.5">
              <Leaf className="size-3" aria-hidden /> Veg
            </span>
          )}
          {dish.isSpicy && (
            <span className="inline-flex items-center gap-0.5">
              <Flame className="size-3" aria-hidden /> Spicy
            </span>
          )}
          {!!dish.calories && <span>{dish.calories} kcal</span>}
          {!!dish.serves && <span>Serves {dish.serves}</span>}
        </div>
        <div className="mt-auto flex items-center justify-between gap-2 pt-3">
          <span className="min-w-0 text-left text-[15px] font-semibold text-ink tabular-nums">
            {dish.soldOut ? <span className="text-sm text-muted">Sold out</span> : <Price amount={dish.price} />}
          </span>
          {!dish.soldOut && (
            <button
              type="button"
              onClick={needsChoice ? onOpen : onQuickAdd}
              aria-label={needsChoice ? `Choose options for ${dish.name}` : `Add ${dish.name}`}
              className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand text-on-brand shadow-pop transition-transform active:scale-90"
            >
              <Plus className="size-5" strokeWidth={2.5} aria-hidden />
            </button>
          )}
        </div>
      </div>
    </li>
  );
}

/** A dish as a row, for phones: the plate photo, what it is, the price in the accent and a round + (the "My order" shots). */
function DishRow({ dish, iconName, onOpen, onQuickAdd }: { dish: MenuDish; iconName: string; onOpen: () => void; onQuickAdd: () => void }) {
  const needsChoice = dish.optionGroups.some((g) => g.minChoices > 0);
  const tags = [
    dish.isVegetarian && { icon: Leaf, text: "Veg" },
    dish.isSpicy && { icon: Flame, text: "Spicy" },
    !!dish.calories && { icon: Zap, text: `${dish.calories} kcal` },
    !!dish.serves && { icon: Users, text: `Serves ${dish.serves}` },
  ].filter(Boolean) as { icon: typeof Leaf; text: string }[];
  return (
    <li className={cn("flex items-center gap-3 rounded-card bg-surface p-2.5 pr-3 shadow-card", dish.soldOut && "opacity-60")}>
      <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-label={`${dish.name}: see and choose`}>
        <span className="flex size-[4.5rem] shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-soft shadow-pop ring-4 ring-subtle">
          {dish.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={dish.photoUrl} alt="" loading="lazy" className="size-full object-cover" />
          ) : (
            <CategoryIcon name={iconName} className="size-7 text-brand-strong" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-1 text-[15px] font-semibold text-ink">{dish.name}</span>
          {tags.length > 0 ? (
            <span className="mt-0.5 flex flex-wrap gap-x-2.5 text-[11px] font-medium text-muted">
              {tags.slice(0, 2).map((t) => (
                <span key={t.text} className="inline-flex items-center gap-1">
                  <t.icon className="size-3" aria-hidden /> {t.text}
                </span>
              ))}
            </span>
          ) : (
            dish.description && <span className="mt-0.5 line-clamp-1 text-xs text-muted">{dish.description}</span>
          )}
          <span className="mt-1 block text-[15px] font-semibold text-brand-strong tabular-nums">{dish.soldOut ? <span className="text-sm text-muted">Sold out</span> : <Price amount={dish.price} />}</span>
        </span>
      </button>
      {!dish.soldOut && (
        <button
          type="button"
          onClick={needsChoice ? onOpen : onQuickAdd}
          aria-label={needsChoice ? `Choose options for ${dish.name}` : `Add ${dish.name}`}
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand text-on-brand shadow-pop transition-transform active:scale-90"
        >
          <Plus className="size-5" strokeWidth={2.5} aria-hidden />
        </button>
      )}
    </li>
  );
}

/**
 * A branch's menu, to order from: the branch's banner, how the order is
 * served, search and category tiles, the dishes, and the cart (beside the
 * menu on wide screens; a bar opening a sheet on phones). Ordering from a
 * table's QR code, `table` fixes the branch and the table.
 */
export function BranchMenu({ branch, categories, table = null }: { branch: PublicBranch; categories: MenuCategory[]; table?: Table | null }) {
  const cart = useCart();
  const toast = useToast();
  const confirm = useConfirm();
  const [category, setCategory] = useState<number | "all">("all");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<{ dish: MenuDish; icon: string } | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [elsewhere, setElsewhere] = useState<{ name: string; count: number } | null>(null);
  const started = useRef(false);

  const modes = (["pickup", "delivery"] as Mode[]).filter((m) => (m === "pickup" ? branch.modes.pickup : branch.modes.delivery));

  // this branch (and table) becomes the cart's; a cart from another branch is kept until the customer decides
  useEffect(() => {
    if (!cart.ready || started.current) return;
    started.current = true;
    const sameBranch = cart.branch?.id === branch.id && (cart.table?.key ?? null) === (table?.key ?? null);
    const target = { id: branch.id, slug: branch.slug, name: branch.name };
    if (!sameBranch && cart.lines.length && cart.branch) {
      setElsewhere({ name: cart.table ? `${cart.branch.name}, ${cart.table.label}` : cart.branch.name, count: cart.count });
      return;
    }
    cart.begin(target, table, table ? "dine_in" : modes.includes(cart.mode) ? cart.mode : modes[0]);
    const removed = cart.reconcile(categories);
    if (removed.length) toast.error(`No longer available, taken out of your cart: ${removed.join(", ")}`);
  }, [cart, branch, table, categories, modes, toast]);

  // "?dish=12" (from the landing page) opens that dish once; the address then drops it
  useEffect(() => {
    const url = new URL(window.location.href);
    const id = Number(url.searchParams.get("dish"));
    if (!id) return;
    for (const c of categories) {
      const dish = c.dishes.find((d) => d.id === id);
      if (dish && !dish.soldOut) setOpen({ dish, icon: c.icon });
    }
    url.searchParams.delete("dish");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }, [categories]);

  const startHere = () => {
    cart.begin({ id: branch.id, slug: branch.slug, name: branch.name }, table, table ? "dine_in" : modes[0]);
    setElsewhere(null);
  };

  const ours = !elsewhere && cart.branch?.id === branch.id;

  const add = (dish: MenuDish, line: { choiceIds: number[]; quantity: number; note: string | null; unitPrice: number; optionsText: string | null }) => {
    if (elsewhere) {
      void confirm({
        title: "Start a new order here?",
        message: `Your cart has ${elsewhere.count} item${elsewhere.count === 1 ? "" : "s"} from ${elsewhere.name}. Ordering from ${branch.name} empties it.`,
        confirmLabel: "Start here",
        cancelLabel: "Keep my cart",
        tone: "warning",
        icon: ShoppingBag,
        action: async () => {
          startHere();
          cart.add({ dishId: dish.id, name: dish.name, photoUrl: dish.photoUrl, ...line });
          setOpen(null);
          toast.success(`${line.quantity} × ${dish.name} added`);
        },
      });
      return;
    }
    cart.add({ dishId: dish.id, name: dish.name, photoUrl: dish.photoUrl, ...line });
    setOpen(null);
    toast.success(`${line.quantity} × ${dish.name} added`);
  };

  const all = categories.flatMap((c) => c.dishes.map((d) => ({ dish: d, icon: c.icon })));
  const featured = all.filter((x) => x.dish.isFeatured && !x.dish.soldOut);
  const q = search.trim().toLowerCase();
  const shown = useMemo(
    () =>
      categories
        .filter((c) => category === "all" || c.id === category)
        .map((c) => ({ ...c, dishes: c.dishes.filter((d) => !q || `${d.name} ${d.description ?? ""}`.toLowerCase().includes(q)) }))
        .filter((c) => c.dishes.length),
    [categories, category, q],
  );

  const closedNote = !branch.state.acceptingOrders && (
    <Note icon={Info} tone="warning">
      {table
        ? `${branch.name} is not taking orders right now (${stateInWords(branch.state).toLowerCase()}). Ask a waiter.`
        : `${stateInWords(branch.state)}. You can still order pick-up${branch.modes.delivery ? " or delivery" : ""} for later, when it is open.`}
    </Note>
  );

  return (
    <div className="mx-auto max-w-[1400px] px-4 pt-4 sm:px-6 sm:pt-6 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-6">
      <div className="min-w-0">
        {/* the branch, as a banner (Bell fresh) */}
        <section className="relative animate-rise overflow-hidden rounded-card bg-night text-white shadow-card">
          {branch.photoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={branch.photoUrl} alt="" className="absolute inset-0 size-full object-cover opacity-45" />
          )}
          <div className="absolute inset-0 bg-[radial-gradient(120%_140%_at_0%_0%,color-mix(in_oklab,var(--color-brand)_55%,transparent)_0%,transparent_60%)]" aria-hidden />
          <div className="relative flex flex-col gap-4 p-5 sm:flex-row sm:items-end sm:p-6">
            <div className="min-w-0 flex-1">
              <StateBadge state={branch.state} />
              <h1 className="mt-2 text-[clamp(1.5rem,3.5vw,2.2rem)] leading-tight font-semibold tracking-tight">{branch.name}</h1>
              {branch.address && (
                <p className="mt-1 flex items-center gap-1.5 text-sm text-white/75">
                  <MapPin className="size-4 shrink-0" aria-hidden /> <span className="truncate">{branch.address}</span>
                </p>
              )}
            </div>
            <dl className="grid grid-cols-3 gap-3 border-t border-white/15 pt-3 text-center sm:flex sm:gap-5 sm:border-0 sm:pt-0">
              <div>
                <dt className="text-[11px] tracking-wide text-white/60 uppercase">Dishes</dt>
                <dd className="text-2xl font-semibold tabular-nums">{all.length}</dd>
              </div>
              <div>
                <dt className="text-[11px] tracking-wide text-white/60 uppercase">Categories</dt>
                <dd className="text-2xl font-semibold tabular-nums">{categories.length}</dd>
              </div>
              <div>
                <dt className="text-[11px] tracking-wide text-white/60 uppercase">Ready in</dt>
                <dd className="text-2xl font-semibold tabular-nums">
                  ~{branch.prepMinutes}
                  <span className="text-sm"> min</span>
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {elsewhere && (
          <Note icon={ShoppingBag} tone="warning" className="mt-4">
            Your cart has {elsewhere.count} item{elsewhere.count === 1 ? "" : "s"} from {elsewhere.name}. Adding a dish here starts a new order.{" "}
            <button type="button" onClick={startHere} className="font-semibold underline">
              Start here now
            </button>
          </Note>
        )}
        {closedNote && <div className="mt-4">{closedNote}</div>}

        {/* how it is served: fixed by the table's QR code, or the customer's choice */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {table ? (
            <span className="inline-flex h-11 items-center gap-2 rounded-full bg-brand pr-4 pl-1.5 text-sm font-semibold text-on-brand">
              <IconCircle icon={MODE_ICON.dine_in} size="md" tone="inherit" /> {table.label}: served at your table
            </span>
          ) : (
            <div className="inline-flex rounded-full bg-surface p-1 shadow-card" role="radiogroup" aria-label="How do you want your order?">
              {modes.map((m) => {
                const on = ours && cart.mode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => (ours ? cart.setMode(m) : cart.begin({ id: branch.id, slug: branch.slug, name: branch.name }, null, m))}
                    className={cn("inline-flex h-10 items-center gap-2 rounded-full pr-4 pl-1 text-sm font-semibold transition-colors", on ? "bg-ink text-on-ink" : "text-ink-2 hover:text-ink")}
                  >
                    <IconCircle icon={MODE_ICON[m]} size="md" tone={on ? "inherit" : "subtle"} />
                    {MODE_LABEL[m]}
                  </button>
                );
              })}
            </div>
          )}
          {!table && branch.modes.dineIn && <span className="text-xs text-muted">At a table? Scan its QR code.</span>}
        </div>

        {/* search, then the category tiles */}
        <label className="relative mt-4 block">
          <span className="sr-only">Search the menu</span>
          <span className="pointer-events-none absolute top-1/2 left-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full bg-subtle text-ink-2">
            <Search className="size-4" aria-hidden />
          </span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search dishes"
            enterKeyHint="search"
            className="h-12 w-full rounded-full border border-line bg-surface pr-11 pl-12 text-base text-ink placeholder:text-faint focus:border-brand focus:outline-none"
          />
          {search && (
            <button type="button" onClick={() => setSearch("")} aria-label="Clear the search" className="absolute top-1/2 right-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full bg-subtle text-ink-2">
              <X className="size-4" aria-hidden />
            </button>
          )}
        </label>

        <div className="ra-scroll-x -mx-4 mt-2 overflow-x-auto px-4 sm:-mx-6 sm:px-6">
          <ul className="flex gap-2.5 py-2">
            {[{ id: "all" as const, name: "All", icon: "", count: all.length }, ...categories.map((c) => ({ id: c.id, name: c.name, icon: c.icon, count: c.dishes.length }))].map((c) => {
              const on = category === c.id;
              const Icon = c.id === "all" ? LayoutGrid : categoryIcon(c.icon);
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => setCategory(c.id)}
                    className={cn(
                      "flex h-12 items-center gap-2 rounded-full border pr-4 pl-1 whitespace-nowrap transition-colors active:scale-95 sm:h-auto sm:w-24 sm:flex-col sm:gap-1.5 sm:rounded-[22px] sm:px-2 sm:py-3 sm:text-center",
                      on ? "border-brand bg-brand text-on-brand" : "border-line bg-surface text-ink-2 hover:border-faint",
                    )}
                  >
                    <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full sm:size-11", on ? "bg-white/20" : "bg-brand-soft text-brand-strong")}>
                      <Icon className="size-[18px] sm:size-5" aria-hidden />
                    </span>
                    <span className="text-sm font-semibold sm:line-clamp-1 sm:text-xs">{c.name}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        {/* the popular dishes first, as a row, when looking at everything */}
        {category === "all" && !q && featured.length > 0 && (
          <section className="mt-6">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-ink">
              <IconCircle icon={Sparkles} size="md" tone="brand" /> Popular
            </h2>
            <div className="ra-scroll-x -mx-4 overflow-x-auto px-4 sm:-mx-6 sm:px-6">
              <ul className="flex gap-3 pt-1 pb-4 [&>li]:w-44 [&>li]:shrink-0 sm:[&>li]:w-52">
                {featured.map(({ dish, icon }) => (
                  <DishCard
                    key={dish.id}
                    dish={dish}
                    iconName={icon}
                    onOpen={() => setOpen({ dish, icon })}
                    onQuickAdd={() => add(dish, { choiceIds: [], quantity: 1, note: null, unitPrice: unitPriceOf(dish, []), optionsText: null })}
                  />
                ))}
              </ul>
            </div>
          </section>
        )}

        {shown.length === 0 ? (
          <div className="mt-8 flex flex-col items-center rounded-card bg-surface p-10 text-center shadow-card">
            <IconCircle icon={q ? Search : Store} size="2xl" />
            <p className="mt-3 font-semibold text-ink">{q ? `Nothing called “${search.trim()}”` : "The menu is being prepared"}</p>
            <p className="mt-1 text-sm text-muted">{q ? "Try another word, or look through the categories." : "Come back in a little while."}</p>
          </div>
        ) : (
          shown.map((c) => (
            <section key={c.id} className="mt-6">
              <h2 className="flex items-center gap-2 text-lg font-semibold text-ink">
                <IconCircle icon={categoryIcon(c.icon)} size="md" tone="subtle" /> {c.name}
                <span className="text-sm font-normal text-muted">{c.dishes.length}</span>
              </h2>
              <ul className="hd-stagger mt-3 space-y-2.5 sm:hidden">
                {c.dishes.map((dish) => (
                  <DishRow
                    key={dish.id}
                    dish={dish}
                    iconName={c.icon}
                    onOpen={() => setOpen({ dish, icon: c.icon })}
                    onQuickAdd={() => add(dish, { choiceIds: [], quantity: 1, note: null, unitPrice: unitPriceOf(dish, []), optionsText: null })}
                  />
                ))}
              </ul>
              <ul className="hd-stagger hidden gap-x-3 gap-y-1 sm:grid sm:grid-cols-3 xl:grid-cols-4">
                {c.dishes.map((dish) => (
                  <DishCard
                    key={dish.id}
                    dish={dish}
                    iconName={c.icon}
                    onOpen={() => setOpen({ dish, icon: c.icon })}
                    onQuickAdd={() => add(dish, { choiceIds: [], quantity: 1, note: null, unitPrice: unitPriceOf(dish, []), optionsText: null })}
                  />
                ))}
              </ul>
            </section>
          ))
        )}
      </div>

      {/* the cart beside the menu, on wide screens */}
      <aside className="hidden lg:block">
        <div className="sticky top-24 max-h-[calc(100dvh-7rem)] overflow-hidden rounded-card bg-surface p-5 shadow-card">
          <CartPanel branch={branch} className="max-h-[calc(100dvh-9.5rem)]" />
        </div>
      </aside>

      {/* on phones: a bar above the tabs, opening the cart */}
      {ours && cart.count > 0 && (
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="fixed inset-x-3 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-30 mx-auto flex h-14 max-w-md animate-rise items-center gap-3 rounded-full bg-ink pr-2 pl-2 text-on-ink shadow-pop active:scale-[0.98] lg:hidden"
        >
          <span className="flex size-10 items-center justify-center rounded-full bg-brand text-sm font-bold text-on-brand tabular-nums">{cart.count}</span>
          <span className="flex-1 text-left text-[15px] font-semibold">View your order</span>
          <span className="flex h-10 items-center gap-1.5 rounded-full bg-white/15 pr-1 pl-3 text-sm font-semibold">
            <Price amount={cart.subtotal} />
            <span className="flex size-8 items-center justify-center rounded-full bg-white/20">
              <ArrowRight className="size-4" aria-hidden />
            </span>
          </span>
        </button>
      )}
      <Sheet open={cartOpen} onClose={() => setCartOpen(false)} label="Your order">
        <div className="p-5 pt-8">
          <CartPanel branch={branch} onCheckout={() => setCartOpen(false)} onMore={() => setCartOpen(false)} />
        </div>
      </Sheet>

      <DishSheet dish={open?.dish ?? null} categoryIconName={open?.icon} readyIn={branch.prepMinutes} onClose={() => setOpen(null)} onAdd={(line) => open && add(open.dish, line)} />

    </div>
  );
}
