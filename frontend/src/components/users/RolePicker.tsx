"use client";

import { useAuth } from "@/components/auth/AuthProvider";
import { TierBadge } from "@/components/ui/Badge";
import { Toggle } from "@/components/ui/Toggle";
import { cn } from "@/lib/cn";
import { humanize } from "@/lib/format";
import { TIER_RANK, isBelow } from "@/lib/permissions";
import type { Role } from "@/lib/types";

/**
 * The role switches shared by the user form and the approval dialog. Only the
 * roles below your own level are offered: the super admin gives the admin
 * role, admins give agent and reporter.
 */
export function RolePicker({
  roles,
  selected,
  onChange,
  disabled = false,
  hint,
}: {
  roles: Role[];
  selected: number[];
  onChange: (roleIds: number[]) => void;
  disabled?: boolean;
  hint: string;
}) {
  const { user: me } = useAuth();
  const toggle = (id: number) => onChange(selected.includes(id) ? selected.filter((r) => r !== id) : [...selected, id]);
  const offered = roles.filter((r) => isBelow(r.tier, me.tier)).sort((a, b) => TIER_RANK[b.tier] - TIER_RANK[a.tier]);

  return (
    <fieldset disabled={disabled}>
      <legend className="mb-1.5 text-sm font-medium text-ink-2">Roles</legend>
      <ul className="grid gap-2 sm:grid-cols-2">
        {offered.map((role) => {
          const on = selected.includes(role.id);
          return (
            <li
              key={role.id}
              className={cn(
                "flex items-start justify-between gap-3 rounded-panel border p-3 transition-colors",
                on ? "border-success/40 bg-success-soft" : "border-line",
                disabled && "opacity-60",
              )}
            >
              <span className="min-w-0">
                <span className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
                  {humanize(role.name)}
                  <TierBadge tier={role.tier} />
                  {!role.isActive && <span className="font-normal text-muted">(inactive)</span>}
                </span>
                {role.description && <span className="mt-1 block text-xs text-muted">{role.description}</span>}
              </span>
              <Toggle state={on ? "on" : "off"} label={humanize(role.name)} disabled={disabled} onChange={() => toggle(role.id)} />
            </li>
          );
        })}
      </ul>
      <p className="mt-1.5 text-xs text-muted">{hint}</p>
    </fieldset>
  );
}
