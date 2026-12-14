"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, LogOut, Menu, Moon, PanelLeftClose, PanelLeftOpen, Settings, Sun, UserRound, X } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { useTheme } from "@/components/theme/ThemeProvider";
import { DropdownMenu } from "@/components/ui/ActionMenu";
import { Avatar } from "@/components/ui/Avatar";
import { IconButton } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Confirm";
import { IconCircle } from "@/components/ui/IconCircle";
import { cn } from "@/lib/cn";
import { humanize } from "@/lib/format";
import { NAVIGATION, findPage } from "@/lib/nav";
import { useNavBadges } from "@/lib/useNavBadges";
import type { NavItem } from "@/lib/nav";
import { Logo } from "./Logo";

const COLLAPSED_KEY = "servia:sidebar-collapsed";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => setCollapsed(localStorage.getItem(COLLAPSED_KEY) === "1"), []);
  useEffect(() => setDrawerOpen(false), [pathname]);

  const toggleCollapsed = () =>
    setCollapsed((value) => {
      localStorage.setItem(COLLAPSED_KEY, value ? "0" : "1");
      return !value;
    });

  return (
    <div className="flex min-h-dvh gap-4 px-3 sm:px-4">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "sticky top-4 my-4 hidden h-[calc(100dvh-2rem)] shrink-0 rounded-card bg-surface shadow-card transition-[width] duration-200 lg:block",
          collapsed ? "w-[76px]" : "w-64",
        )}
      >
        <Sidebar collapsed={collapsed} onToggleCollapsed={toggleCollapsed} />
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 animate-fade bg-scrim" onClick={() => setDrawerOpen(false)} aria-hidden />
          <aside className="absolute inset-y-3 left-3 w-64 animate-fade rounded-card bg-surface shadow-pop">
            <Sidebar collapsed={false} onClose={() => setDrawerOpen(false)} />
          </aside>
        </div>
      )}

      <div className="min-w-0 flex-1">
        {/* The canvas-coloured band keeps scrolled content from showing above the bar */}
        <div className="sticky top-0 z-30 bg-canvas pt-3 pb-4 sm:pt-4">
          <TopBar onOpenMenu={() => setDrawerOpen(true)} />
        </div>
        {/* The control center takes the whole width for its map */}
        <main className={cn("mx-auto w-full px-1 pb-8 sm:px-2", pathname === "/control-center" ? "max-w-[2000px]" : "max-w-[1400px]")}>
          {/* each page rises in as it opens */}
          <div key={pathname} className="animate-rise">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

