"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { api, query } from "./api";
import { P } from "./permissions";

/**
 * Counts shown next to menu items, by page: the new orders waiting to be
 * accepted, beside Orders (for the branch the board shows), asked every 20
 * seconds while the tab is open.
 */
export function useNavBadges(): Record<string, number> {
  const { can, user } = useAuth();
  const works = can(P.WORK_ORDERS) || can(P.MANAGE_ORDERS);
  const headOffice = can(P.MANAGE_ORDERS);
  const [placed, setPlaced] = useState(0);

  useEffect(() => {
    if (!works || (!headOffice && !user.branchId)) return;
    const load = () => {
      if (document.visibilityState !== "visible") return;
      const branchId = headOffice ? Number(localStorage.getItem("servia:staff-branch")) || undefined : undefined;
      api<{ summary: { placed: number } }>(`/admin/orders/summary${query({ branchId })}`, { quiet: true })
        .then((r) => setPlaced(r.summary.placed))
        .catch(() => {});
    };
    load();
    const t = setInterval(load, 20_000);
    return () => clearInterval(t);
  }, [works, headOffice, user.branchId]);

  return placed ? { "/board": placed } : {};
}
