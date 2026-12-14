import type { Tier } from "./types";

// The permission names this app checks. The full catalog lives in
// backend/src/config/permissions.js; a name used here must exist there.
export const P = {
  VIEW_USERS: "view_users",
  MANAGE_USERS: "manage_users",
  VIEW_ROLES: "view_roles",
  MANAGE_ROLES: "manage_roles",
  VIEW_CUSTOMERS: "view_customers",
  PLACE_ORDERS: "place_orders",
  WORK_ORDERS: "work_orders",
  MANAGE_ORDERS: "manage_orders",
  MANAGE_AVAILABILITY: "manage_availability",
  MANAGE_MENU: "manage_menu",
  MANAGE_BRANCHES: "manage_branches",
  VIEW_EXCHANGE_RATES: "view_exchange_rates",
  MANAGE_EXCHANGE_RATES: "manage_exchange_rates",
  VIEW_STATISTICS: "view_statistics",
  VIEW_AUDIT_LOGS: "view_audit_logs",
} as const;

// ── Tiers: who stands above whom (mirrors TIER in backend/src/config/permissions.js) ──
export const TIER_RANK: Record<Tier, number> = { super: 3, admin: 2, agent: 1, customer: 0 };
export const TIER_LABEL: Record<Tier, string> = { super: "Super admin", admin: "Head office", agent: "Staff", customer: "Customer" };

/** The highest tier among these roles (a user with no role is a customer). */
export function topTier(roles: { tier: Tier; isActive?: boolean }[]): Tier {
  return roles.reduce<Tier>((top, r) => (r.isActive !== false && TIER_RANK[r.tier] > TIER_RANK[top] ? r.tier : top), "customer");
}

/** Whether someone of tier `actor` may act on (or hand out) something of tier `target`: only strictly below. */
export function isBelow(target: Tier, actor: Tier): boolean {
  return TIER_RANK[target] < TIER_RANK[actor];
}

export const SUPER_ADMIN = "super_admin";

// Self-service permissions: they act only on the holder's own records.
// Must match `own: true` in backend/src/config/permissions.js.
const OWN_PERMISSIONS = new Set<string>([P.PLACE_ORDERS]);

/** Whether this account is staff: it holds at least one staff permission. */
export function isStaff(user: { permissions: string[] }): boolean {
  return user.permissions.some((p) => !OWN_PERMISSIONS.has(p));
}
