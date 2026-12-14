// The orders placed from this phone, kept in this browser only so a customer
// without an account finds them again. A convenience: losing it loses
// nothing (the reference and phone number find an order too).
import type { Mode } from "./shop";

export type SavedOrder = { key: string; reference: string; branchName: string; mode: Mode; total: number; createdAt: string };

const KEY = "servia:my-orders";

export function savedOrders(): SavedOrder[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(list) ? list.filter((o) => typeof o?.key === "string" && typeof o?.reference === "string").slice(0, 30) : [];
  } catch {
    return [];
  }
}

export function rememberOrder(order: SavedOrder) {
  try {
    localStorage.setItem(KEY, JSON.stringify([order, ...savedOrders().filter((o) => o.key !== order.key)].slice(0, 30)));
  } catch {
    /* private window or storage off: the link still works */
  }
}
