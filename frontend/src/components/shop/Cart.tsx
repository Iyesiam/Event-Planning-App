"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { MenuCategory, MenuDish, Mode } from "@/lib/shop";

// The cart, kept on this phone (localStorage) so a reload or a closed tab
// loses nothing. It belongs to one branch (and, ordering from a table's QR
// code, to that table). It keeps what was chosen; the prices shown come from
// the branch's menu each time it loads, and the server works them out again
// when the order is placed.

export type CartLine = {
  /** Same dish, options and note: one line, more of it */
  key: string;
  dishId: number;
  name: string;
  photoUrl: string | null;
  unitPrice: number;
  quantity: number;
  choiceIds: number[];
  optionsText: string | null;
  note: string | null;
};

export type CartBranch = { id: number; slug: string; name: string };
export type CartTable = { key: string; label: string };
type CartState = { branch: CartBranch | null; table: CartTable | null; mode: Mode; lines: CartLine[] };

const STORAGE_KEY = "servia:cart";
const EMPTY: CartState = { branch: null, table: null, mode: "pickup", lines: [] };

type CartApi = CartState & {
  ready: boolean;
  count: number;
  subtotal: number;
  /** Starts ordering at a branch (and table); the cart of another branch is emptied. */
  begin: (branch: CartBranch, table?: CartTable | null, mode?: Mode) => void;
  setMode: (mode: Mode) => void;
  add: (line: Omit<CartLine, "key">) => void;
  setQuantity: (key: string, quantity: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  /** Brings the cart in line with the menu: today's prices, dishes gone or sold out removed. Returns the names removed. */
  reconcile: (categories: MenuCategory[]) => string[];
};

const CartContext = createContext<CartApi | null>(null);

const lineKey = (dishId: number, choiceIds: number[], note: string | null) => `${dishId}:${[...choiceIds].sort((a, b) => a - b).join(",")}:${note ?? ""}`;

/** A line's unit price from the menu, with its chosen options' prices. */
export function unitPriceOf(dish: MenuDish, choiceIds: number[]) {
  const deltas = dish.optionGroups.flatMap((g) => g.choices).filter((c) => choiceIds.includes(c.id));
  return Math.max(0, dish.price + deltas.reduce((t, c) => t + c.priceDelta, 0));
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<CartState>(EMPTY);
  const [ready, setReady] = useState(false);
  const current = useRef(state);
  current.current = state;

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
      if (saved && Array.isArray(saved.lines)) setState({ ...EMPTY, ...saved });
    } catch {
      /* nothing saved, or storage off */
    }
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* private window: the cart lives for this visit only */
    }
  }, [state, ready]);

  const begin = useCallback((branch: CartBranch, table: CartTable | null = null, mode?: Mode) => {
    setState((s) => {
      const same = s.branch?.id === branch.id && (s.table?.key ?? null) === (table?.key ?? null);
      const nextMode: Mode = table ? "dine_in" : (mode ?? (s.mode === "dine_in" ? "pickup" : s.mode));
      return same ? { ...s, branch, mode: table ? "dine_in" : (mode ?? s.mode) } : { branch, table, mode: nextMode, lines: [] };
    });
  }, []);

  const setMode = useCallback((mode: Mode) => setState((s) => ({ ...s, mode })), []);

  const add = useCallback((line: Omit<CartLine, "key">) => {
    const key = lineKey(line.dishId, line.choiceIds, line.note);
    setState((s) => {
      const existing = s.lines.find((l) => l.key === key);
      const lines = existing
        ? s.lines.map((l) => (l.key === key ? { ...l, quantity: Math.min(50, l.quantity + line.quantity) } : l))
        : [...s.lines, { ...line, key }];
      return { ...s, lines };
    });
  }, []);

  const setQuantity = useCallback(
    (key: string, quantity: number) =>
      setState((s) => ({ ...s, lines: quantity <= 0 ? s.lines.filter((l) => l.key !== key) : s.lines.map((l) => (l.key === key ? { ...l, quantity: Math.min(50, quantity) } : l)) })),
    [],
  );
  const remove = useCallback((key: string) => setState((s) => ({ ...s, lines: s.lines.filter((l) => l.key !== key) })), []);
  const clear = useCallback(() => setState((s) => ({ ...s, lines: [] })), []);

  const reconcile = useCallback((categories: MenuCategory[]) => {
    const dishes = new Map(categories.flatMap((c) => c.dishes).map((d) => [d.id, d]));
    const removed: string[] = [];
    const lines = current.current.lines.flatMap((l) => {
      const dish = dishes.get(l.dishId);
      const known = new Set(dish?.optionGroups.flatMap((g) => g.choices.map((c) => c.id)) ?? []);
      if (!dish || dish.soldOut || l.choiceIds.some((id) => !known.has(id))) {
        removed.push(l.name);
        return [];
      }
      return [{ ...l, name: dish.name, photoUrl: dish.photoUrl, unitPrice: unitPriceOf(dish, l.choiceIds) }];
    });
    setState((s) => ({ ...s, lines }));
    return removed;
  }, []);

  const value = useMemo<CartApi>(
    () => ({
      ...state,
      ready,
      count: state.lines.reduce((t, l) => t + l.quantity, 0),
      subtotal: state.lines.reduce((t, l) => t + l.unitPrice * l.quantity, 0),
      begin,
      setMode,
      add,
      setQuantity,
      remove,
      clear,
      reconcile,
    }),
    [state, ready, begin, setMode, add, setQuantity, remove, clear, reconcile],
  );
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const cart = useContext(CartContext);
  if (!cart) throw new Error("useCart must be used inside <CartProvider>");
  return cart;
}
