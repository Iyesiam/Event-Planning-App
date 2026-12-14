"use client";

import { useId } from "react";
import { Lock } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { IconCircle } from "@/components/ui/IconCircle";
import { Toggle } from "@/components/ui/Toggle";
import { cn } from "@/lib/cn";
import { humanize } from "@/lib/format";
import { moduleIcon } from "@/lib/moduleIcons";
import { TIER_LABEL } from "@/lib/permissions";
import type { Permission, Tier } from "@/lib/types";

/** Permissions in catalog order, grouped under their module. */
export function groupByModule(permissions: Permission[]): [string, Permission[]][] {
  const groups = new Map<string, Permission[]>();
  for (const permission of permissions) {
    if (!groups.has(permission.module)) groups.set(permission.module, []);
    groups.get(permission.module)!.push(permission);
  }
  return [...groups.entries()];
}

/** Whether a role of `tier` may hold this permission (mirrors permissionFitsTier on the server). */
export function fitsTier(permission: Permission, tier: Tier | undefined): boolean {
  if (!tier || tier === "super") return true;
  if (tier === "customer") return !!permission.own;
  return !permission.own && !!permission.tiers?.includes(tier);
}

/** Who a locked permission is for, e.g. "Admins only" or "Reporters". */
function lockedFor(permission: Permission): string {
  if (permission.own) return "Reporters";
  const tiers = permission.tiers ?? [];
  return tiers.length === 1 ? `${TIER_LABEL[tiers[0]]}s only` : tiers.map((t) => TIER_LABEL[t]).join(", ");
}

/**
 * The permission picker for a role: one panel per module with a switch for
 * the whole module, then a switch per permission. Green is on, amber is part
 * of a module, grey is off. Permissions that do not belong to the role's
 * level are locked, with who they are for.
 */
export function PermissionMatrix({
  permissions,
  selected,
  onChange,
  disabled = false,
  tier,
}: {
  permissions: Permission[];
  selected: number[];
  onChange: (ids: number[]) => void;
  disabled?: boolean;
  /** The role's level: permissions outside it are locked */
  tier?: Tier;
}) {
  const baseId = useId();
  const chosen = new Set(selected);

  const toggle = (id: number) => onChange(chosen.has(id) ? selected.filter((s) => s !== id) : [...selected, id]);
  const toggleModule = (ids: number[], allOn: boolean) =>
    onChange(allOn ? selected.filter((s) => !ids.includes(s)) : [...new Set([...selected, ...ids])]);

  return (
    <div className="space-y-3">
      {groupByModule(permissions).map(([module, items]) => {
        const open = items.filter((p) => fitsTier(p, tier));
        const ids = open.map((p) => p.id);
        const count = ids.filter((id) => chosen.has(id)).length;
        const allOn = ids.length > 0 && count === ids.length;
        const state = allOn ? "on" : count > 0 ? "some" : "off";
        const headingId = `${baseId}-${module}`;

        return (
          <section
            key={module}
            aria-labelledby={headingId}
            className={cn(
              "overflow-hidden rounded-panel border transition-colors",
              state === "on" ? "border-success/40" : state === "some" ? "border-warning/40" : "border-line",
            )}
          >
            <div
              className={cn(
                "flex items-center gap-3 px-4 py-2.5 transition-colors",
                state === "on" ? "bg-success-soft" : state === "some" ? "bg-warning-soft" : "bg-subtle",
              )}
            >
              <IconCircle icon={moduleIcon(module)} size="md" tone="surface" />
              <span id={headingId} className="flex-1 text-sm font-semibold text-ink">
                {humanize(module)}
              </span>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums",
                  state === "on" ? "bg-success/15 text-success" : state === "some" ? "bg-warning/15 text-warning" : "bg-surface text-muted",
                )}
              >
                {ids.length === 0 ? "Not for this level" : `${count} of ${ids.length}`}
              </span>
              {ids.length > 0 && (
                <Toggle state={state} label={`All ${humanize(module)} permissions`} disabled={disabled} onChange={() => toggleModule(ids, allOn)} />
              )}
            </div>
            <ul className="grid gap-x-6 px-4 py-1 sm:grid-cols-2">
              {items.map((permission) => {
                const locked = !fitsTier(permission, tier);
                const on = chosen.has(permission.id) && !locked;
                return (
                  <li key={permission.id} className="flex items-start justify-between gap-3 border-b border-line/60 py-3 last:border-0 sm:[&:nth-last-child(2):nth-child(odd)]:border-0">
                    <span className={cn("min-w-0", locked && "opacity-60")}>
                      <span className="block text-sm font-medium text-ink">{humanize(permission.name)}</span>
                      {permission.description && <span className="block text-xs text-muted">{permission.description}</span>}
                      {locked && (
                        <Badge icon={Lock} className="mt-1.5">
                          {lockedFor(permission)}
                        </Badge>
                      )}
                    </span>
                    <Toggle
                      size="sm"
                      state={on ? "on" : "off"}
                      locked={locked}
                      disabled={disabled}
                      label={humanize(permission.name)}
                      onChange={() => toggle(permission.id)}
                    />
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