function TopBar({ onOpenMenu }: { onOpenMenu: () => void }) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { dark, setMode } = useTheme();
  const confirm = useConfirm();
  const page = findPage(pathname);

  const askLogout = () =>
    confirm({
      title: "Log out?",
      message: "You will need your email and password to come back in.",
      confirmLabel: "Log out",
      icon: LogOut,
      tone: "warning",
      action: logout,
    });

  return (
    <header className="flex h-14 items-center justify-between gap-3 rounded-full bg-surface px-2 shadow-card">
      <div className="flex min-w-0 items-center gap-2">
        <IconButton label="Open menu" icon={Menu} onClick={onOpenMenu} className="lg:hidden" />
        {page && (
          <div className="flex min-w-0 items-center gap-2.5 lg:pl-1">
            <IconCircle icon={page.item.icon} size="lg" className="hidden lg:inline-flex" />
            <p className="truncate text-sm">
              <span className="hidden text-muted sm:inline">{page.group} / </span>
              <span className="font-semibold text-ink">{page.item.name}</span>
            </p>
          </div>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <IconButton
          label={dark ? "Switch to light mode" : "Switch to dark mode"}
          icon={dark ? Sun : Moon}
          onClick={() => setMode(dark ? "light" : "dark")}
        />

        <DropdownMenu
          label="Account menu"
          header={
            <>
              <p className="truncate text-sm font-semibold text-ink">{user.fullName}</p>
              <p className="truncate text-xs text-muted">{user.email}</p>
            </>
          }
          actions={[
            { label: "My profile", icon: UserRound, href: "/profile" },
            { label: "Settings", icon: Settings, href: "/settings" },
            { label: "Log out", icon: LogOut, tone: "danger", separated: true, onSelect: askLogout },
          ]}
        >
          {(trigger) => (
            <button
              type="button"
              aria-label="Account menu"
              className="flex h-10 items-center gap-2.5 rounded-full bg-subtle pr-2 pl-1 text-left transition-colors hover:bg-line"
              {...trigger}
            >
              <Avatar name={user.fullName} size="xs" tone="ink" />
              <span className="hidden min-w-0 sm:block">
                <span className="block max-w-40 truncate text-sm leading-4 font-semibold text-ink">{user.fullName}</span>
                <span className="block max-w-40 truncate text-xs leading-4 text-muted">
                  {user.roles.length > 0 ? user.roles.map(humanize).join(", ") : "No role"}
                </span>
              </span>
              <IconCircle icon={ChevronDown} size="xs" tone="surface" />
            </button>
          )}
        </DropdownMenu>
      </div>
    </header>
  );
}

function Sidebar({
  collapsed,
  onToggleCollapsed,
  onClose,
}: {
  collapsed: boolean;
  onToggleCollapsed?: () => void;
  onClose?: () => void;
}) {
  const pathname = usePathname();
  const { user, can } = useAuth();

  const visible = (item: NavItem) =>
    (!item.permission || can(item.permission)) &&
    (!item.anyPermission || item.anyPermission.some(can)) &&
    (!item.show || item.show(user));
  const badges = useNavBadges();
  const groups = NAVIGATION
    .map((group) => ({ ...group, items: group.items.filter(visible) }))
    .filter((group) => group.items.length > 0);

  return (
    <div className="flex h-full flex-col p-3">
      <div className={cn("flex h-14 items-center", collapsed ? "justify-center" : "justify-between pr-1 pl-2")}>
        <Link href="/dashboard" aria-label="Servia home" className="rounded-full">
          <Logo compact={collapsed} />
        </Link>
        {onClose && <IconButton label="Close menu" icon={X} onClick={onClose} />}
      </div>

      <nav aria-label="Main" className="mt-3 flex-1 space-y-5 overflow-y-auto">
        {groups.map((group) => (
          <div key={group.label}>
            {collapsed ? (
              <div className="mx-3 mb-2 h-px bg-line" aria-hidden />
            ) : (
              <p className="mb-1.5 px-3 text-xs font-semibold text-faint">{group.label}</p>
            )}
            <ul className="space-y-1">
              {group.items.map((item) => {
                // only the closest match lights up: /my-tickets/new is "New ticket", not also "My tickets"
                const active = findPage(pathname)?.item.href === item.href;
                const count = badges[item.href] ?? 0;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      title={collapsed ? (count ? `${item.name}: ${count} waiting` : item.name) : undefined}
                      className={cn(
                        "flex h-11 items-center gap-3 rounded-full text-sm font-semibold transition-colors",
                        collapsed ? "justify-center" : "pr-4 pl-2",
                        active ? "bg-ink text-on-ink" : "text-ink-2 hover:bg-subtle",
                      )}
                    >
                      <span className="relative">
                        <IconCircle icon={item.icon} size="md" tone={active ? "inherit" : "subtle"} />
                        {collapsed && count > 0 && <span className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full border-2 border-surface bg-brand" aria-hidden />}
                      </span>
                      {collapsed ? <span className="sr-only">{item.name}</span> : item.name}
                      {!collapsed && count > 0 && (
                        <span
                          className={cn(
                            "ml-auto min-w-6 animate-pop rounded-full px-1.5 py-0.5 text-center text-xs font-semibold tabular-nums",
                            active ? "bg-on-ink text-ink" : "bg-brand text-on-brand",
                          )}
                        >
                          <span className="sr-only">, </span>
                          {count > 99 ? "99+" : count}
                          <span className="sr-only"> waiting</span>
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {onToggleCollapsed && (
        <button
          type="button"
          onClick={onToggleCollapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : undefined}
          className={cn(
            "mt-3 flex h-11 w-full items-center gap-3 rounded-full text-sm font-medium text-muted transition-colors hover:bg-subtle hover:text-ink",
            collapsed ? "justify-center" : "pr-4 pl-2",
          )}
        >
          <IconCircle icon={collapsed ? PanelLeftOpen : PanelLeftClose} size="md" />
          {!collapsed && "Collapse"}
        </button>
      )}
    </div>
  );
}
