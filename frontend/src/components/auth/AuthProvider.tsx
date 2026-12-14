"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { api, UNAUTHORIZED_EVENT } from "@/lib/api";
import type { Me } from "@/lib/types";
import { NoAccess } from "@/components/ui/States";
import { ShellSkeleton } from "@/components/ui/Skeleton";

type Auth = {
  user: Me;
  /** True if the signed-in user holds the permission */
  can: (permission: string) => boolean;
  /** Re-reads the user from the server, e.g. after a profile change */
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<Auth | null>(null);

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("useAuth must be used inside <AuthProvider>");
  return auth;
}

/**
 * Loads the signed-in user from /auth/me — the only source of roles and
 * permissions; nothing is kept in localStorage — and sends the visitor to the
 * login page when the session is missing or ends.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<Me | null>(null);

  const toLogin = useCallback(() => {
    setUser(null);
    router.replace(`/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`);
  }, [router]);

  const refresh = useCallback(async () => {
    const { user: me } = await api<{ user: Me }>("/auth/me");
    setUser(me);
  }, []);

  useEffect(() => {
    // A failed load is a lost session (handled by the event below) or an outage
    refresh().catch(() => toLogin());
    window.addEventListener(UNAUTHORIZED_EVENT, toLogin);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, toLogin);
  }, [refresh, toLogin]);

  // Pick up role changes made by an admin as the user moves around
  useEffect(() => {
    if (user) refresh().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  const logout = useCallback(async () => {
    await api("/auth/logout", { method: "POST" }).catch(() => {});
    setUser(null);
    router.replace("/login");
  }, [router]);

  const value = useMemo<Auth | null>(
    () => (user ? { user, can: (permission) => user.permissions.includes(permission), refresh, logout } : null),
    [user, refresh, logout],
  );

  if (!value) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <ShellSkeleton />
      </div>
    );
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** Page guard: renders the page only for users who hold the permission. */
export function RequirePermission({ permission, children }: { permission: string; children: ReactNode }) {
  const { can } = useAuth();
  return can(permission) ? <>{children}</> : <NoAccess />;
}

/** Page guard: renders the page for users who hold any of these permissions. */
export function RequireAnyPermission({ permissions, children }: { permissions: string[]; children: ReactNode }) {
  const { can } = useAuth();
  return permissions.some(can) ? <>{children}</> : <NoAccess />;
}
