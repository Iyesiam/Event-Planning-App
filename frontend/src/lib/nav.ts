import type { LucideIcon } from "lucide-react";
import { Bike, BookOpen, ChartColumn, ChefHat, ClipboardList, Coins, FileClock, KeyRound, LayoutDashboard, QrCode, ReceiptText, Settings, ShieldCheck, Store, UserRound, UsersRound } from "lucide-react";
import { P } from "./permissions";
import type { Me } from "./types";

export type NavItem = {
  name: string;
  href: string;
  icon: LucideIcon;
  /** Hidden from users who do not hold this permission */
  permission?: string;
  /** Hidden from users who hold none of these */
  anyPermission?: string[];
  /** Shown only when this returns true */
  show?: (user: Me) => boolean;
};

export type NavGroup = { label: string; items: NavItem[] };

// The staff console's sidebar: by permission, the orders and the admin
// pages. Customers order from the public site (/order) and see their orders
// there. New modules add their items here.
export const NAVIGATION: NavGroup[] = [
  {
    label: "Overview",
    items: [
      { name: "Home", href: "/dashboard", icon: LayoutDashboard },
      { name: "Statistics", href: "/statistics", icon: ChartColumn, permission: P.VIEW_STATISTICS },
    ],
  },
  {
    label: "Service",
    items: [
      { name: "Orders", href: "/board", icon: ReceiptText, anyPermission: [P.WORK_ORDERS, P.MANAGE_ORDERS] },
      { name: "Kitchen", href: "/kitchen", icon: ChefHat, anyPermission: [P.WORK_ORDERS, P.MANAGE_ORDERS] },
      { name: "Deliveries", href: "/deliveries", icon: Bike, anyPermission: [P.WORK_ORDERS, P.MANAGE_ORDERS] },
      { name: "Tables", href: "/tables", icon: QrCode, anyPermission: [P.WORK_ORDERS, P.MANAGE_ORDERS, P.MANAGE_BRANCHES] },
      { name: "Branch menu", href: "/branch-menu", icon: ClipboardList, anyPermission: [P.MANAGE_MENU, P.MANAGE_AVAILABILITY] },
    ],
  },
  {
    label: "Menu and branches",
    items: [
      { name: "Menu", href: "/menu", icon: BookOpen, permission: P.MANAGE_MENU },
      { name: "Branches", href: "/branches", icon: Store, permission: P.MANAGE_BRANCHES },
      { name: "Exchange rates", href: "/exchange-rates", icon: Coins, anyPermission: [P.VIEW_EXCHANGE_RATES, P.MANAGE_EXCHANGE_RATES] },
    ],
  },
  {
    label: "Access control",
    items: [
      { name: "Users", href: "/users", icon: UsersRound, permission: P.VIEW_USERS },
      { name: "Roles", href: "/roles", icon: ShieldCheck, permission: P.VIEW_ROLES },
      { name: "Permissions", href: "/permissions", icon: KeyRound, permission: P.VIEW_ROLES },
      { name: "Audit log", href: "/audit", icon: FileClock, permission: P.VIEW_AUDIT_LOGS },
    ],
  },
];

// Reached from the profile menu in the top bar, not from the sidebar
export const ACCOUNT_PAGES: NavGroup = {
  label: "Account",
  items: [
    { name: "My profile", href: "/profile", icon: UserRound },
    { name: "Settings", href: "/settings", icon: Settings },
  ],
};

/** The page a path belongs to, for the top bar: the longest matching entry wins. */
export function findPage(pathname: string): { group: string; item: NavItem } | null {
  let best: { group: string; item: NavItem } | null = null;
  for (const group of [...NAVIGATION, ACCOUNT_PAGES]) {
    for (const item of group.items) {
      const matches = pathname === item.href || pathname.startsWith(`${item.href}/`);
      if (matches && (!best || item.href.length > best.item.href.length)) best = { group: group.label, item };
    }
  }
  return best;
}
